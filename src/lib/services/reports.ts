import "server-only";

import { Prisma } from "@/generated/prisma/client";
import type { PaymentType } from "@/generated/prisma/enums";
import { money, toMoneyString, ZERO } from "@/lib/money";
import { prisma } from "@/lib/prisma";

// ---------------------------------------------------------------------------
// Sotuv hisoboti
// ---------------------------------------------------------------------------

export type SalesSummary = Awaited<ReturnType<typeof buildSalesSummary>>;

type TopProductRow = {
  productId: string;
  name: string;
  barcode: string;
  quantity: number;
  revenue: string;
  profit: string;
};

/**
 * Sana oralig'i bo'yicha sotuv ko'rsatkichlari.
 *
 * @param cashierId Faqat shu kassirning cheklari (null - hammasi).
 * @param includeCashiers Kassirlar kesimini ham qo'shish (ADMIN uchun).
 */
export async function buildSalesSummary(params: {
  from: Date;
  to: Date;
  cashierId: string | null;
  includeCashiers: boolean;
}) {
  const { from, to, cashierId, includeCashiers } = params;

  const where: Prisma.SaleWhereInput = {
    createdAt: { gte: from, lte: to },
    ...(cashierId ? { userId: cashierId } : {}),
  };

  const [aggregate, byPaymentType, byCashier] = await Promise.all([
    prisma.sale.aggregate({
      where,
      _count: { _all: true },
      _sum: {
        totalAmount: true,
        discount: true,
        finalAmount: true,
        totalProfit: true,
        paidCash: true,
        paidCard: true,
        paidDebt: true,
      },
    }),
    prisma.sale.groupBy({
      by: ["paymentType"],
      where,
      _count: { _all: true },
      _sum: { finalAmount: true },
    }),
    includeCashiers
      ? prisma.sale.groupBy({
          by: ["userId"],
          where,
          _count: { _all: true },
          _sum: { finalAmount: true, totalProfit: true },
        })
      : Promise.resolve([]),
  ]);

  // Eng ko'p sotilganlar: foyda ustun ifodasi bo'lgani uchun xom SQL.
  // Pul qiymatlari `::text` bilan olinadi - float orqali aniqlik yo'qolmasin.
  const cashierFilter = cashierId
    ? Prisma.sql`AND s."userId" = ${cashierId}`
    : Prisma.empty;

  const topProducts = await prisma.$queryRaw<TopProductRow[]>`
    SELECT
      si."productId"                                            AS "productId",
      p.name                                                    AS name,
      p.barcode                                                 AS barcode,
      SUM(si.quantity)::int                                     AS quantity,
      SUM(si.subtotal)::text                                    AS revenue,
      SUM((si."unitPrice" - si."unitCost") * si.quantity)::text AS profit
    FROM sale_items si
    JOIN sales s    ON s.id = si."saleId"
    JOIN products p ON p.id = si."productId"
    WHERE s."createdAt" >= ${from}
      AND s."createdAt" <= ${to}
      ${cashierFilter}
    GROUP BY si."productId", p.name, p.barcode
    ORDER BY quantity DESC, revenue DESC
    LIMIT 10
  `;

  const salesCount = aggregate._count._all;
  const revenue = money(aggregate._sum.finalAmount ?? ZERO);

  const cashierIds = byCashier
    .map((row) => row.userId)
    .filter((id): id is string => id !== null);

  const cashierNames =
    cashierIds.length > 0
      ? await prisma.user.findMany({
          where: { id: { in: cashierIds } },
          select: { id: true, name: true },
        })
      : [];

  const nameById = new Map(cashierNames.map((row) => [row.id, row.name]));

  return {
    totals: {
      salesCount,
      grossTotal: toMoneyString(aggregate._sum.totalAmount ?? ZERO),
      discount: toMoneyString(aggregate._sum.discount ?? ZERO),
      revenue: toMoneyString(revenue),
      profit: toMoneyString(aggregate._sum.totalProfit ?? ZERO),
      averageReceipt:
        salesCount > 0
          ? toMoneyString(money(revenue.dividedBy(salesCount)))
          : "0.00",
    },
    /** Kassa smenasini yopish uchun: haqiqatda qaysi shaklda tushgan. */
    tender: {
      cash: toMoneyString(aggregate._sum.paidCash ?? ZERO),
      card: toMoneyString(aggregate._sum.paidCard ?? ZERO),
      debt: toMoneyString(aggregate._sum.paidDebt ?? ZERO),
    },
    byPaymentType: byPaymentType.map((row) => ({
      paymentType: row.paymentType as PaymentType,
      count: row._count._all,
      amount: toMoneyString(row._sum.finalAmount ?? ZERO),
    })),
    topProducts: topProducts.map((row) => ({
      productId: row.productId,
      name: row.name,
      barcode: row.barcode,
      quantity: row.quantity,
      revenue: toMoneyString(row.revenue ?? "0"),
      profit: toMoneyString(row.profit ?? "0"),
    })),
    cashiers: byCashier.map((row) => ({
      userId: row.userId,
      name: row.userId
        ? (nameById.get(row.userId) ?? "O'chirilgan xodim")
        : "Noma'lum",
      count: row._count._all,
      revenue: toMoneyString(row._sum.finalAmount ?? ZERO),
      profit: toMoneyString(row._sum.totalProfit ?? ZERO),
    })),
  };
}

// ---------------------------------------------------------------------------
// Qarz daftari harakati
// ---------------------------------------------------------------------------

/** Oraliqda yozilgan qarzlar va qabul qilingan to'lovlar. */
export async function buildDebtMovement(from: Date, to: Date) {
  const rows = await prisma.debtTransaction.groupBy({
    by: ["type"],
    where: { createdAt: { gte: from, lte: to } },
    _count: { _all: true },
    _sum: { amount: true },
  });

  const find = (type: "DEBT_ADDED" | "PAYMENT") =>
    rows.find((row) => row.type === type);

  const added = find("DEBT_ADDED");
  const paid = find("PAYMENT");

  const outstanding = await prisma.customer.aggregate({
    where: { totalDebt: { gt: 0 } },
    _sum: { totalDebt: true },
    _count: { _all: true },
  });

  return {
    addedAmount: toMoneyString(added?._sum.amount ?? ZERO),
    addedCount: added?._count._all ?? 0,
    paidAmount: toMoneyString(paid?._sum.amount ?? ZERO),
    paidCount: paid?._count._all ?? 0,
    /** Hozirgi umumiy qarz (oraliqqa bog'liq emas). */
    outstandingAmount: toMoneyString(outstanding._sum.totalDebt ?? ZERO),
    outstandingCustomers: outstanding._count._all,
  };
}

// ---------------------------------------------------------------------------
// Kam qolgan tovarlar
// ---------------------------------------------------------------------------

type LowStockRow = { name: string; stockQty: number; minStockAlert: number };

/**
 * Qoldig'i ogohlantirish chegarasidan past tovarlar.
 * `stockQty <= minStockAlert` ustunlar solishtiruvi bo'lgani uchun xom SQL.
 */
export async function getLowStockProducts(limit = 8): Promise<LowStockRow[]> {
  return prisma.$queryRaw<LowStockRow[]>`
    SELECT name, "stockQty", "minStockAlert"
    FROM products
    WHERE "isActive" = true
      AND "stockQty" <= "minStockAlert"
    ORDER BY ("stockQty" - "minStockAlert") ASC, name ASC
    LIMIT ${limit}
  `;
}
