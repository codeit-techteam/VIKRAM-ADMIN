"use client";

import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { formatStockQuantity, getAvailableStock } from "@/mock/inventory";
import type { InventoryItem } from "@/types/inventory.types";

interface InventoryAdjustDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  item: InventoryItem | null;
  isSubmitting?: boolean;
  onConfirm: (payload: {
    availableQty: number;
    minimumStock: number;
    reason: string;
    referenceNo: string;
    remarks: string;
  }) => void;
}

export function InventoryAdjustDialog({
  open,
  onOpenChange,
  item,
  isSubmitting = false,
  onConfirm,
}: InventoryAdjustDialogProps) {
  const [quantity, setQuantity] = useState("");
  const [minimumStock, setMinimumStock] = useState("");
  const [reason, setReason] = useState("");
  const [referenceNo, setReferenceNo] = useState("");
  const [remarks, setRemarks] = useState("");

  useEffect(() => {
    if (item && open) {
      setQuantity(String(getAvailableStock(item)));
      setMinimumStock(String(item.minimumStock));
      setReason("");
      setReferenceNo("");
      setRemarks("");
    }
  }, [item, open]);

  const parsedQty = Number(quantity);
  const parsedMin = Number(minimumStock);
  const valid =
    Number.isFinite(parsedQty) &&
    parsedQty >= 0 &&
    Number.isFinite(parsedMin) &&
    parsedMin >= 0 &&
    reason.trim().length > 0 &&
    remarks.trim().length > 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Edit Inventory</DialogTitle>
          <DialogDescription>
            {item
              ? `Update available stock and reorder level for ${item.productName}.`
              : "Update warehouse stock quantity."}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-1">
          <div>
            <label className="text-xs font-medium tracking-wide text-[#64748B] uppercase">
              Available Qty ({item?.unit ?? "units"})
            </label>
            <Input
              type="number"
              min={0}
              step={1}
              value={quantity}
              onChange={(event) => setQuantity(event.target.value)}
              className="mt-1.5 h-10"
            />
            {item ? (
              <p className="mt-1.5 text-xs text-[#94A3B8]">
                Current:{" "}
                {formatStockQuantity(getAvailableStock(item), item.unit)} ·
                Reserved: {formatStockQuantity(item.committedStock, item.unit)}
              </p>
            ) : null}
          </div>
          <div>
            <label className="text-xs font-medium tracking-wide text-[#64748B] uppercase">
              Minimum Stock
            </label>
            <Input
              type="number"
              min={0}
              step={1}
              value={minimumStock}
              onChange={(event) => setMinimumStock(event.target.value)}
              className="mt-1.5 h-10"
            />
          </div>
          <div>
            <label className="text-xs font-medium tracking-wide text-[#64748B] uppercase">
              Reason
            </label>
            <Input
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Cycle count / damage / correction"
              className="mt-1.5 h-10"
            />
          </div>
          <div>
            <label className="text-xs font-medium tracking-wide text-[#64748B] uppercase">
              Reference
            </label>
            <Input
              value={referenceNo}
              onChange={(event) => setReferenceNo(event.target.value)}
              placeholder="GRN, PO, or count sheet number"
              className="mt-1.5 h-10"
            />
          </div>
          <div>
            <label className="text-xs font-medium tracking-wide text-[#64748B] uppercase">
              Remarks
            </label>
            <Textarea
              value={remarks}
              onChange={(event) => setRemarks(event.target.value)}
              placeholder="Audit notes for this stock movement"
              className="mt-1.5 min-h-20"
            />
          </div>
        </div>

        <DialogFooter className="bg-transparent">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button
            type="button"
            disabled={!valid || isSubmitting}
            onClick={() =>
              onConfirm({
                availableQty: Math.round(parsedQty),
                minimumStock: Math.round(parsedMin),
                reason: reason.trim(),
                referenceNo: referenceNo.trim(),
                remarks: remarks.trim(),
              })
            }
          >
            {isSubmitting ? "Saving..." : "Save Changes"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
