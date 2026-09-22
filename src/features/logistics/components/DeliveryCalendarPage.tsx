"use client";

import { format } from "date-fns";
import {
  CalendarDays,
  MapPin,
  Phone,
  RefreshCw,
  Search,
  Truck,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";

import { EmptyState } from "@/components/shared/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  getAdminDeliverySchedule,
  getDeliveryOperatingConfig,
} from "@/features/logistics/services/delivery-operating.service";
import type {
  DeliveryOperatingConfig,
  DeliveryScheduleBucket,
  DeliveryScheduleResponse,
} from "@/features/logistics/types/delivery-operating.types";
import {
  formatMinutesLabel,
  isDeliveryHolidayDate,
  todayDateKeyInTimezone,
} from "@/features/logistics/utils/delivery-operating.utils";
import { getApiErrorMessage } from "@/services/api";
import { hubsService } from "@/services/hubs.service";
import { formatCurrency } from "@/utils/format-currency";
import { notify } from "@/utils/notify";

const BUCKET_OPTIONS: Array<{ value: DeliveryScheduleBucket; label: string }> =
  [
    { value: "all", label: "Selected date" },
    { value: "today", label: "Today" },
    { value: "tomorrow", label: "Tomorrow" },
    { value: "scheduled", label: "Upcoming scheduled" },
  ];

function instructionBadges(order: {
  deliveryCallOnArrival?: boolean;
  deliveryLeaveAtSecurity?: boolean;
  deliveryHeavyVehicleAccess?: boolean;
  openAreaConfirmed?: boolean | null;
}) {
  const badges: string[] = [];
  if (order.deliveryCallOnArrival) badges.push("Call on arrival");
  if (order.deliveryLeaveAtSecurity) badges.push("Leave at security");
  if (order.deliveryHeavyVehicleAccess) badges.push("Heavy vehicle access");
  if (order.openAreaConfirmed === true) badges.push("Open area confirmed");
  if (order.openAreaConfirmed === false) badges.push("Open area not confirmed");
  return badges;
}

