import type {
  BulkDeliveryRequirement,
  BulkFollowUp,
  BulkFollowUpStatus,
  BulkInternalNote,
  BulkProcurementDashboardStats,
  BulkProcurementRequest,
  BulkProcurementStatus,
  BulkQuotation,
  BulkQuotationStatus,
  BulkTimelineEvent,
  BulkNotificationAttempt,
  BulkNotificationRecord,
} from "@/features/bulk-procurement/types";
import { customerExecutiveService } from "@/services/customerExecutive";
import { formatCurrency } from "@/utils/format-currency";

/** Cum / Cubic Metres → Cubic Meter (IndiaMART traditional RMC unit). */
function normalizeVolumeUnit(unit: string): string {
  const key = unit.trim().toLowerCase();
  if (
    key === "cum" ||
    key === "cubic metre" ||
    key === "cubic metres" ||
    key === "cubic meters" ||
    key === "cubic meter"
  ) {
    return "Cubic Meter";
  }
  return unit.trim() || "Units";
}

export const BULK_PROCUREMENT_PAGE_SIZE = 10;

export type BulkStatusFilter = "all" | BulkProcurementStatus;

export type BulkQuickFilter =
  | "all"
  | "open"
  | "assigned"
  | "inProgress"
  | "quoted"
  | "completed"
  | "cancelled"
  | "whatsappPending"
  | "whatsappFailed"
  | "pipeline";

export interface BulkProcurementFilters {
  search: string;
  status: BulkStatusFilter;
  quickFilter: BulkQuickFilter;
  sortBy?: "createdAt" | "enquiryNumber" | "status";
  sortOrder?: "asc" | "desc";
}

export const EMPTY_BULK_PROCUREMENT_FILTERS: BulkProcurementFilters = {
  search: "",
  status: "all",
  quickFilter: "all",
};

export interface BulkProcurementQueryParams {
  page: number;
  limit: number;
  filters: BulkProcurementFilters;
}

export interface BulkProcurementQueryResult {
  data: BulkProcurementRequest[];
  total: number;
  totalPages: number;
  page: number;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object"
    ? (value as Record<string, unknown>)
    : {};
}

function asString(value: unknown, fallback = ""): string {
  if (value == null) return fallback;
  return String(value);
}

