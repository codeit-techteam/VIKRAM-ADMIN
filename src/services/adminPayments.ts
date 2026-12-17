import { API_ENDPOINTS } from "@/constants/api-endpoints";
import api from "@/services/api";
import type { ApiResponse, PaginationParams } from "@/types/api";

export type GatewayPaymentStatus =
  | "CREATED"
  | "PENDING"
  | "AUTHORIZED"
  | "CAPTURED"
  | "FAILED"
  | "CANCELLED"
  | "REFUNDED"
  | "VERIFICATION_FAILED";

export interface AdminGatewayPayment {
  id: string;
  orderId: string;
  orderNumber: string | null;
  orderStatus: string | null;
  orderPaymentStatus: string | null;
  customerId: string;
  customerName: string | null;
  customerPhone: string | null;
  provider: string;
  providerOrderId: string;
  providerPaymentId: string | null;
  providerRefundId: string | null;
  amount: number;
  amountPaise: number;
  refundAmountPaise: number | null;
  currency: string;
  status: GatewayPaymentStatus;
  method: string | null;
  failureCode: string | null;
  failureDescription: string | null;
  verifiedAt: string | null;
  capturedAt: string | null;
  refundedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminPaymentWebhookEvent {
  id: string;
  eventType: string;
  processingStatus: string;
  receivedAt: string;
  processedAt: string | null;
  errorMessage: string | null;
  dedupeKey: string;
}

export interface AdminPaymentRefundRow {
  id: string;
  amount: number;
  amountPaise: number | null;
  status: string;
  reason: string;
  providerRefundId: string | null;
  processedAt: string | null;
  createdAt: string;
}

export type AdminGatewayPaymentDetail = AdminGatewayPayment & {
  refunds: AdminPaymentRefundRow[];
  webhooks: AdminPaymentWebhookEvent[];
};

export interface AdminPaymentsSummary {
  total: number;
  captured: number;
  pending: number;
  failed: number;
  refunded: number;
  amountPaiseCaptured: number;
  amountPaiseRefunded: number;
}

export interface AdminPaymentsListParams extends PaginationParams {
  status?: GatewayPaymentStatus;
  fromDate?: string;
  toDate?: string;
}

export interface AdminPaymentsListResult {
  data: AdminGatewayPayment[];
  summary: AdminPaymentsSummary;
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

type ListApiResponse = ApiResponse<AdminGatewayPayment[]> & {
  summary: AdminPaymentsSummary;
  meta: AdminPaymentsListResult["meta"];
};

export const adminPaymentsService = {
  list: async (
    params?: AdminPaymentsListParams,
  ): Promise<AdminPaymentsListResult> => {
    const { data } = await api.get<ListApiResponse>(
      API_ENDPOINTS.ADMIN_PAYMENTS.BASE,
      { params },
    );
    return {
      data: data.data ?? [],
      summary: data.summary,
      meta: data.meta,
    };
  },

  getById: async (id: string): Promise<AdminGatewayPaymentDetail> => {
    const { data } = await api.get<ApiResponse<AdminGatewayPaymentDetail>>(
      API_ENDPOINTS.ADMIN_PAYMENTS.BY_ID(id),
    );
    return data.data;
  },

  reconcile: async (id: string): Promise<AdminGatewayPaymentDetail> => {
    const { data } = await api.post<ApiResponse<AdminGatewayPaymentDetail>>(
      API_ENDPOINTS.ADMIN_PAYMENTS.RECONCILE(id),
    );
    return data.data;
  },

  refund: async (
    id: string,
    payload: {
      reason: string;
      amountPaise?: number;
      idempotencyKey?: string;
    },
  ): Promise<AdminGatewayPaymentDetail> => {
    const { data } = await api.post<ApiResponse<AdminGatewayPaymentDetail>>(
      API_ENDPOINTS.ADMIN_PAYMENTS.REFUND(id),
      payload,
    );
    return data.data;
  },
};