export function DeliveryCalendarPage() {
  const [isLoading, setIsLoading] = useState(true);
  const [isError, setIsError] = useState(false);
  const [config, setConfig] = useState<DeliveryOperatingConfig | null>(null);
  const [schedule, setSchedule] = useState<DeliveryScheduleResponse | null>(
    null,
  );
  const [date, setDate] = useState(() => todayDateKeyInTimezone());
  const [bucket, setBucket] = useState<DeliveryScheduleBucket>("all");
  const [hubId, setHubId] = useState("all");
  const [search, setSearch] = useState("");
  const [searchDraft, setSearchDraft] = useState("");
  const [hubOptions, setHubOptions] = useState<
    Array<{ id: string; name: string; code: string }>
  >([]);

  const holidayInfo = useMemo(() => {
    if (!config) return { isHoliday: false, reason: "" };
    const isHoliday = isDeliveryHolidayDate(
      date,
      config.workingWeekdays,
      config.holidayDates,
    );
    if (!isHoliday) return { isHoliday: false, reason: "" };
    if (config.holidayDates.includes(date)) {
      return { isHoliday: true, reason: "Listed holiday date" };
    }
    return { isHoliday: true, reason: "Non-working weekday" };
  }, [config, date]);

  const loadHubs = useCallback(async () => {
    try {
      const result = await hubsService.list({ page: 1, limit: 200 });
      const items = result.data ?? [];
      setHubOptions(
        items.map((h) => ({ id: h.id, name: h.name, code: h.code })),
      );
    } catch {
      setHubOptions([]);
    }
  }, []);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setIsError(false);
    try {
      const [operating, scheduleData] = await Promise.all([
        getDeliveryOperatingConfig(),
        getAdminDeliverySchedule({
          date,
          bucket,
          hubId: hubId !== "all" ? hubId : undefined,
          search: search.trim() || undefined,
        }),
      ]);
      setConfig(operating);
      setSchedule(scheduleData);
    } catch (error) {
      setIsError(true);
      notify.error(
        getApiErrorMessage(error, "Unable to load delivery calendar."),
      );
    } finally {
      setIsLoading(false);
    }
  }, [bucket, date, hubId, search]);

  useEffect(() => {
    void loadHubs();
  }, [loadHubs]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const groups = schedule?.groups ?? [];
  const total = schedule?.total ?? 0;

  if (isError && !isLoading && !schedule) {
    return (
      <div className="flex flex-col items-center gap-4 py-10">
        <EmptyState
          title="Unable to load delivery calendar"
          description="Check your connection and try again."
        />
        <Button onClick={() => void loadData()}>
          <RefreshCw className="mr-2 size-4" />
          Retry
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <section className="rounded-xl border border-gray-100 bg-[#F8F9FB] p-4 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end">
          <div className="space-y-1.5">
            <Label className="text-[10px] font-semibold tracking-wider text-gray-400 uppercase">
              Date
            </Label>
            <Input
              type="date"
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                setBucket("all");
              }}
              className="h-10 w-full border-gray-200 bg-white lg:w-44"
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-[10px] font-semibold tracking-wider text-gray-400 uppercase">
              View
            </Label>
            <Select
              value={bucket}
              onValueChange={(v) => {
                const next = (v as DeliveryScheduleBucket) ?? "all";
                setBucket(next);
                if (next === "today") {
                  setDate(
                    todayDateKeyInTimezone(config?.timezone ?? "Asia/Kolkata"),
                  );
                }
              }}
            >
              <SelectTrigger className="h-10 w-full border-gray-200 bg-white lg:w-48">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {BUCKET_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label className="text-[10px] font-semibold tracking-wider text-gray-400 uppercase">
              Hub
            </Label>
            <Select
              value={hubId}
              onValueChange={(v) => setHubId(v ?? "all")}
            >
              <SelectTrigger className="h-10 w-full border-gray-200 bg-white lg:w-52">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All hubs</SelectItem>
                {hubOptions.map((hub) => (
                  <SelectItem key={hub.id} value={hub.id}>
                    {hub.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="min-w-0 flex-1 space-y-1.5">
            <Label className="text-[10px] font-semibold tracking-wider text-gray-400 uppercase">
              Search
            </Label>
            <div className="relative">
              <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-gray-400" />
              <Input
                type="search"
                value={searchDraft}
                onChange={(e) => setSearchDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") setSearch(searchDraft.trim());
                }}
                placeholder="Order #, customer, phone…"
                className="h-10 border-gray-200 bg-white pl-9"
              />
            </div>
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              className="h-10"
              onClick={() => setSearch(searchDraft.trim())}
            >
              Apply
            </Button>
            <Button
              variant="outline"
              className="h-10"
              onClick={() => void loadData()}
              disabled={isLoading}
            >
              <RefreshCw className="mr-2 size-4" />
              Refresh
            </Button>
          </div>
        </div>
      </section>

      {holidayInfo.isHoliday ? (
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
          <CalendarDays className="mt-0.5 size-4 shrink-0 text-amber-700" />
          <div>
            <p className="text-sm font-semibold text-amber-900">
              Delivery Holiday
            </p>
            <p className="text-sm text-amber-800">
              {format(new Date(`${date}T00:00:00`), "EEEE, d MMMM yyyy")} —{" "}
              {holidayInfo.reason}. Customer checkout will block this date.
            </p>
          </div>
        </div>
      ) : null}

      <section className="rounded-xl border border-gray-100 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-[#1A1A1A]">
              {schedule?.dateLabel ??
                format(new Date(`${date}T00:00:00`), "EEEE, d MMM yyyy")}
            </h2>
            <p className="text-sm text-gray-500">
              {config
                ? `Window ${formatMinutesLabel(config.openMinutes)} – ${formatMinutesLabel(config.closeMinutes)} · ${config.slotDurationMinutes}-min slots · ${config.timezone}`
                : "Loading operating window…"}
            </p>
          </div>
          <Badge variant="secondary" className="bg-gray-100 text-gray-600">
            {total} order{total === 1 ? "" : "s"}
          </Badge>
        </div>

        {isLoading ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-16 w-full" />
            ))}
          </div>
        ) : groups.length === 0 ? (
          <div className="p-8">
            <EmptyState
              title="No scheduled deliveries"
              description={
                holidayInfo.isHoliday
                  ? "This date is a delivery holiday. Orders should not be slotted here."
                  : "No orders match the selected date and filters."
              }
            />
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {groups.map((group) => (
              <div
                key={`${group.startMinutes ?? "asap"}-${group.endMinutes ?? "x"}-${group.label}`}
                className="px-5 py-4"
              >
                <div className="mb-3 flex items-center gap-2">
                  <Truck className="size-4 text-[#FEB623]" />
                  <h3 className="text-sm font-semibold text-[#1A1A1A]">
                    {group.label}
                  </h3>
                  <span className="text-xs text-gray-400">
                    {group.orders.length} order
                    {group.orders.length === 1 ? "" : "s"}
                  </span>
                </div>
                <ul className="space-y-3">
                  {group.orders.map((order) => {
                    const flags = instructionBadges(order);
                    const addressParts = [
                      order.address.siteName,
                      order.address.line1,
                      order.address.city,
                      order.address.pincode,
                    ].filter(Boolean);
                    return (
                      <li
                        key={order.id}
                        className="rounded-lg border border-gray-100 bg-[#F8F9FB] px-4 py-3"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-semibold text-[#1A1A1A]">
                                {order.orderNumber}
                              </span>
                              <Badge
                                variant="secondary"
                                className="bg-white text-gray-600"
                              >
                                {order.orderStatus.replaceAll("_", " ")}
                              </Badge>
                              {order.deliveryPreferenceType ? (
                                <Badge
                                  variant="secondary"
                                  className="bg-[#FFF4D1] text-[#B8860B]"
                                >
                                  {order.deliveryPreferenceType}
                                </Badge>
                              ) : null}
                            </div>
                            <p className="text-sm text-[#1A1A1A]">
                              {order.customer?.fullName || "Customer"}
                              {order.customer?.phone ? (
                                <span className="ml-2 inline-flex items-center gap-1 text-gray-500">
                                  <Phone className="size-3" />
                                  {order.customer.phone}
                                </span>
                              ) : null}
                            </p>
                            {addressParts.length > 0 ? (
                              <p className="flex items-start gap-1.5 text-xs text-gray-500">
                                <MapPin className="mt-0.5 size-3 shrink-0" />
                                {addressParts.join(", ")}
                              </p>
                            ) : null}
                            {flags.length > 0 ? (
                              <div className="flex flex-wrap gap-1.5 pt-1">
                                {flags.map((flag) => (
                                  <Badge
                                    key={flag}
                                    variant="secondary"
                                    className="bg-white text-[11px] text-gray-600"
                                  >
                                    {flag}
                                  </Badge>
                                ))}
                              </div>
                            ) : null}
                            {order.deliveryCustomerRemark ? (
                              <p className="text-xs text-gray-500">
                                Remark: {order.deliveryCustomerRemark}
                              </p>
                            ) : null}
                          </div>
                          <div className="text-right text-sm">
                            <p className="font-medium text-[#1A1A1A]">
                              {formatCurrency(order.grandTotal)}
                            </p>
                            <p className="mt-1 text-xs text-gray-500">
                              {order.hub?.name ?? "Unassigned hub"}
                            </p>
                            {order.assignedDriver?.name ? (
                              <p className="text-xs text-gray-400">
                                Driver: {order.assignedDriver.name}
                              </p>
                            ) : (
                              <p className="text-xs text-gray-400">
                                No driver assigned
                              </p>
                            )}
                            {order.deliveryVehicleType ? (
                              <p className="text-xs text-gray-400">
                                {order.deliveryVehicleType.replaceAll("_", " ")}
                              </p>
                            ) : null}
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
