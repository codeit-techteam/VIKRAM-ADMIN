"use client";

import { useCallback, useEffect, useState } from "react";
import { format } from "date-fns";

import { EmptyState } from "@/components/shared/EmptyState";
import { PageHeader } from "@/components/shared/PageHeader";
import { Pagination } from "@/components/shared/Pagination";
import { StatCard } from "@/components/shared/StatCard";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { getNavBreadcrumbsFromPath } from "@/constants/navigation.constants";
import { ROUTES } from "@/constants/routes";
import { API_ENDPOINTS } from "@/constants/api-endpoints";
import api from "@/services/api";
import type { ApiResponse } from "@/types/api";
import { formatCurrency } from "@/utils/format-currency";
import { notify } from "@/utils/notify";

interface RefundRow {
  id: string;
  amount: number | string;
  reason: string;
  status: string;
  displayStatus?: string;
  refundType?: string;
  providerRefundId?: string | null;
  createdAt: string;
  updatedAt: string;
  customer?: { fullName?: string | null; phone?: string | null } | null;
  order?: { orderNumber?: string | null } | null;
  payment?: {
    providerPaymentId?: string | null;
    amount?: number | string;
  } | null;
}

interface RefundLedgerResponse {
  data: RefundRow[];
  summary: { pending: number; approved: number; rejected: number };
  meta: { page: number; limit: number; total: number; totalPages: number };
}

export function RefundsPage() {
  const [status, setStatus] = useState("ALL");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<RefundRow[]>([]);
  const [summary, setSummary] = useState({
    pending: 0,
    approved: 0,
    rejected: 0,
  });
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get<ApiResponse<RefundLedgerResponse>>(
        API_ENDPOINTS.ADMIN_FINANCE.REFUNDS,
        {
          params: {
            page,
            limit: 20,
            ...(status !== "ALL" ? { status } : {}),
          },
        },
      );
      setRows(data.data.data ?? []);
      setSummary(data.data.summary);
      setTotalPages(data.data.meta.totalPages || 1);
      setTotalItems(data.data.meta.total || 0);
    } catch (error) {
      notify.error(
        error instanceof Error ? error.message : "Unable to load refunds",
      );
    } finally {
      setLoading(false);
    }
  }, [page, status]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Refunds"
        description="Refund ledger linked to original Razorpay payments. A refund is completed only after the provider confirms it."
        breadcrumbs={getNavBreadcrumbsFromPath(ROUTES.FINANCE_REFUNDS)}
        actions={
          <Button variant="outline" onClick={() => void load()}>
            Refresh
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Pending / processing"
          value={formatCurrency(summary.pending)}
        />
        <StatCard label="Processed" value={formatCurrency(summary.approved)} />
        <StatCard label="Failed" value={formatCurrency(summary.rejected)} />
      </div>

      <Select
        value={status}
        onValueChange={(value) => {
          setStatus(value);
          setPage(1);
        }}
      >
        <SelectTrigger className="w-48">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="ALL">All statuses</SelectItem>
          <SelectItem value="PENDING">Pending</SelectItem>
          <SelectItem value="APPROVED">Processed</SelectItem>
          <SelectItem value="REJECTED">Failed</SelectItem>
        </SelectContent>
      </Select>

      {loading ? (
        <p className="text-muted-foreground text-sm">Loading refunds…</p>
      ) : rows.length === 0 ? (
        <EmptyState
          title="No refunds found"
          description="Refunds appear here after an eligible payment is refunded."
        />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Refund ID</TableHead>
              <TableHead>Order</TableHead>
              <TableHead>Customer</TableHead>
              <TableHead>Original payment</TableHead>
              <TableHead>Amount</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Razorpay refund</TableHead>
              <TableHead>Updated</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.id}>
                <TableCell className="font-mono text-xs">
                  {row.id.slice(0, 8)}
                </TableCell>
                <TableCell>{row.order?.orderNumber ?? "—"}</TableCell>
                <TableCell>
                  {row.customer?.fullName ?? "—"}
                  <div className="text-muted-foreground text-xs">
                    {row.customer?.phone ?? ""}
                  </div>
                </TableCell>
                <TableCell className="font-mono text-xs">
                  {row.payment?.providerPaymentId ?? "—"}
                </TableCell>
                <TableCell>{formatCurrency(Number(row.amount))}</TableCell>
                <TableCell>{row.refundType ?? "FULL"}</TableCell>
                <TableCell>{row.displayStatus ?? row.status}</TableCell>
                <TableCell className="font-mono text-xs">
                  {row.providerRefundId ?? "pending gateway id"}
                </TableCell>
                <TableCell>
                  {format(new Date(row.updatedAt), "dd MMM yyyy, HH:mm")}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <Pagination
        currentPage={page}
        totalPages={totalPages}
        pageSize={20}
        totalItems={totalItems}
        onPageChange={setPage}
        itemLabel="refunds"
      />
    </div>
  );
}
