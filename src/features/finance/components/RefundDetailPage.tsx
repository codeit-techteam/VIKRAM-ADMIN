"use client";

import { useCallback, useEffect, useState } from "react";
import { format } from "date-fns";

import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { getNavBreadcrumbsFromPath } from "@/constants/navigation.constants";
import { ROUTES } from "@/constants/routes";
import { API_ENDPOINTS } from "@/constants/api-endpoints";
import api from "@/services/api";
import type { ApiResponse } from "@/types/api";
import { formatCurrency } from "@/utils/format-currency";
import { notify } from "@/utils/notify";

interface RefundDetail {
  id: string;
  requestNumber: string;
  status: string;
  reasonCode: string;
  description?: string | null;
  requestedAmount: number;
  approvedAmount: number | null;
  maxEligibleAmount: number;
  customerVisibleRemarks?: string | null;
  internalNotes?: string | null;
  providerRefundId?: string | null;
  providerStatus?: string | null;
  customer?: {
    fullName?: string | null;
    phone?: string | null;
    email?: string | null;
  };
  order: {
    orderNumber: string;
    orderStatus: string;
    paymentMethod: string;
    paymentStatus: string;
    grandTotal: number;
    invoice?: { invoiceNumber?: string } | null;
    timeline?: Array<{
      status: string;
      message?: string | null;
      createdAt: string;
    }>;
  };
  payment?: { providerPaymentId?: string | null } | null;
  items: Array<{ quantity: number; productId: string }>;
  evidence: Array<{ id: string; fileUrl: string }>;
  timeline: Array<{
    status: string;
    remarks?: string | null;
    createdAt: string;
  }>;
  previousClaims: Array<{ requestNumber: string; status: string }>;
  inventory: Array<{
    productId: string;
    availableQty: number;
    reservedQty: number;
  }>;
}

const ACTIONS: Array<{ action: string; label: string; confirm?: boolean }> = [
  { action: "review", label: "Start review" },
  { action: "request-info", label: "Request information" },
  { action: "approve", label: "Approve", confirm: true },
  { action: "reject", label: "Reject", confirm: true },
  { action: "require-return", label: "Require return" },
  { action: "schedule-pickup", label: "Schedule pickup" },
  { action: "mark-received", label: "Mark received" },
  { action: "inspect", label: "Record inspection" },
  { action: "initiate-refund", label: "Initiate refund", confirm: true },
  { action: "mark-manual-paid", label: "Mark COD refund paid", confirm: true },
  { action: "replacement", label: "Approve replacement", confirm: true },
  { action: "escalate", label: "Escalate" },
];

