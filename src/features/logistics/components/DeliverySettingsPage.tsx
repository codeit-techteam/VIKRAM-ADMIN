"use client";

import { format } from "date-fns";
import { Plus, RefreshCw, Trash2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";

import { EmptyState } from "@/components/shared/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
  getDeliveryOperatingConfig,
  updateDeliveryOperatingConfig,
} from "@/features/logistics/services/delivery-operating.service";
import {
  DEFAULT_OPERATING_CONFIG,
  SLOT_DURATION_OPTIONS,
  TIMEZONE_OPTIONS,
  WEEKDAY_OPTIONS,
  type DeliveryOperatingConfig,
  type IsoWeekday,
} from "@/features/logistics/types/delivery-operating.types";
import {
  minutesToTimeInput,
  timeInputToMinutes,
} from "@/features/logistics/utils/delivery-operating.utils";
import { getApiErrorMessage } from "@/services/api";
import { notify } from "@/utils/notify";

interface FormState {
  timezone: string;
  openTime: string;
  closeTime: string;
  slotDurationMinutes: number;
  workingWeekdays: number[];
  holidayDates: string[];
}

function configToForm(config: DeliveryOperatingConfig): FormState {
  return {
    timezone: config.timezone || DEFAULT_OPERATING_CONFIG.timezone,
    openTime: minutesToTimeInput(
      config.openMinutes ?? DEFAULT_OPERATING_CONFIG.openMinutes,
    ),
    closeTime: minutesToTimeInput(
      config.closeMinutes ?? DEFAULT_OPERATING_CONFIG.closeMinutes,
    ),
    slotDurationMinutes:
      config.slotDurationMinutes ?? DEFAULT_OPERATING_CONFIG.slotDurationMinutes,
    workingWeekdays:
      config.workingWeekdays?.length > 0
        ? [...config.workingWeekdays].sort((a, b) => a - b)
        : [...DEFAULT_OPERATING_CONFIG.workingWeekdays],
    holidayDates: [...(config.holidayDates ?? [])].sort(),
  };
}