function asNumber(value: unknown): number | null {
  if (value == null || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

export function formatPipelineDisplay(
  quotedPipeline: number | null | undefined,
  estimatedPipeline: number | null | undefined,
): string {
  if (quotedPipeline != null && quotedPipeline > 0) {
    return formatCurrency(quotedPipeline);
  }
  if (estimatedPipeline != null && estimatedPipeline > 0) {
    return formatCurrency(estimatedPipeline);
  }
  return "Awaiting Quote";
}

function resolveStatus(raw: string): BulkProcurementStatus {
  const status = raw.toUpperCase() as BulkProcurementStatus;
  const valid: BulkProcurementStatus[] = [
    "NEW",
    "ASSIGNED",
    "CONTACTED",
    "IN_PROGRESS",
    "QUOTE_PREPARED",
    "QUOTE_SENT",
    "QUOTED",
    "NEGOTIATION",
    "CONVERTED",
    "ORDER_CREATED",
    "COMPLETED",
    "REJECTED",
    "CANCELLED",
    "EXPIRED",
  ];
  return valid.includes(status) ? status : "NEW";
}

function mapTimeline(raw: Record<string, unknown>): BulkTimelineEvent[] {
  return asArray(raw.activities).map((item, index) => {
    const activity = asRecord(item);
    return {
      id: asString(activity.id, `activity-${index}`),
      type: asString(activity.type, "STATUS_CHANGED"),
      title: asString(activity.type, "Activity").replaceAll("_", " "),
      description: asString(activity.message),
      date: asString(activity.createdAt, new Date().toISOString()),
      actor: asString(activity.performedBy) || undefined,
    };
  });
}

function mapFollowUps(raw: Record<string, unknown>): BulkFollowUp[] {
  return asArray(raw.followUps).map((item, index) => {
    const row = asRecord(item);
    return {
      id: asString(row.id, `followup-${index}`),
      followUpAt: asString(row.followUpAt),
      note: asString(row.note),
      status: asString(row.status, "PENDING") as BulkFollowUpStatus,
      createdByName:
        row.createdByName != null ? asString(row.createdByName) : null,
      completedAt: row.completedAt != null ? asString(row.completedAt) : null,
      createdAt: asString(row.createdAt, new Date().toISOString()),
    };
  });
}

function mapNotes(raw: Record<string, unknown>): BulkInternalNote[] {
  return asArray(raw.internalNotes).map((item, index) => {
    const row = asRecord(item);
    return {
      id: asString(row.id, `note-${index}`),
      note: asString(row.note),
      createdByName:
        row.createdByName != null ? asString(row.createdByName) : null,
      createdAt: asString(row.createdAt, new Date().toISOString()),
    };
  });
}

function mapQuotations(raw: Record<string, unknown>): BulkQuotation[] {
  return asArray(raw.quotations).map((item, index) => {
    const row = asRecord(item);
    return {
      id: asString(row.id, `quote-${index}`),
      quotationNumber: asString(row.quotationNumber),
      status: asString(row.status, "DRAFT") as BulkQuotationStatus,
      materialLabel: asString(row.materialLabel),
      quantity: asNumber(row.quantity) ?? 0,
      unit: normalizeVolumeUnit(asString(row.unit, "Units")),
      unitPrice: asNumber(row.unitPrice) ?? 0,
      deliveryCharge: asNumber(row.deliveryCharge) ?? 0,
      gstPercent: asNumber(row.gstPercent) ?? 18,
      discountAmount: asNumber(row.discountAmount) ?? 0,
      subtotal: asNumber(row.subtotal) ?? 0,
      gstAmount: asNumber(row.gstAmount) ?? 0,
      totalAmount: asNumber(row.totalAmount) ?? 0,
      productId: row.productId != null ? asString(row.productId) : null,
      notes: row.notes != null ? asString(row.notes) : null,
      validUntil: row.validUntil != null ? asString(row.validUntil) : null,
      sentAt: row.sentAt != null ? asString(row.sentAt) : null,
      acceptedAt: row.acceptedAt != null ? asString(row.acceptedAt) : null,
      rejectedAt: row.rejectedAt != null ? asString(row.rejectedAt) : null,
      createdAt: asString(row.createdAt, new Date().toISOString()),
    };
  });
}

function materialQuantities(
  raw: Record<string, unknown>,
): Array<{ name: string; quantity: number; unit: string }> {
  const categories = asArray(raw.materialCategoriesJson).length
    ? asArray(raw.materialCategoriesJson)
    : asArray(raw.materialCategories);

  return categories
    .map((item) => {
      const rec = asRecord(item);
      const quantity = asNumber(rec.quantity);
      const unit = asString(rec.unit);
      const name = asString(rec.name);
      if (quantity == null || quantity <= 0 || !unit) return null;
      return { name, quantity, unit: normalizeVolumeUnit(unit) };
    })
    .filter(
      (line): line is { name: string; quantity: number; unit: string } =>
        line != null,
    );
}

function materialLabel(raw: Record<string, unknown>): string {
  const isMixed = raw.isMixedLoad === true;
  const categories = asArray(raw.materialCategoriesJson).length
    ? asArray(raw.materialCategoriesJson)
    : asArray(raw.materialCategories);

  if (isMixed || categories.length > 1) {
    const names = categories
      .map((item) => asString(asRecord(item).name))
      .filter(Boolean);
    if (names.length) {
      return names.length === 1 ? names[0] : `Mixed Load (${names.join(", ")})`;
    }
    if (isMixed) return "Mixed Load";
  }

  return (
    asString(raw.materialCategoryName) ||
    asString(raw.materialTypeLabel) ||
    asString(raw.productType) ||
    "Material"
  );
}

export function mapBulkEnquiry(
  rawInput: Record<string, unknown>,
): BulkProcurementRequest {
  const raw = asRecord(rawInput);
  const customer = asRecord(raw.customer);
  const profile = asRecord(customer.profile);
  const executiveUser = asRecord(raw.assignedExecutiveUser);

  const estimatedValue = asNumber(raw.estimatedValue);
  const quotedValue = asNumber(raw.quotedValue);
  const quantity = asNumber(raw.expectedQuantity) ?? 0;
  const unit = normalizeVolumeUnit(asString(raw.expectedUnit, "Units"));
  const materialLines = materialQuantities(raw);
  const quantityLabel =
    materialLines.length > 0
      ? materialLines
          .map((line) =>
            line.name
              ? `${line.quantity} ${line.unit} ${line.name}`
              : `${line.quantity} ${line.unit}`,
          )
          .join(", ")
      : `${quantity} ${unit}`;

  const customerName =
    asString(raw.customerNameSnapshot) ||
    asString(customer.fullName) ||
    "Customer";
  const customerPhone =
    asString(raw.customerPhoneSnapshot) || asString(customer.phone);
  const company =
    asString(raw.companyName) || asString(profile.companyName) || "—";

  const assignedExecutiveName =
    asString(executiveUser.fullName) || asString(raw.assignedExecutive) || null;

  return {
    id: asString(raw.id),
    enquiryNumber: asString(raw.enquiryNumber) || asString(raw.id).slice(0, 8),
    company,
    customerId: asString(raw.customerId || customer.id),
    customerName,
    customerPhone,
    customerEmail:
      asString(raw.customerEmailSnapshot) || asString(customer.email) || null,
    project: asString(raw.projectName) || "—",
    projectLocation: asString(raw.location) || "—",
    material: materialLabel(raw),
    quantity,
    unit,
    quantityLabel,
    materialLines,
    deliveryRequirement: raw.deliveryRequirement
      ? (asString(raw.deliveryRequirement) as BulkDeliveryRequirement)
      : null,
    deliveryDate: raw.deliveryDate != null ? asString(raw.deliveryDate) : null,
    status: resolveStatus(asString(raw.status, "NEW")),
    assignedExecutiveId:
      raw.assignedExecutiveId != null
        ? asString(raw.assignedExecutiveId)
        : executiveUser.id
          ? asString(executiveUser.id)
          : null,
    assignedExecutiveName,
    estimatedValue,
    quotedValue,
    pipelineDisplay: formatPipelineDisplay(quotedValue, estimatedValue),
    remarks: raw.remarks != null ? asString(raw.remarks) : null,
    additionalNotes:
      raw.additionalNotes != null ? asString(raw.additionalNotes) : null,
    preferredContact:
      raw.preferredContact != null ? asString(raw.preferredContact) : null,
    customerType:
      raw.customerTypeSnapshot != null
        ? asString(raw.customerTypeSnapshot)
        : null,
    addressLine: raw.addressLine != null ? asString(raw.addressLine) : null,
    deliveryAddress: deliveryAddressLabel(raw),
    whatsappStatus: asString(raw.whatsappStatus) || undefined,
    notifications: mapNotifications(raw),
    convertedOrderId:
      raw.convertedOrderId != null ? asString(raw.convertedOrderId) : null,
    addressId: raw.addressId != null ? asString(raw.addressId) : null,
    city: raw.city != null ? asString(raw.city) : null,
    state: raw.state != null ? asString(raw.state) : null,
    pincode: raw.pincode != null ? asString(raw.pincode) : null,
    createdAt: asString(raw.createdAt, new Date().toISOString()),
    updatedAt: asString(raw.updatedAt, new Date().toISOString()),
    timeline: mapTimeline(raw),
    followUps: mapFollowUps(raw),
    internalNotes: mapNotes(raw),
    quotations: mapQuotations(raw),
  };
}

function deliveryAddressLabel(raw: Record<string, unknown>): string {
  const address = asRecord(raw.address);
  const parts = [
    asString(raw.addressLine) || asString(address.line1),
    asString(address.line2),
    asString(address.landmark),
    asString(raw.location),
    asString(raw.city) || asString(address.city),
    asString(raw.state) || asString(address.state),
    asString(raw.pincode) || asString(address.pincode),
  ].filter(Boolean);
  const unique: string[] = [];
  for (const part of parts) {
    if (!unique.some((item) => item.toLowerCase() === part.toLowerCase())) {
      unique.push(part);
    }
  }
  return unique.join(", ");
}

function mapNotifications(
  raw: Record<string, unknown>,
): BulkNotificationRecord[] {
  return asArray(raw.notifications).map((item, index) => {
    const row = asRecord(item);
    const attempts = asArray(row.attempts).map((attemptItem, attemptIndex) => {
      const attempt = asRecord(attemptItem);
      return {
        id: asString(attempt.id, `attempt-${attemptIndex}`),
        attemptNumber: asNumber(attempt.attemptNumber) ?? attemptIndex + 1,
        outcome: asString(attempt.outcome),
        httpStatus: asNumber(attempt.httpStatus),
        providerMessageId:
          attempt.providerMessageId != null
            ? asString(attempt.providerMessageId)
            : null,
        errorCode:
          attempt.errorCode != null ? asString(attempt.errorCode) : null,
        errorMessage:
          attempt.errorMessage != null ? asString(attempt.errorMessage) : null,
        createdAt: asString(attempt.createdAt),
      } satisfies BulkNotificationAttempt;
    });
    return {
      id: asString(row.id, `notification-${index}`),
      channel: asString(row.channel),
      recipientMasked: asString(row.recipientMasked, "••••"),
      recipient: row.recipient != null ? asString(row.recipient) : undefined,
      campaignName:
        row.campaignName != null ? asString(row.campaignName) : null,
      templateName:
        row.templateName != null ? asString(row.templateName) : null,
      status: asString(row.status),
      providerMessageId:
        row.providerMessageId != null ? asString(row.providerMessageId) : null,
      attemptCount: asNumber(row.attemptCount) ?? 0,
      lastAttemptAt:
        row.lastAttemptAt != null ? asString(row.lastAttemptAt) : null,
      acceptedAt: row.acceptedAt != null ? asString(row.acceptedAt) : null,
      deliveredAt: row.deliveredAt != null ? asString(row.deliveredAt) : null,
      readAt: row.readAt != null ? asString(row.readAt) : null,
      failureCode: row.failureCode != null ? asString(row.failureCode) : null,
      failureReason:
        row.failureReason != null ? asString(row.failureReason) : null,
      permanentFailure: row.permanentFailure === true,
      deliveryConfirmed: row.deliveryConfirmed === true,
      retryable: row.retryable === true,
      resendable: row.resendable === true,
      recipientName:
        row.recipientName != null ? asString(row.recipientName) : null,
      attempts,
    };
  });
}

function statusForQuickFilter(
  quickFilter: BulkQuickFilter,
): string | undefined {
  switch (quickFilter) {
    case "open":
      return "NEW";
    case "assigned":
      return "ASSIGNED";
    case "inProgress":
      return "IN_PROGRESS";
    case "completed":
      return "COMPLETED";
    case "cancelled":
      return "CANCELLED";
    default:
      return undefined;
  }
}

export async function getBulkProcurementRequests(
  params: BulkProcurementQueryParams,
): Promise<BulkProcurementQueryResult> {
  const { filters } = params;
  const statusFromQuick = statusForQuickFilter(filters.quickFilter);
  const status =
    filters.quickFilter !== "all" &&
    filters.quickFilter !== "pipeline" &&
    filters.quickFilter !== "quoted" &&
    filters.quickFilter !== "whatsappPending" &&
    filters.quickFilter !== "whatsappFailed" &&
    statusFromQuick
      ? statusFromQuick
      : filters.status !== "all"
        ? filters.status
        : undefined;
  const whatsappStatus =
    filters.quickFilter === "whatsappPending"
      ? "pending"
      : filters.quickFilter === "whatsappFailed"
        ? "failed"
        : undefined;
  const statusGroup = filters.quickFilter === "quoted" ? "quoted" : undefined;

  const result = await customerExecutiveService.getBulkEnquiries({
    page: params.page,
    limit: params.limit,
    search: filters.search.trim() || undefined,
    status,
    whatsappStatus,
    statusGroup,
    sortBy: filters.sortBy,
    sortOrder: filters.sortOrder,
  });

  const data = result.data.map((row) => mapBulkEnquiry(row));
  const total = result.meta?.total ?? data.length;
  const totalPages = Math.max(1, result.meta?.totalPages ?? 1);
  const page = result.meta?.page ?? params.page;

  return { data, total, totalPages, page };
}

export async function getBulkProcurementStats(): Promise<BulkProcurementDashboardStats> {
  const raw = await customerExecutiveService.getBulkStats();
  const estimatedPipeline = asNumber(raw.estimatedPipeline) ?? 0;
  const quotedPipeline = asNumber(raw.quotedPipeline) ?? 0;

  return {
    total: asNumber(raw.total) ?? 0,
    openRequests: asNumber(raw.openRequests) ?? 0,
    assigned: asNumber(raw.assigned) ?? 0,
    inProgress: asNumber(raw.inProgress) ?? 0,
    quoted: asNumber(raw.quoted) ?? 0,
    completed: asNumber(raw.completed) ?? 0,
    cancelled: asNumber(raw.cancelled) ?? 0,
    whatsappPending: asNumber(raw.whatsappPending) ?? 0,
    whatsappFailed: asNumber(raw.whatsappFailed) ?? 0,
    estimatedPipeline,
    quotedPipeline,
    convertedValue: asNumber(raw.convertedValue) ?? 0,
    awaitingQuoteCount: asNumber(raw.awaitingQuoteCount) ?? undefined,
    pipelineDisplay: formatPipelineDisplay(quotedPipeline, estimatedPipeline),
  };
}

export async function getBulkProcurementById(
  id: string,
): Promise<BulkProcurementRequest | null> {
  try {
    const raw = await customerExecutiveService.getBulkEnquiryById(id);
    return mapBulkEnquiry(raw);
  } catch {
    return null;
  }
}

export async function getLatestBulkLeads(limit = 5) {
  const result = await customerExecutiveService.getBulkEnquiries({
    page: 1,
    limit,
    status: "NEW",
  });
  return result.data.map((row) => mapBulkEnquiry(row));
}

export async function updateBulkProcurementStatus(
  id: string,
  status: string,
  remarks?: string,
) {
  return customerExecutiveService.updateBulkStatus(id, status, remarks);
}

export async function assignBulkProcurement(
  id: string,
  payload: { executiveId?: string; assignedExecutive?: string },
) {
  return customerExecutiveService.assignBulkEnquiry(id, payload);
}

export async function addBulkFollowUp(
  id: string,
  payload: { followUpAt: string; note: string },
) {
  return customerExecutiveService.addBulkFollowUp(id, payload);
}

export async function updateBulkFollowUpStatus(
  id: string,
  followUpId: string,
  status: string,
) {
  return customerExecutiveService.updateBulkFollowUpStatus(
    id,
    followUpId,
    status,
  );
}

export async function addBulkNote(id: string, note: string) {
  return customerExecutiveService.addBulkNote(id, note);
}

export async function createBulkQuotation(
  id: string,
  payload: {
    materialLabel: string;
    quantity: number;
    unit: string;
    unitPrice: number;
    deliveryCharge?: number;
    gstPercent?: number;
    discountAmount?: number;
    productId?: string;
    notes?: string;
    validUntil?: string;
  },
) {
  return customerExecutiveService.createBulkQuotation(id, payload);
}

export async function updateBulkQuotationStatus(
  id: string,
  quotationId: string,
  status: string,
) {
  return customerExecutiveService.updateBulkQuotationStatus(
    id,
    quotationId,
    status,
  );
}

export async function convertBulkEnquiry(
  id: string,
  payload?: { productId?: string; addressId?: string; quotationId?: string },
) {
  return customerExecutiveService.convertBulkEnquiry(id, payload);
}

export async function rejectBulkEnquiry(id: string, remarks?: string) {
  return customerExecutiveService.rejectBulkEnquiry(id, remarks);
}

export async function cancelBulkEnquiry(id: string, remarks?: string) {
  return customerExecutiveService.cancelBulkEnquiry(id, remarks);
}

export async function retryBulkNotification(
  id: string,
  notificationId: string,
) {
  return customerExecutiveService.retryBulkNotification(id, notificationId);
}

export async function resendBulkNotification(
  id: string,
  notificationId: string,
) {
  return customerExecutiveService.resendBulkNotification(id, notificationId);
}
