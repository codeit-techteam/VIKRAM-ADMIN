"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { format } from "date-fns";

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

interface Dashboard {
  total: number;
  pendingReview: number;
  underInvestigation: number;
  approved: number;
  rejected: number;
  awaitingPickup: number;
  awaitingInspection: number;
  refundProcessing: number;
  completed: number;
  totalRefundedAmount: number;
}

interface RefundRow {
  id: string;
  requestNumber: string;
  orderNumber: string;
  customerName?: string | null;
  customerPhone?: string | null;
  items: Array<{ quantity: number }>;
  requestedAmount: number;
  reasonCode: string;
  status: string;
  assignedAdminId?: string | null;
  priority: string;
  createdAt: string;
}

const STATUSES = [
  "ALL",
  "REQUESTED",
  "UNDER_REVIEW",
  "INFO_REQUIRED",
  "APPROVED",
  "REJECTED",
  "RETURN_REQUIRED",
  "PICKUP_SCHEDULED",
  "RECEIVED",
  "INSPECTED",
  "REFUND_INITIATED",
  "REFUND_PROCESSING",
  "REFUNDED",
  "PARTIALLY_REFUNDED",
  "FAILED",
  "ESCALATED",
];

export function RefundsPage() {
  const [status, setStatus] = useState("ALL");
  const [search, setSearch] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<RefundRow[]>([]);
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [dash, list] = await Promise.all([
        api.get<ApiResponse<Dashboard>>(API_ENDPOINTS.ADMIN_REFUNDS.DASHBOARD),
        api.get<
          ApiResponse<{
            data: RefundRow[];
            meta: {
              page: number;
              limit: number;
              total: number;
              totalPages: number;
            };
          }>
        >(API_ENDPOINTS.ADMIN_REFUNDS.BASE, {
          params: {
            page,
            limit: 20,
            ...(status !== "ALL" ? { status } : {}),
            ...(search.trim() ? { search: search.trim() } : {}),
            ...(fromDate ? { fromDate } : {}),
            ...(toDate ? { toDate } : {}),
          },
        }),
      ]);
      setDashboard(dash.data.data);
      setRows(list.data.data.data ?? []);
      setTotalPages(list.data.data.meta.totalPages || 1);
      setTotalItems(list.data.data.meta.total || 0);
    } catch (error) {
      notify.error(
        error instanceof Error ? error.message : "Unable to load refunds",
      );
    } finally {
      setLoading(false);
    }
  }, [fromDate, page, search, status, toDate]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Refunds & Returns"
        description="Customer refund requests from the live database. A refund is completed only after Razorpay confirmation or verified COD payout."
        breadcrumbs={getNavBreadcrumbsFromPath(ROUTES.FINANCE_REFUNDS)}
        actions={
          <div className="flex gap-2">
            <Link href={ROUTES.FINANCE_REFUND_POLICY}>
              <Button variant="outline">Refund policy</Button>
            </Link>
            <Button variant="outline" onClick={() => void load()}>
              Refresh
            </Button>
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard
          label="Total requests"
          value={String(dashboard?.total ?? 0)}
        />
        <StatCard
          label="Pending review"
          value={String(dashboard?.pendingReview ?? 0)}
        />
        <StatCard
          label="Under investigation"
          value={String(dashboard?.underInvestigation ?? 0)}
        />
        <StatCard label="Approved" value={String(dashboard?.approved ?? 0)} />
        <StatCard label="Rejected" value={String(dashboard?.rejected ?? 0)} />
        <StatCard
          label="Awaiting pickup"
          value={String(dashboard?.awaitingPickup ?? 0)}
        />
        <StatCard
          label="Awaiting inspection"
          value={String(dashboard?.awaitingInspection ?? 0)}
        />
        <StatCard
          label="Refund processing"
          value={String(dashboard?.refundProcessing ?? 0)}
        />
        <StatCard label="Completed" value={String(dashboard?.completed ?? 0)} />
        <StatCard
          label="Total refunded"
          value={formatCurrency(dashboard?.totalRefundedAmount ?? 0)}
        />
      </div>

      <div className="flex flex-wrap gap-3">
        <Input
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(1);
          }}
          placeholder="Search request, order, customer"
          className="w-64"
        />
        <Input
          type="date"
          value={fromDate}
          onChange={(event) => {
            setFromDate(event.target.value);
            setPage(1);
          }}
        />
        <Input
          type="date"
          value={toDate}
          onChange={(event) => {
            setToDate(event.target.value);
            setPage(1);
          }}
        />
        <Select
          value={status}
          onValueChange={(value) => {
            setStatus(value);
            setPage(1);
          }}
        >
          <SelectTrigger className="w-56">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {STATUSES.map((value) => (
              <SelectItem key={value} value={value}>
                {value === "ALL" ? "All statuses" : value.replace(/_/g, " ")}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {loading ? (
        <p className="text-muted-foreground text-sm">Loading refunds…</p>
      ) : rows.length === 0 ? (
        <EmptyState
          title="No refund requests found"
          description="Requests appear here after a customer or cancellation creates one."
        />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Request</TableHead>
              <TableHead>Order</TableHead>
              <TableHead>Customer</TableHead>
              <TableHead>Qty</TableHead>
              <TableHead>Amount</TableHead>
              <TableHead>Reason</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Priority</TableHead>
              <TableHead>Requested</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.id}>
                <TableCell>
                  <Link
                    href={`${ROUTES.FINANCE_REFUNDS}/${row.id}`}
                    className="font-mono text-xs underline"
                  >
                    {row.requestNumber}
                  </Link>
                </TableCell>
                <TableCell>{row.orderNumber}</TableCell>
                <TableCell>
                  {row.customerName ?? "—"}
                  <div className="text-muted-foreground text-xs">
                    {row.customerPhone ?? ""}
                  </div>
                </TableCell>
                <TableCell>
                  {row.items.reduce((sum, item) => sum + item.quantity, 0)}
                </TableCell>
                <TableCell>{formatCurrency(row.requestedAmount)}</TableCell>
                <TableCell>{row.reasonCode.replace(/_/g, " ")}</TableCell>
                <TableCell>{row.status.replace(/_/g, " ")}</TableCell>
                <TableCell>{row.priority}</TableCell>
                <TableCell>
                  {format(new Date(row.createdAt), "dd MMM yyyy, HH:mm")}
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
