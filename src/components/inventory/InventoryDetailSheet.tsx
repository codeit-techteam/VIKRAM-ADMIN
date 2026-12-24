"use client";

import { useEffect, useState } from "react";

import { InventoryStatusBadge } from "@/components/inventory/InventoryStatusBadge";
import { SafeRemoteImage } from "@/components/shared/SafeRemoteImage";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  formatStockQuantity,
  getAvailableStock,
  getInventoryStockStatus,
} from "@/mock/inventory";
import { warehouseService } from "@/services/warehouse";
import type { InventoryItem } from "@/types/inventory.types";
import { cn } from "@/lib/utils";
import { ArrowRightLeft, Pencil } from "lucide-react";

interface InventoryDetailSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  item: InventoryItem | null;
  onEdit?: (item: InventoryItem) => void;
  onTransfer?: (item: InventoryItem) => void;
}

function Metric({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: "default" | "warning" | "muted" | "danger";
}) {
  return (
    <div className="rounded-lg border border-gray-100 bg-[#FAFAFA] p-3">
      <p className="text-[11px] font-medium tracking-wide text-[#94A3B8] uppercase">
        {label}
      </p>
      <p
        className={cn(
          "mt-1 text-sm font-semibold",
          tone === "warning" && "text-primary",
          tone === "muted" && "text-[#64748B]",
          tone === "danger" && "text-red-600",
          (!tone || tone === "default") && "text-[#1A1A1A]",
        )}
      >
        {value}
      </p>
    </div>
  );
}

type LedgerRow = {
  id: string;
  previousQuantity: number;
  adjustmentQuantity: number;
  newQuantity: number;
  reason?: string | null;
  remarks?: string | null;
  createdBy?: string | null;
  createdAt: string;
};

export function InventoryDetailSheet({
  open,
  onOpenChange,
  item,
  onEdit,
  onTransfer,
}: InventoryDetailSheetProps) {
  const available = item ? getAvailableStock(item) : 0;
  const status = item ? getInventoryStockStatus(item) : "in-stock";
  const [ledger, setLedger] = useState<LedgerRow[]>([]);
  const [ledgerError, setLedgerError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !item?.productId) {
      setLedger([]);
      setLedgerError(null);
      return;
    }
    let cancelled = false;
    void warehouseService
      .listLedger(item.productId)
      .then((rows) => {
        if (!cancelled) {
          setLedger(rows);
          setLedgerError(null);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLedger([]);
          setLedgerError("Unable to load stock movement history.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [open, item?.productId]);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="w-full gap-0 overflow-y-auto sm:max-w-lg"
      >
        {item ? (
          <>
            <SheetHeader className="border-b border-gray-100 p-5">
              <div className="flex items-start gap-4 pr-8">
                <div className="relative size-16 shrink-0 overflow-hidden rounded-xl bg-gray-100">
                  <SafeRemoteImage
                    src={item.imageUrl}
                    alt={item.productName}
                    fill
                    className="object-cover"
                    sizes="64px"
                  />
                </div>
                <div className="min-w-0">
                  <SheetTitle className="text-lg text-[#1A1A1A]">
                    {item.productName}
                  </SheetTitle>
                  <SheetDescription className="mt-1">
                    {item.sku}
                  </SheetDescription>
                  <div className="mt-3">
                    <InventoryStatusBadge status={status} />
                  </div>
                </div>
              </div>
            </SheetHeader>

            <div className="space-y-6 p-5">
              <section>
                <h3 className="text-sm font-semibold text-[#1A1A1A]">
                  Product Details
                </h3>
                <div className="mt-3 grid grid-cols-2 gap-3">
                  <Metric label="Category" value={item.category} />
                  <Metric label="Unit" value={item.unit} />
                  <Metric
                    label="Purchase Price"
                    value={`₹${item.purchasePrice.toLocaleString("en-IN")}`}
                  />
                  <Metric
                    label="Minimum Stock"
                    value={formatStockQuantity(item.minimumStock, item.unit)}
                    tone="muted"
                  />
                </div>
              </section>

              <section>
                <h3 className="text-sm font-semibold text-[#1A1A1A]">
                  Current Stock
                </h3>
                <div className="mt-3 grid grid-cols-2 gap-3">
                  <Metric
                    label="Current Stock"
                    value={formatStockQuantity(item.currentStock, item.unit)}
                  />
                  <Metric
                    label="Reserved"
                    value={formatStockQuantity(item.committedStock, item.unit)}
                  />
                  <Metric
                    label="Available"
                    value={formatStockQuantity(available, item.unit)}
                    tone={
                      status === "out-of-stock"
                        ? "danger"
                        : status === "low-stock"
                          ? "warning"
                          : "default"
                    }
                  />
                  <Metric
                    label="Stock Value"
                    value={`₹${(item.currentStock * item.purchasePrice).toLocaleString("en-IN")}`}
                  />
                </div>
              </section>

              <section>
                <h3 className="text-sm font-semibold text-[#1A1A1A]">
                  Stock movement history
                </h3>
                {ledgerError ? (
                  <p className="mt-3 text-sm text-red-600">{ledgerError}</p>
                ) : ledger.length === 0 ? (
                  <p className="mt-3 text-sm text-[#64748B]">
                    No stock movements recorded for this product.
                  </p>
                ) : (
                  <div className="mt-3 space-y-2">
                    {ledger.slice(0, 12).map((row) => (
                      <div
                        key={row.id}
                        className="rounded-lg border border-gray-100 bg-[#FAFAFA] p-3"
                      >
                        <p className="text-xs text-[#64748B]">
                          {new Date(row.createdAt).toLocaleString("en-IN")}
                          {row.createdBy ? ` · ${row.createdBy}` : ""}
                        </p>
                        <p className="mt-1 text-sm font-medium text-[#1A1A1A]">
                          {row.previousQuantity} → {row.newQuantity}
                          {row.reason ? ` · ${row.reason}` : ""}
                        </p>
                        {row.remarks ? (
                          <p className="mt-1 text-xs text-[#64748B]">
                            {row.remarks}
                          </p>
                        ) : null}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>

            {onEdit || onTransfer ? (
              <div className="flex items-center justify-end gap-2 border-t border-gray-100 p-5">
                {onTransfer ? (
                  <Button
                    type="button"
                    variant="outline"
                    className="gap-2"
                    onClick={() => onTransfer(item)}
                  >
                    <ArrowRightLeft className="size-4" />
                    Transfer
                  </Button>
                ) : null}
                {onEdit ? (
                  <Button
                    type="button"
                    className="gap-2"
                    onClick={() => onEdit(item)}
                  >
                    <Pencil className="size-4" />
                    Edit Stock
                  </Button>
                ) : null}
              </div>
            ) : null}
          </>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
