import api from "@/services/api";
import { API_ENDPOINTS } from "@/constants/api-endpoints";
import type {
  DeliveryOperatingConfig,
  DeliveryScheduleQuery,
  DeliveryScheduleResponse,
  UpdateDeliveryOperatingConfigPayload,
} from "@/features/logistics/types/delivery-operating.types";

type ApiEnvelope<T> = {
  success: boolean;
  message: string;
  data: T;
};

export async function getDeliveryOperatingConfig(): Promise<DeliveryOperatingConfig> {
  const { data } = await api.get<ApiEnvelope<DeliveryOperatingConfig>>(
    API_ENDPOINTS.DELIVERY_OPERATING.CONFIG,
  );
  return data.data;
}

export async function updateDeliveryOperatingConfig(
  payload: UpdateDeliveryOperatingConfigPayload,
): Promise<DeliveryOperatingConfig> {
  const { data } = await api.patch<ApiEnvelope<DeliveryOperatingConfig>>(
    API_ENDPOINTS.DELIVERY_OPERATING.CONFIG,
    payload,
  );
  return data.data;
}

export async function getAdminDeliverySchedule(
  params?: DeliveryScheduleQuery,
): Promise<DeliveryScheduleResponse> {
  const { data } = await api.get<ApiEnvelope<DeliveryScheduleResponse>>(
    API_ENDPOINTS.DELIVERY_OPERATING.SCHEDULE,
    { params },
  );
  return data.data;
}
