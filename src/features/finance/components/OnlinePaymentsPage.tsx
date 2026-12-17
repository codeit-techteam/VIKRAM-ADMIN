"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { format } from "date-fns";
import { RefreshCw, RotateCcw, Undo2 } from "lucide-react";

import { EmptyState } from "@/components/shared/EmptyState";
import { PageHeader } from "@/components/shared/PageHeader";
import { Pagination } from "@/components/shared/Pagination";
import { StatCard } from "@/components/shared/StatCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { getNavBreadcrumbsFromPath } from "@/constants/navigation.constants";
import { ROUTES } from "@/constants/routes";
import { CeConfirmationDialog } from "@/features/customer-executive/components/shared/CeConfirmationDialog";
import {
  adminPaymentsService,
  type AdminGatewayPayment,
  type AdminGatewayPaymentDetail,
  type AdminPaymentsSummary,
  type GatewayPaymentStatus,
} from "@/services/adminPayments";
import { formatCurrency } from "@/utils/format-currency";
import { notify } from "@/utils/notify";

const PAGE_SIZE = 20;

const STATUS_OPTIONS: Array<GatewayPaymentStatus | "ALL"> = [
  "ALL",
  "CAPTURED",
  "PENDING",
  "CREATED",
  "AUTHORIZED",
  "FAILED",
  "CANCELLED",
  "REFUNDED",
];

function paiseToRupees(paise: number): number {
  return Number((paise / 100).toFixed(2));
}

function statusTone(status: string): string {
  switch (status) {
    case "CAPTURED":
    case "AUTHORIZED":
      return "text-emerald-700";
    case "REFUNDED":
      return "text-sky-700";
    case "FAILED":
    case "VERIFICATION_FAILED":
      return "text-red-700";
    case "CANCELLED":
      return "text-stone-500";
    default:
      return "text-amber-700";
  }
}

