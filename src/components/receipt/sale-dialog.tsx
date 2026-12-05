"use client";

import { Printer, ReceiptText } from "lucide-react";

import {
  printReceipt,
  ReceiptPrintable,
} from "@/components/receipt/receipt-printable";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import type { SaleDto, StoreSettingsDto } from "@/lib/serializers";
import { formatAmount, formatDateTime } from "@/lib/utils";

const PAYMENT_LABELS: Record<string, string> = {
  CASH: "Naqd",
  CARD: "Karta",
  MIXED: "Aralash",
  DEBT: "Qarzga",
};

type SaleDialogProps = {
  sale: SaleDto | null;
  settings: StoreSettingsDto | null;
  onClose: () => void;
};

/** Cheklar tarixidan bitta chekni ko'rish va chop etish. */
export function SaleDialog({ sale, settings, onClose }: SaleDialogProps) {
  const currency = settings?.currency ?? "so'm";

  return (
    <Dialog open={sale !== null} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ReceiptText className="size-5" />
            Chek #{sale?.receiptNumber}
          </DialogTitle>
          <DialogDescription>
            {sale ? formatDateTime(sale.createdAt) : null}
          </DialogDescription>
        </DialogHeader>

        {sale ? (
          <>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Kassir</span>
                <span>{sale.user?.name ?? "-"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">To&apos;lov</span>
                <Badge variant="secondary">
                  {PAYMENT_LABELS[sale.paymentType] ?? sale.paymentType}
                </Badge>
              </div>
              {sale.customer ? (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Mijoz</span>
                  <span>{sale.customer.fullName}</span>
                </div>
              ) : null}

              <Separator />

              <ul className="space-y-1">
                {sale.items.map((item) => (
                  <li key={item.id} className="flex justify-between gap-3">
                    <span className="min-w-0 flex-1 truncate">
                      {item.productName}
                      <span className="text-muted-foreground">
                        {" "}
                        x{item.quantity}
                      </span>
                    </span>
                    <span className="tabular">
                      {formatAmount(item.subtotal)}
                    </span>
                  </li>
                ))}
              </ul>

              <Separator />

              {Number(sale.discount) > 0 ? (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Chegirma</span>
                  <span className="tabular text-destructive">
                    -{formatAmount(sale.discount)}
                  </span>
                </div>
              ) : null}

              <div className="flex items-baseline justify-between">
                <span className="font-semibold">To&apos;landi</span>
                <span className="tabular text-xl font-bold">
                  {formatAmount(sale.finalAmount)} {currency}
                </span>
              </div>

              <div className="flex justify-between">
                <span className="text-muted-foreground">Foyda</span>
                <span className="tabular">
                  {formatAmount(sale.totalProfit)} {currency}
                </span>
              </div>
            </div>

            {/* Ekranda ko'rinmaydi, faqat chop etishda chiqadi. */}
            <ReceiptPrintable sale={sale} settings={settings} />
          </>
        ) : null}

        <DialogFooter className="gap-2 sm:flex-col">
          <Button
            variant="outline"
            className="w-full"
            onClick={() => printReceipt()}
          >
            <Printer className="size-4" />
            Chek chiqarish ({settings?.receiptWidth ?? "58mm"})
          </Button>
          <Button className="w-full" onClick={onClose}>
            Yopish
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
