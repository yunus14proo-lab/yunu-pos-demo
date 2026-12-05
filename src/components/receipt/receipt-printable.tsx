"use client";

import type { SaleDto, StoreSettingsDto } from "@/lib/serializers";
import { formatAmount, formatDateTime } from "@/lib/utils";

const PAYMENT_LABELS: Record<string, string> = {
  CASH: "Naqd",
  CARD: "Karta",
  MIXED: "Aralash",
  DEBT: "Qarzga",
};

/** Chek kengligiga qarab o'lchamlar. */
const WIDTH_PRESETS = {
  "58mm": { width: "58mm", padding: "2mm", fontSize: "10px", lineHeight: 1.35 },
  "80mm": { width: "80mm", padding: "3mm", fontSize: "11.5px", lineHeight: 1.4 },
} as const;

type ReceiptPrintableProps = {
  sale: SaleDto;
  settings: StoreSettingsDto | null;
};

/**
 * Termoprinter uchun chek shabloni.
 *
 * Ekranda ko'rinmaydi (`hidden`), faqat chop etishda chiqadi. Sahifada bir
 * vaqtda bitta `#print-root` bo'lishi kerak - shuning uchun bu komponent
 * faqat ochiq chek oynasi ichida render qilinadi.
 */
export function ReceiptPrintable({ sale, settings }: ReceiptPrintableProps) {
  const width = settings?.receiptWidth === "80mm" ? "80mm" : "58mm";
  const preset = WIDTH_PRESETS[width];
  const currency = settings?.currency ?? "so'm";

  return (
    <div
      id="print-root"
      className="hidden"
      style={{
        width: preset.width,
        padding: preset.padding,
        fontFamily:
          "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
        fontSize: preset.fontSize,
        lineHeight: preset.lineHeight,
        color: "#000",
        background: "#fff",
      }}
    >
      {/* Qog'oz kengligini printerga aytamiz. */}
      <style>{`@page { size: ${preset.width} auto; margin: 0; }`}</style>

      <div style={{ textAlign: "center", marginBottom: "2mm" }}>
        <div style={{ fontWeight: 700, fontSize: "1.15em" }}>
          {settings?.storeName ?? "Do'kon"}
        </div>
        {settings?.address ? <div>{settings.address}</div> : null}
        {settings?.phone ? <div>{settings.phone}</div> : null}
      </div>

      <Divider />

      <Row label="Chek" value={`#${sale.receiptNumber}`} />
      <Row label="Sana" value={formatDateTime(sale.createdAt)} />
      <Row label="Kassir" value={sale.user?.name ?? "-"} />
      {sale.customer ? (
        <Row label="Mijoz" value={sale.customer.fullName} />
      ) : null}

      <Divider />

      {sale.items.map((item) => (
        <div key={item.id} style={{ marginBottom: "1mm" }}>
          <div>{item.productName ?? "Tovar"}</div>
          <Row
            label={`${item.quantity} x ${formatAmount(item.unitPrice)}`}
            value={formatAmount(item.subtotal)}
          />
        </div>
      ))}

      <Divider />

      <Row label="Jami" value={formatAmount(sale.totalAmount)} />
      {Number(sale.discount) > 0 ? (
        <Row label="Chegirma" value={`-${formatAmount(sale.discount)}`} />
      ) : null}
      <Row
        label="TO'LANDI"
        value={`${formatAmount(sale.finalAmount)} ${currency}`}
        bold
      />
      <Row
        label="Usul"
        value={PAYMENT_LABELS[sale.paymentType] ?? sale.paymentType}
      />

      {sale.paymentType === "MIXED" ? (
        <div style={{ paddingInlineStart: "3mm" }}>
          <Row label="naqd" value={formatAmount(sale.paidCash)} />
          <Row label="karta" value={formatAmount(sale.paidCard)} />
          <Row label="qarz" value={formatAmount(sale.paidDebt)} />
        </div>
      ) : null}

      {sale.paymentType === "DEBT" ? (
        <Row label="Qarzga yozildi" value={formatAmount(sale.paidDebt)} />
      ) : null}

      {settings?.receiptFooter ? (
        <>
          <Divider />
          <div style={{ textAlign: "center" }}>{settings.receiptFooter}</div>
        </>
      ) : null}

      <div style={{ height: "6mm" }} />
    </div>
  );
}

function Divider() {
  return (
    <div
      aria-hidden
      style={{
        borderTop: "1px dashed #000",
        margin: "1.5mm 0",
      }}
    />
  );
}

function Row({
  label,
  value,
  bold,
}: {
  label: string;
  value: string;
  bold?: boolean;
}) {
  return (
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        gap: "2mm",
        fontWeight: bold ? 700 : undefined,
      }}
    >
      <span style={{ overflow: "hidden" }}>{label}</span>
      <span style={{ whiteSpace: "nowrap" }}>{value}</span>
    </div>
  );
}

/** Brauzerning chop etish oynasini ochadi. */
export function printReceipt() {
  if (typeof window === "undefined") return;
  window.print();
}