export function DeliverySettingsPage() {
  const [isLoading, setIsLoading] = useState(true);
  const [isError, setIsError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [config, setConfig] = useState<DeliveryOperatingConfig | null>(null);
  const [form, setForm] = useState<FormState>(() =>
    configToForm(DEFAULT_OPERATING_CONFIG),
  );
  const [holidayDraft, setHolidayDraft] = useState("");

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setIsError(false);
    try {
      const data = await getDeliveryOperatingConfig();
      setConfig(data);
      setForm(configToForm(data));
    } catch (error) {
      setIsError(true);
      notify.error(
        getApiErrorMessage(error, "Unable to load delivery settings."),
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const sundayIsHoliday = useMemo(
    () => !form.workingWeekdays.includes(7),
    [form.workingWeekdays],
  );

  const toggleWeekday = (day: IsoWeekday, checked: boolean) => {
    setForm((prev) => {
      const set = new Set(prev.workingWeekdays);
      if (checked) set.add(day);
      else set.delete(day);
      return {
        ...prev,
        workingWeekdays: Array.from(set).sort((a, b) => a - b),
      };
    });
  };

  const addHoliday = () => {
    const date = holidayDraft.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      notify.error("Enter a valid holiday date (YYYY-MM-DD).");
      return;
    }
    if (form.holidayDates.includes(date)) {
      notify.error("That date is already in the holiday list.");
      return;
    }
    setForm((prev) => ({
      ...prev,
      holidayDates: [...prev.holidayDates, date].sort(),
    }));
    setHolidayDraft("");
  };

  const removeHoliday = (date: string) => {
    setForm((prev) => ({
      ...prev,
      holidayDates: prev.holidayDates.filter((d) => d !== date),
    }));
  };

  const handleSave = async () => {
    const openMinutes = timeInputToMinutes(form.openTime);
    const closeMinutes = timeInputToMinutes(form.closeTime);
    if (closeMinutes <= openMinutes) {
      notify.error("End time must be after start time.");
      return;
    }
    if (form.workingWeekdays.length === 0) {
      notify.error("Select at least one working day.");
      return;
    }

    setSaving(true);
    try {
      const updated = await updateDeliveryOperatingConfig({
        timezone: form.timezone,
        openMinutes,
        closeMinutes,
        slotDurationMinutes: form.slotDurationMinutes,
        workingWeekdays: form.workingWeekdays,
        holidayDates: form.holidayDates,
      });
      setConfig(updated);
      setForm(configToForm(updated));
      notify.success("Delivery settings saved");
    } catch (error) {
      notify.error(
        getApiErrorMessage(error, "Unable to save delivery settings."),
      );
    } finally {
      setSaving(false);
    }
  };

  if (isError && !isLoading) {
    return (
      <div className="flex flex-col items-center gap-4 py-10">
        <EmptyState
          title="Unable to load delivery settings"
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
      <section className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#1A1A1A]">
              Operating Hours
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              Controls checkout slot availability across the Customer App.
              Defaults: 11:00 AM – 4:30 PM IST, 30-minute slots, Mon–Sat.
            </p>
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={() => void loadData()}
              disabled={isLoading || saving}
            >
              <RefreshCw className="mr-2 size-4" />
              Refresh
            </Button>
            <Button
              onClick={() => void handleSave()}
              disabled={isLoading || saving}
            >
              {saving ? "Saving…" : "Save Settings"}
            </Button>
          </div>
        </div>

        {isLoading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-16 w-full" />
            ))}
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-2">
              <Label>Timezone</Label>
              <Select
                value={form.timezone}
                onValueChange={(v) =>
                  setForm((s) => ({ ...s, timezone: v ?? s.timezone }))
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TIMEZONE_OPTIONS.map((tz) => (
                    <SelectItem key={tz} value={tz}>
                      {tz}
                    </SelectItem>
                  ))}
                  {!TIMEZONE_OPTIONS.includes(
                    form.timezone as (typeof TIMEZONE_OPTIONS)[number],
                  ) ? (
                    <SelectItem value={form.timezone}>
                      {form.timezone}
                    </SelectItem>
                  ) : null}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Start time</Label>
              <Input
                type="time"
                value={form.openTime}
                onChange={(e) =>
                  setForm((s) => ({ ...s, openTime: e.target.value }))
                }
              />
            </div>
            <div className="space-y-2">
              <Label>End time</Label>
              <Input
                type="time"
                value={form.closeTime}
                onChange={(e) =>
                  setForm((s) => ({ ...s, closeTime: e.target.value }))
                }
              />
            </div>
            <div className="space-y-2">
              <Label>Slot duration</Label>
              <Select
                value={String(form.slotDurationMinutes)}
                onValueChange={(v) =>
                  setForm((s) => ({
                    ...s,
                    slotDurationMinutes: Number(v),
                  }))
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SLOT_DURATION_OPTIONS.map((mins) => (
                    <SelectItem key={mins} value={String(mins)}>
                      {mins} minutes
                    </SelectItem>
                  ))}
                  {!SLOT_DURATION_OPTIONS.includes(
                    form.slotDurationMinutes as (typeof SLOT_DURATION_OPTIONS)[number],
                  ) ? (
                    <SelectItem value={String(form.slotDurationMinutes)}>
                      {form.slotDurationMinutes} minutes
                    </SelectItem>
                  ) : null}
                </SelectContent>
              </Select>
            </div>
          </div>
        )}
      </section>

      <section className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
        <div className="mb-4">
          <h2 className="text-base font-semibold text-[#1A1A1A]">
            Working Days
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            Unchecked days are treated as delivery holidays. Sunday is a holiday
            by default.
          </p>
        </div>
        {isLoading ? (
          <Skeleton className="h-12 w-full" />
        ) : (
          <>
            <div className="flex flex-wrap gap-3">
              {WEEKDAY_OPTIONS.map((day) => {
                const checked = form.workingWeekdays.includes(day.value);
                return (
                  <label
                    key={day.value}
                    className="flex cursor-pointer items-center gap-2 rounded-lg border border-gray-100 bg-[#F8F9FB] px-3 py-2 text-sm text-[#1A1A1A]"
                  >
                    <Checkbox
                      checked={checked}
                      onCheckedChange={(v) =>
                        toggleWeekday(day.value, v === true)
                      }
                    />
                    {day.label}
                    {day.value === 7 && !checked ? (
                      <Badge
                        variant="secondary"
                        className="bg-amber-50 text-amber-700"
                      >
                        Holiday
                      </Badge>
                    ) : null}
                  </label>
                );
              })}
            </div>
            {sundayIsHoliday ? (
              <p className="mt-3 text-xs text-gray-400">
                Sunday is marked as a Delivery Holiday (not in working weekdays).
              </p>
            ) : null}
          </>
        )}
      </section>

      <section className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
        <div className="mb-4">
          <h2 className="text-base font-semibold text-[#1A1A1A]">
            Extra Holiday Dates
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            One-off closures (public holidays, company offs) in addition to
            non-working weekdays.
          </p>
        </div>
        {isLoading ? (
          <Skeleton className="h-20 w-full" />
        ) : (
          <>
            <div className="flex flex-wrap items-end gap-3">
              <div className="space-y-2">
                <Label>Add date</Label>
                <Input
                  type="date"
                  value={holidayDraft}
                  onChange={(e) => setHolidayDraft(e.target.value)}
                />
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={addHoliday}
                disabled={!holidayDraft}
              >
                <Plus className="mr-2 size-4" />
                Add Holiday
              </Button>
            </div>
            {form.holidayDates.length === 0 ? (
              <p className="mt-4 text-sm text-gray-400">
                No extra holiday dates configured.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-gray-100 rounded-lg border border-gray-100">
                {form.holidayDates.map((date) => (
                  <li
                    key={date}
                    className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm"
                  >
                    <span className="font-medium text-[#1A1A1A]">
                      {format(new Date(`${date}T00:00:00`), "EEE, d MMM yyyy")}
                      <span className="ml-2 text-xs font-normal text-gray-400">
                        {date}
                      </span>
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => removeHoliday(date)}
                      aria-label={`Remove holiday ${date}`}
                    >
                      <Trash2 className="size-3.5 text-gray-400" />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
        {config?.updatedAt ? (
          <p className="mt-4 text-xs text-gray-400">
            Last updated{" "}
            {format(new Date(config.updatedAt), "d MMM yyyy, h:mm a")}
            {config.updatedByName ? ` · ${config.updatedByName}` : ""}
          </p>
        ) : null}
      </section>
    </div>
  );
}
