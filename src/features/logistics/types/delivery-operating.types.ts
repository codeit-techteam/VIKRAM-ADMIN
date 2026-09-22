/** ISO weekdays: 1 = Monday … 7 = Sunday */
export type IsoWeekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export interface DeliveryOperatingConfig {
  timezone: string;
  openMinutes: number;
  closeMinutes: number;
  slotDurationMinutes: number;
  workingWeekdays: number[];
  holidayDates: string[];
  updatedAt?: string;
  updatedBy?: string | null;
  updatedByName?: string | null;
}

export type UpdateDeliveryOperatingConfigPayload = Partial<{
  timezone: string;
  openMinutes: number;
  closeMinutes: number;
  slotDurationMinutes: number;
  workingWeekdays: number[];
  holidayDates: string[];
}>;

export type DeliveryScheduleBucket =
  | "today"
  | "tomorrow"
  | "scheduled"
  | "all";

export interface DeliveryScheduleOrder {
  id: string;
  orderNumber: string;
  orderStatus: string;
  paymentStatus?: string | null;
  paymentMethod?: string | null;
  grandTotal: number;
  deliveryPreferenceType?: string | null;
  scheduledDate: string | null;
  scheduledStartAt: string | null;
  scheduledEndAt: string | null;
  scheduledStartMinutes: number | null;
  scheduledEndMinutes: number | null;
  scheduledSlotLabel: string | null;
  expectedDeliveryAt: string | null;
  deliveryVehicleType?: string | null;
  deliveryCustomerRemark?: string | null;
  deliveryCallOnArrival?: boolean;
  deliveryLeaveAtSecurity?: boolean;
  deliveryHeavyVehicleAccess?: boolean;
  openAreaConfirmed?: boolean | null;
  customer: {
    id: string;
    fullName: string | null;
    phone: string | null;
  } | null;
  hub: {
    id: string;
    name: string;
    code: string;
  } | null;
  assignedDriver: {
    id: string;
    name: string;
    phone: string | null;
  } | null;
  assignedVehicle: {
    id: string;
    registration: string;
    vehicleType?: string | null;
  } | null;
  address: {
    siteName: string | null;
    line1: string | null;
    city: string | null;
    pincode: string | null;
  };
  proposedSlotId?: string | null;
  proposedStartAt?: string | null;
  proposedEndAt?: string | null;
  rescheduleReason?: string | null;
}

export interface DeliveryScheduleGroup {
  startMinutes: number | null;
  endMinutes: number | null;
  label: string;
  orders: DeliveryScheduleOrder[];
}

export interface DeliveryScheduleResponse {
  date: string;
  dateLabel: string;
  timezone: string;
  operatingWindow: {
    startMinutes: number;
    endMinutes: number;
    slotDurationMinutes: number;
  };
  bucket: DeliveryScheduleBucket;
  total: number;
  page: number;
  limit: number;
  groups: DeliveryScheduleGroup[];
  orders: DeliveryScheduleOrder[];
}

export interface DeliveryScheduleQuery {
  date?: string;
  bucket?: DeliveryScheduleBucket;
  hubId?: string;
  search?: string;
  status?: string;
  vehicleType?: string;
  page?: number;
  limit?: number;
}

export const WEEKDAY_OPTIONS: Array<{ value: IsoWeekday; label: string }> = [
  { value: 1, label: "Monday" },
  { value: 2, label: "Tuesday" },
  { value: 3, label: "Wednesday" },
  { value: 4, label: "Thursday" },
  { value: 5, label: "Friday" },
  { value: 6, label: "Saturday" },
  { value: 7, label: "Sunday" },
];

export const DEFAULT_OPERATING_CONFIG: DeliveryOperatingConfig = {
  timezone: "Asia/Kolkata",
  openMinutes: 11 * 60,
  closeMinutes: 16 * 60 + 30,
  slotDurationMinutes: 30,
  workingWeekdays: [1, 2, 3, 4, 5, 6],
  holidayDates: [],
};

export const TIMEZONE_OPTIONS = [
  "Asia/Kolkata",
  "Asia/Dubai",
  "UTC",
] as const;

export const SLOT_DURATION_OPTIONS = [15, 30, 45, 60, 90, 120] as const;
