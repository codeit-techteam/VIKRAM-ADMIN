import api from "@/services/api";
import { API_ENDPOINTS } from "@/constants/api-endpoints";

export interface WhatsappConfiguration {
  integrationStatus: "CONNECTED" | "NOT_CONFIGURED" | "ERROR";
  integrationDetail: string;
  campaignName: string;
  templateName: string;
  senderConfigured: boolean;
  senderMasked: string | null;
  totalRecipients: number;
  activeRecipients: number;
  inactiveRecipients: number;
  failedNotifications: number;
  lastSuccessfulSubmissionAt: string | null;
  warning: string | null;
}

export interface WhatsappRecipient {
  id: string;
  name: string;
  phoneNumber: string;
  normalizedPhoneNumber: string;
  countryCode: string;
  department: string;
  departmentLabel: string;
  notificationType: string;
  notificationTypeLabel: string;
  isActive: boolean;
  description: string | null;
  createdAt: string;
  updatedAt: string;
  lastNotificationAt: string | null;
  createdByName: string | null;
  updatedByName: string | null;
}

export interface WhatsappRecipientInput {
  name: string;
  countryCode: string;
  phoneNumber: string;
  department: string;
  notificationType: string;
  isActive: boolean;
  description?: string;
  confirmStopNotifications?: boolean;
}

export interface WhatsappTestResult {
  accepted: boolean;
  providerMessageId: string | null;
  status: string;
  failureCode: string | null;
  failureReason: string | null;
  providerResponse: unknown;
  note: string;
}

interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

async function unwrap<T>(
  promise: Promise<{ data: ApiResponse<T> }>,
): Promise<T> {
  const { data } = await promise;
  return data.data;
}

export function getWhatsappConfiguration() {
  return unwrap(
    api.get<ApiResponse<WhatsappConfiguration>>(
      API_ENDPOINTS.WHATSAPP_NOTIFICATIONS.CONFIGURATION,
    ),
  );
}

export function listWhatsappRecipients() {
  return unwrap(
    api.get<ApiResponse<WhatsappRecipient[]>>(
      API_ENDPOINTS.WHATSAPP_NOTIFICATIONS.RECIPIENTS,
    ),
  );
}

export function createWhatsappRecipient(input: WhatsappRecipientInput) {
  return unwrap(
    api.post<ApiResponse<WhatsappRecipient>>(
      API_ENDPOINTS.WHATSAPP_NOTIFICATIONS.RECIPIENTS,
      input,
    ),
  );
}

export function updateWhatsappRecipient(
  id: string,
  input: WhatsappRecipientInput,
) {
  return unwrap(
    api.patch<ApiResponse<WhatsappRecipient>>(
      API_ENDPOINTS.WHATSAPP_NOTIFICATIONS.RECIPIENT(id),
      input,
    ),
  );
}

export function updateWhatsappRecipientStatus(
  id: string,
  isActive: boolean,
  confirmStopNotifications = false,
) {
  return unwrap(
    api.patch<ApiResponse<WhatsappRecipient>>(
      API_ENDPOINTS.WHATSAPP_NOTIFICATIONS.RECIPIENT_STATUS(id),
      { isActive, confirmStopNotifications },
    ),
  );
}

export function archiveWhatsappRecipient(
  id: string,
  confirmStopNotifications = false,
) {
  return unwrap(
    api.delete<ApiResponse<{ id: string; archived: boolean }>>(
      API_ENDPOINTS.WHATSAPP_NOTIFICATIONS.RECIPIENT(id),
      { params: { confirmStopNotifications } },
    ),
  );
}

export function sendWhatsappTest(id: string) {
  return unwrap(
    api.post<ApiResponse<WhatsappTestResult>>(
      API_ENDPOINTS.WHATSAPP_NOTIFICATIONS.RECIPIENT_TEST(id),
      { confirm: true },
    ),
  );
}