export function OnlinePaymentsPage() {
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<AdminGatewayPayment[]>([]);
  const [summary, setSummary] = useState<AdminPaymentsSummary | null>(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [search, setSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [status, setStatus] = useState<GatewayPaymentStatus | "ALL">("ALL");
  const [detail, setDetail] = useState<AdminGatewayPaymentDetail | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [refundTarget, setRefundTarget] = useState<AdminGatewayPayment | null>(
    null,
  );
  const [actionBusy, setActionBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await adminPaymentsService.list({
        page,
        limit: PAGE_SIZE,
        search: appliedSearch || undefined,
        status: status === "ALL" ? undefined : status,
      });
      setRows(result.data);
      setSummary(result.summary);
      setTotalPages(result.meta.totalPages || 1);
      setTotalItems(result.meta.total || 0);
    } catch (error) {
      notify.error(
        error instanceof Error ? error.message : "Failed to load payments",
      );
    } finally {
      setLoading(false);
    }
  }, [page, appliedSearch, status]);

  useEffect(() => {
    void load();
  }, [load]);

  const openDetail = async (paymentId: string) => {
    setDetailOpen(true);
    setDetailLoading(true);
    try {
      const data = await adminPaymentsService.getById(paymentId);
      setDetail(data);
    } catch (error) {
      notify.error(
        error instanceof Error ? error.message : "Failed to load payment",
      );
      setDetailOpen(false);
    } finally {
      setDetailLoading(false);
    }
  };

  const reconcile = async (paymentId: string) => {
    setActionBusy(true);
    try {
      const data = await adminPaymentsService.reconcile(paymentId);
      notify.success("Payment reconciled with Razorpay");
      setDetail(data);
      await load();
    } catch (error) {
      notify.error(error instanceof Error ? error.message : "Reconcile failed");
    } finally {
      setActionBusy(false);
    }
  };

  const confirmRefund = async () => {
    if (!refundTarget) return;
    setActionBusy(true);
    try {
      const data = await adminPaymentsService.refund(refundTarget.id, {
        reason: "Admin-initiated full refund",
        idempotencyKey: `admin-ui:${refundTarget.id}`,
      });
      notify.success("Refund initiated with Razorpay");
      setRefundTarget(null);
      setDetail(data);
      setDetailOpen(true);
      await load();
    } catch (error) {
      notify.error(error instanceof Error ? error.message : "Refund failed");
    } finally {
      setActionBusy(false);
    }
  };

  const stats = useMemo(() => {
    if (!summary) {
      return [
        { label: "Total online", value: "—" },
        { label: "Successful", value: "—" },
        { label: "Pending", value: "—" },
        { label: "Failed", value: "—" },
        { label: "Refunds", value: "—" },
      ];
    }
    return [
      { label: "Total online", value: String(summary.total) },
      {
        label: "Successful",
        value: `${summary.captured} · ${formatCurrency(paiseToRupees(summary.amountPaiseCaptured))}`,
      },
      { label: "Pending", value: String(summary.pending) },
      { label: "Failed", value: String(summary.failed) },
      {
        label: "Refunds",
        value: `${summary.refunded} · ${formatCurrency(paiseToRupees(summary.amountPaiseRefunded))}`,
      },
    ];
  }, [summary]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Online Payments"
        description="Razorpay gateway payments linked to customer orders."
        breadcrumbs={getNavBreadcrumbsFromPath(ROUTES.FINANCE_ONLINE_PAYMENTS)}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {stats.map((stat) => (
          <StatCard key={stat.label} label={stat.label} value={stat.value} />
        ))}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <Input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search order # or Razorpay id"
          className="sm:max-w-sm"
        />
        <Select
          value={status}
          onValueChange={(value) => {
            setStatus(value as GatewayPaymentStatus | "ALL");
            setPage(1);
          }}
        >
          <SelectTrigger className="sm:w-48">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            {STATUS_OPTIONS.map((option) => (
              <SelectItem key={option} value={option}>
                {option === "ALL" ? "All statuses" : option}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button
          variant="secondary"
          onClick={() => {
            setAppliedSearch(search.trim());
            setPage(1);
          }}
        >
          Apply
        </Button>
        <Button
          variant="outline"
          onClick={() => void load()}
          disabled={loading}
        >
          <RefreshCw className="mr-2 h-4 w-4" />
          Refresh
        </Button>
      </div>

      <div className="rounded-lg border bg-white">
        {loading ? (
          <div className="space-y-3 p-4">
            {Array.from({ length: 6 }).map((_, index) => (
              <Skeleton key={index} className="h-10 w-full" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <EmptyState
            title="No online payments"
            description="Captured Razorpay checkouts will appear here."
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Order</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Method</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Razorpay Payment</TableHead>
                <TableHead>Created</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="font-medium">
                    {row.orderNumber ?? row.orderId.slice(0, 8)}
                  </TableCell>
                  <TableCell>
                    <div>{row.customerName || "—"}</div>
                    <div className="text-muted-foreground text-xs">
                      {row.customerPhone}
                    </div>
                  </TableCell>
                  <TableCell>{formatCurrency(row.amount)}</TableCell>
                  <TableCell className="uppercase">
                    {row.method || "—"}
                  </TableCell>
                  <TableCell className={statusTone(row.status)}>
                    {row.status}
                  </TableCell>
                  <TableCell className="font-mono text-xs">
                    {row.providerPaymentId || "—"}
                  </TableCell>
                  <TableCell>
                    {format(new Date(row.createdAt), "dd MMM yyyy, HH:mm")}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void openDetail(row.id)}
                      >
                        View
                      </Button>
                      {(row.status === "CAPTURED" ||
                        row.status === "AUTHORIZED") && (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => setRefundTarget(row)}
                        >
                          <Undo2 className="mr-1 h-3.5 w-3.5" />
                          Refund
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      <Pagination
        currentPage={page}
        totalPages={totalPages}
        totalItems={totalItems}
        onPageChange={setPage}
        pageSize={PAGE_SIZE}
      />

      <Sheet open={detailOpen} onOpenChange={setDetailOpen}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
          <SheetHeader>
            <SheetTitle>Payment detail</SheetTitle>
          </SheetHeader>
          {detailLoading || !detail ? (
            <div className="mt-6 space-y-3">
              <Skeleton className="h-8 w-full" />
              <Skeleton className="h-8 w-3/4" />
              <Skeleton className="h-24 w-full" />
            </div>
          ) : (
            <div className="mt-6 space-y-4 text-sm">
              <DetailRow label="Order" value={detail.orderNumber ?? "—"} />
              <DetailRow label="Amount" value={formatCurrency(detail.amount)} />
              <DetailRow label="Status" value={detail.status} />
              <DetailRow label="Method" value={detail.method ?? "—"} />
              <DetailRow
                label="Razorpay order"
                value={detail.providerOrderId}
              />
              <DetailRow
                label="Razorpay payment"
                value={detail.providerPaymentId ?? "—"}
              />
              <DetailRow
                label="Razorpay refund"
                value={detail.providerRefundId ?? "—"}
              />
              <DetailRow
                label="Captured"
                value={
                  detail.capturedAt
                    ? format(new Date(detail.capturedAt), "dd MMM yyyy, HH:mm")
                    : "—"
                }
              />
              <div className="flex gap-2 pt-2">
                <Button
                  variant="outline"
                  disabled={actionBusy}
                  onClick={() => void reconcile(detail.id)}
                >
                  <RotateCcw className="mr-2 h-4 w-4" />
                  Reconcile
                </Button>
                {(detail.status === "CAPTURED" ||
                  detail.status === "AUTHORIZED") && (
                  <Button
                    variant="secondary"
                    disabled={actionBusy}
                    onClick={() => setRefundTarget(detail)}
                  >
                    Refund
                  </Button>
                )}
              </div>

              <div>
                <h3 className="mb-2 font-medium">Refund history</h3>
                {detail.refunds.length === 0 ? (
                  <p className="text-muted-foreground">No refunds yet.</p>
                ) : (
                  <ul className="space-y-2">
                    {detail.refunds.map((refund) => (
                      <li
                        key={refund.id}
                        className="rounded border px-3 py-2 text-xs"
                      >
                        {formatCurrency(refund.amount)} · {refund.status}
                        <div className="text-muted-foreground">
                          {refund.providerRefundId ?? "pending gateway id"}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div>
                <h3 className="mb-2 font-medium">Webhook events</h3>
                {detail.webhooks.length === 0 ? (
                  <p className="text-muted-foreground">No webhook events.</p>
                ) : (
                  <ul className="space-y-2">
                    {detail.webhooks.map((event) => (
                      <li
                        key={event.id}
                        className="rounded border px-3 py-2 text-xs"
                      >
                        {event.eventType} · {event.processingStatus}
                        <div className="text-muted-foreground">
                          {format(
                            new Date(event.receivedAt),
                            "dd MMM yyyy, HH:mm:ss",
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>

      <CeConfirmationDialog
        open={Boolean(refundTarget)}
        onOpenChange={(open) => {
          if (!open) setRefundTarget(null);
        }}
        title="Issue Razorpay refund?"
        description={
          refundTarget
            ? `Refund ${formatCurrency(refundTarget.amount)} for order ${refundTarget.orderNumber ?? refundTarget.orderId}. This cannot be undone from the admin panel.`
            : ""
        }
        confirmLabel="Refund"
        variant="destructive"
        onConfirm={() => void confirmRefund()}
      />
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b py-2">
      <span className="text-muted-foreground">{label}</span>
      <span className="max-w-[60%] text-right font-medium break-all">
        {value}
      </span>
    </div>
  );
}