export function RefundDetailPage({ id }: { id: string }) {
  const [detail, setDetail] = useState<RefundDetail | null>(null);
  const [remarks, setRemarks] = useState("");
  const [customerRemarks, setCustomerRemarks] = useState("");
  const [reason, setReason] = useState("");
  const [approvedAmount, setApprovedAmount] = useState("");
  const [acceptedQty, setAcceptedQty] = useState("0");
  const [damagedQty, setDamagedQty] = useState("0");
  const [missingQty, setMissingQty] = useState("0");
  const [manualTransferRef, setManualTransferRef] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const { data } = await api.get<ApiResponse<RefundDetail>>(
        API_ENDPOINTS.ADMIN_REFUNDS.BY_ID(id),
      );
      setDetail(data.data);
      setApprovedAmount(String(data.data.requestedAmount));
    } catch (error) {
      notify.error(
        error instanceof Error ? error.message : "Unable to load refund",
      );
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const act = async (action: string, confirm?: boolean) => {
    if (
      confirm &&
      !window.confirm(
        "This action changes financial or inventory state. Continue?",
      )
    ) {
      return;
    }
    setBusy(true);
    try {
      const { data } = await api.post<ApiResponse<RefundDetail>>(
        API_ENDPOINTS.ADMIN_REFUNDS.ACTION(id, action),
        {
          remarks,
          customerVisibleRemarks: customerRemarks,
          reason,
          approvedAmount: approvedAmount ? Number(approvedAmount) : undefined,
          acceptedQty: Number(acceptedQty),
          damagedQty: Number(damagedQty),
          missingQty: Number(missingQty),
          manualTransferRef,
        },
      );
      setDetail(data.data);
      notify.success("Refund action recorded");
    } catch (error) {
      notify.error(error instanceof Error ? error.message : "Action failed");
    } finally {
      setBusy(false);
    }
  };

  if (!detail) {
    return (
      <p className="text-muted-foreground text-sm">Loading refund request…</p>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={detail.requestNumber}
        description={`Order ${detail.order.orderNumber} · ${detail.status.replace(/_/g, " ")}`}
        breadcrumbs={getNavBreadcrumbsFromPath(ROUTES.FINANCE_REFUNDS)}
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-xl border bg-white p-4">
          <h2 className="font-semibold">Customer & payment</h2>
          <p className="mt-2 text-sm">
            {detail.customer?.fullName ?? "Customer"}
          </p>
          <p className="text-muted-foreground text-sm">
            {detail.customer?.phone}
          </p>
          <p className="mt-2 text-sm">
            {detail.order.paymentMethod} · {detail.order.paymentStatus}
          </p>
          <p className="text-sm">
            Payment ref: {detail.payment?.providerPaymentId ?? "—"}
          </p>
          <p className="text-sm">
            Invoice: {detail.order.invoice?.invoiceNumber ?? "Not issued"}
          </p>
        </section>
        <section className="rounded-xl border bg-white p-4">
          <h2 className="font-semibold">Refund calculation</h2>
          <p className="mt-2 text-sm">
            Requested {formatCurrency(detail.requestedAmount)}
          </p>
          <p className="text-sm">
            Approved{" "}
            {detail.approvedAmount != null
              ? formatCurrency(detail.approvedAmount)
              : "—"}
          </p>
          <p className="text-sm">
            Maximum eligible {formatCurrency(detail.maxEligibleAmount)}
          </p>
          <p className="text-sm">
            Provider: {detail.providerStatus ?? "Not initiated"}
          </p>
          <p className="text-sm">Refund ID: {detail.providerRefundId ?? "—"}</p>
        </section>
      </div>

      <section className="rounded-xl border bg-white p-4">
        <h2 className="font-semibold">Customer claim</h2>
        <p className="mt-2 text-sm">{detail.reasonCode.replace(/_/g, " ")}</p>
        <p className="text-muted-foreground text-sm">
          {detail.description ?? "No description"}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {detail.evidence.map((file) => (
            <a
              key={file.id}
              href={file.fileUrl}
              target="_blank"
              rel="noreferrer"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={file.fileUrl}
                alt="Evidence"
                className="h-20 w-20 rounded object-cover"
              />
            </a>
          ))}
        </div>
      </section>

      <section className="rounded-xl border bg-white p-4">
        <h2 className="font-semibold">Inventory at fulfilment hub</h2>
        {detail.inventory.length === 0 ? (
          <p className="text-muted-foreground mt-2 text-sm">
            No hub inventory rows for these products.
          </p>
        ) : (
          <ul className="mt-2 space-y-1 text-sm">
            {detail.inventory.map((row) => (
              <li key={row.productId}>
                {row.productId.slice(0, 8)} · available {row.availableQty} ·
                reserved {row.reservedQty}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-xl border bg-white p-4">
        <h2 className="font-semibold">Previous claims</h2>
        {detail.previousClaims.length === 0 ? (
          <p className="text-muted-foreground mt-2 text-sm">
            No previous claims.
          </p>
        ) : (
          <ul className="mt-2 space-y-1 text-sm">
            {detail.previousClaims.map((claim) => (
              <li key={claim.requestNumber}>
                {claim.requestNumber} · {claim.status}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-xl border bg-white p-4">
        <h2 className="font-semibold">Timeline</h2>
        <ul className="mt-2 space-y-2 text-sm">
          {detail.timeline.map((event) => (
            <li key={`${event.status}-${event.createdAt}`}>
              {event.status.replace(/_/g, " ")} ·{" "}
              {format(new Date(event.createdAt), "dd MMM yyyy, HH:mm")}
              {event.remarks ? ` — ${event.remarks}` : ""}
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-3 rounded-xl border bg-white p-4">
        <h2 className="font-semibold">Admin actions</h2>
        <Textarea
          value={customerRemarks}
          onChange={(event) => setCustomerRemarks(event.target.value)}
          placeholder="Customer-visible remarks"
        />
        <Textarea
          value={remarks}
          onChange={(event) => setRemarks(event.target.value)}
          placeholder="Internal notes"
        />
        <Input
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          placeholder="Rejection reason"
        />
        <Input
          value={approvedAmount}
          onChange={(event) => setApprovedAmount(event.target.value)}
          placeholder="Approved amount"
        />
        <div className="grid gap-2 sm:grid-cols-3">
          <Input
            value={acceptedQty}
            onChange={(event) => setAcceptedQty(event.target.value)}
            placeholder="Accepted qty"
          />
          <Input
            value={damagedQty}
            onChange={(event) => setDamagedQty(event.target.value)}
            placeholder="Damaged qty"
          />
          <Input
            value={missingQty}
            onChange={(event) => setMissingQty(event.target.value)}
            placeholder="Missing qty"
          />
        </div>
        <Input
          value={manualTransferRef}
          onChange={(event) => setManualTransferRef(event.target.value)}
          placeholder="COD bank/UPI transfer reference"
        />
        <div className="flex flex-wrap gap-2">
          {ACTIONS.map((item) => (
            <Button
              key={item.action}
              variant="outline"
              disabled={busy}
              onClick={() => void act(item.action, item.confirm)}
            >
              {item.label}
            </Button>
          ))}
        </div>
      </section>
    </div>
  );
}
