"use client";

import { format } from "date-fns";
import { MessageCircle, Plus, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import axios from "axios";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  archiveWhatsappRecipient,
  createWhatsappRecipient,
  getWhatsappConfiguration,
  listWhatsappRecipients,
  sendWhatsappTest,
  updateWhatsappRecipient,
  updateWhatsappRecipientStatus,
  type WhatsappConfiguration,
  type WhatsappRecipient,
  type WhatsappRecipientInput,
  type WhatsappTestResult,
} from "@/features/whatsapp-notifications/services/whatsapp-notifications.service";
import { getApiErrorMessage } from "@/services/api";
import { notify } from "@/utils/notify";

const DEPARTMENTS = [
  { value: "PROCUREMENT", label: "Procurement" },
  { value: "ADMIN", label: "Admin" },
  { value: "OPERATIONS", label: "Operations" },
  { value: "MANAGEMENT", label: "Management" },
  { value: "OTHER", label: "Other" },
];

interface RecipientForm {
  name: string;
  countryCode: string;
  phoneNumber: string;
  department: string;
  notificationType: string;
  isActive: boolean;
  description: string;
}

const EMPTY_FORM: RecipientForm = {
  name: "",
  countryCode: "+91",
  phoneNumber: "",
  department: "PROCUREMENT",
  notificationType: "BULK_PROCUREMENT",
  isActive: true,
  description: "",
};

function stamp(value?: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return format(date, "dd MMM yyyy, hh:mm a");
}

function apiCode(error: unknown): string | undefined {
  if (!axios.isAxiosError(error)) return undefined;
  const data = error.response?.data as { code?: string } | undefined;
  return data?.code;
}

function validateForm(form: RecipientForm): string | null {
  if (form.name.trim().length < 2) return "Recipient name is required";
  if (!/^\+\d{1,3}$/.test(form.countryCode.trim())) {
    return "Enter a country code like +91";
  }
  const digits = form.phoneNumber.replace(/\D/g, "");
  if (form.countryCode.trim() === "+91") {
    const national =
      digits.startsWith("91") && digits.length > 10
        ? digits.slice(2)
        : digits.replace(/^0+/, "");
    if (!/^[6-9]\d{9}$/.test(national)) {
      return "Enter a valid 10-digit Indian mobile number";
    }
  } else if (digits.length < 6) {
    return "Enter a valid WhatsApp mobile number";
  }
  return null;
}

function statusTone(status: WhatsappConfiguration["integrationStatus"]) {
  if (status === "CONNECTED")
    return "bg-emerald-50 text-emerald-800 border-emerald-200";
  if (status === "ERROR") return "bg-red-50 text-red-800 border-red-200";
  return "bg-amber-50 text-amber-900 border-amber-200";
}

function statusLabel(status: WhatsappConfiguration["integrationStatus"]) {
  if (status === "CONNECTED") return "Connected";
  if (status === "ERROR") return "Error";
  return "Not Configured";
}

export function WhatsappRecipientsPage() {
  const [configuration, setConfiguration] =
    useState<WhatsappConfiguration | null>(null);
  const [recipients, setRecipients] = useState<WhatsappRecipient[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<WhatsappRecipient | null>(null);
  const [form, setForm] = useState<RecipientForm>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [needsStopConfirm, setNeedsStopConfirm] = useState(false);
  const [testRecipient, setTestRecipient] = useState<WhatsappRecipient | null>(
    null,
  );
  const [testResult, setTestResult] = useState<WhatsappTestResult | null>(null);
  const [testing, setTesting] = useState(false);
  const [stopConfirm, setStopConfirm] = useState<
    | { type: "status"; recipient: WhatsappRecipient }
    | { type: "archive"; recipient: WhatsappRecipient }
    | null
  >(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [config, rows] = await Promise.all([
        getWhatsappConfiguration(),
        listWhatsappRecipients(),
      ]);
      setConfiguration(config);
      setRecipients(rows);
    } catch (loadError) {
      setError(
        getApiErrorMessage(loadError, "Unable to load WhatsApp settings"),
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setNeedsStopConfirm(false);
    setFormOpen(true);
  };

  const openEdit = (recipient: WhatsappRecipient) => {
    setEditing(recipient);
    setForm({
      name: recipient.name,
      countryCode: recipient.countryCode,
      phoneNumber: recipient.phoneNumber
        .replace(recipient.countryCode, "")
        .trim(),
      department: recipient.department,
      notificationType: recipient.notificationType,
      isActive: recipient.isActive,
      description: recipient.description ?? "",
    });
    setFormError(null);
    setNeedsStopConfirm(false);
    setFormOpen(true);
  };

  const save = async (confirmStopNotifications = false) => {
    const message = validateForm(form);
    if (message) {
      setFormError(message);
      return;
    }
    const payload: WhatsappRecipientInput = {
      name: form.name.trim(),
      countryCode: form.countryCode.trim(),
      phoneNumber: form.phoneNumber.trim(),
      department: form.department,
      notificationType: form.notificationType,
      isActive: form.isActive,
      description: form.description.trim() || undefined,
      confirmStopNotifications,
    };
    setSaving(true);
    setFormError(null);
    try {
      if (editing) {
        await updateWhatsappRecipient(editing.id, payload);
        notify.success("Recipient updated");
      } else {
        await createWhatsappRecipient(payload);
        notify.success("Recipient added");
      }
      setFormOpen(false);
      await load();
    } catch (saveError) {
      if (
        apiCode(saveError) === "ONLY_ACTIVE_RECIPIENT" &&
        !confirmStopNotifications
      ) {
        setNeedsStopConfirm(true);
        setFormError(
          "This is the only active recipient. Confirm to save and stop WhatsApp notifications.",
        );
        return;
      }
      setFormError(getApiErrorMessage(saveError, "Unable to save recipient"));
    } finally {
      setSaving(false);
    }
  };

  const changeStatus = async (
    recipient: WhatsappRecipient,
    confirm = false,
  ) => {
    try {
      await updateWhatsappRecipientStatus(
        recipient.id,
        !recipient.isActive,
        confirm,
      );
      notify.success(
        recipient.isActive ? "Recipient deactivated" : "Recipient activated",
      );
      setStopConfirm(null);
      await load();
    } catch (statusError) {
      if (apiCode(statusError) === "ONLY_ACTIVE_RECIPIENT") {
        setStopConfirm({ type: "status", recipient });
        return;
      }
      notify.error("Status update failed", getApiErrorMessage(statusError));
    }
  };

  const archive = async (recipient: WhatsappRecipient, confirm = false) => {
    try {
      await archiveWhatsappRecipient(recipient.id, confirm);
      notify.success("Recipient archived");
      setStopConfirm(null);
      await load();
    } catch (archiveError) {
      if (apiCode(archiveError) === "ONLY_ACTIVE_RECIPIENT") {
        setStopConfirm({ type: "archive", recipient });
        return;
      }
      notify.error("Archive failed", getApiErrorMessage(archiveError));
    }
  };

  const sendTest = async () => {
    if (!testRecipient) return;
    setTesting(true);
    setTestResult(null);
    try {
      const result = await sendWhatsappTest(testRecipient.id);
      setTestResult(result);
      if (result.accepted) {
        notify.success("AiSensy accepted the test message");
      } else {
        notify.error("AiSensy did not accept the test message");
      }
    } catch (testError) {
      notify.error("Test failed", getApiErrorMessage(testError));
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      {loading ? (
        <div className="grid gap-3 md:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div
              key={index}
              className="h-24 animate-pulse rounded-xl bg-white"
            />
          ))}
        </div>
      ) : null}

      {error ? (
        <div className="rounded-xl border border-red-200 bg-white p-5">
          <p className="font-medium text-red-800">
            Unable to load WhatsApp settings
          </p>
          <p className="mt-1 text-sm text-red-700">{error}</p>
          <Button
            className="mt-4"
            variant="outline"
            onClick={() => void load()}
          >
            <RefreshCw className="size-4" />
            Retry
          </Button>
        </div>
      ) : null}

      {configuration && !loading ? (
        <>
          {configuration.warning ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
              {configuration.warning}
            </div>
          ) : null}
          <section className="rounded-xl border border-gray-200 bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium tracking-wide text-[#64748B] uppercase">
                  WhatsApp integration
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full border px-2.5 py-1 text-xs font-medium ${statusTone(configuration.integrationStatus)}`}
                  >
                    {statusLabel(configuration.integrationStatus)}
                  </span>
                  <span className="text-sm text-[#64748B]">
                    {configuration.integrationDetail}
                  </span>
                </div>
              </div>
              <MessageCircle className="size-5 text-[#64748B]" />
            </div>
            <dl className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <Metric
                label="AiSensy campaign"
                value={configuration.campaignName}
              />
              <Metric label="Template" value={configuration.templateName} />
              <Metric
                label="Sender"
                value={
                  configuration.senderConfigured
                    ? `Configured ${configuration.senderMasked ?? ""}`
                    : "Not configured"
                }
              />
              <Metric
                label="Last successful API submission"
                value={stamp(configuration.lastSuccessfulSubmissionAt)}
              />
              <Metric
                label="Total recipients"
                value={String(configuration.totalRecipients)}
              />
              <Metric
                label="Active recipients"
                value={String(configuration.activeRecipients)}
              />
              <Metric
                label="Inactive recipients"
                value={String(configuration.inactiveRecipients)}
              />
              <Metric
                label="Failed notifications"
                value={String(configuration.failedNotifications)}
              />
            </dl>
          </section>
        </>
      ) : null}

      <section className="rounded-xl border border-gray-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-[#1A1A1A]">
              Bulk Procurement Recipients
            </h2>
            <p className="text-sm text-[#64748B]">
              Active recipients receive the same enquiry alert. Numbers are
              stored in the database.
            </p>
          </div>
          <Button onClick={openCreate}>
            <Plus className="size-4" />
            Add Recipient
          </Button>
        </div>

        {!loading && !error && recipients.length === 0 ? (
          <p className="px-5 py-10 text-sm text-[#64748B]">
            No recipients yet. Add one before bulk procurement alerts can be
            sent.
          </p>
        ) : null}

        {recipients.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] text-left text-sm">
              <thead className="bg-[#F8FAFC] text-xs tracking-wide text-[#64748B] uppercase">
                <tr>
                  {[
                    "Recipient Name",
                    "WhatsApp Number",
                    "Department / Role",
                    "Notification Type",
                    "Status",
                    "Created At",
                    "Last Notification",
                    "Actions",
                  ].map((heading) => (
                    <th key={heading} className="px-4 py-3 font-medium">
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {recipients.map((recipient) => (
                  <tr key={recipient.id} className="border-t border-gray-100">
                    <td className="px-4 py-3 font-medium text-[#1A1A1A]">
                      {recipient.name}
                    </td>
                    <td className="px-4 py-3 text-[#1A1A1A]">
                      {recipient.phoneNumber}
                    </td>
                    <td className="px-4 py-3">{recipient.departmentLabel}</td>
                    <td className="px-4 py-3">
                      {recipient.notificationTypeLabel}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                          recipient.isActive
                            ? "bg-emerald-50 text-emerald-800"
                            : "bg-gray-100 text-gray-600"
                        }`}
                      >
                        {recipient.isActive ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-[#64748B]">
                      {stamp(recipient.createdAt)}
                    </td>
                    <td className="px-4 py-3 text-[#64748B]">
                      {stamp(recipient.lastNotificationAt)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => openEdit(recipient)}
                        >
                          Edit
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => void changeStatus(recipient)}
                        >
                          {recipient.isActive ? "Deactivate" : "Activate"}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setTestRecipient(recipient);
                            setTestResult(null);
                          }}
                        >
                          Test
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="text-red-700"
                          onClick={() => void archive(recipient)}
                        >
                          Archive
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </section>

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="bg-white sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editing ? "Edit recipient" : "Add recipient"}
            </DialogTitle>
            <DialogDescription>
              This number receives Bulk Procurement enquiry alerts. It is not
              the WhatsApp sender.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3">
            <Field label="Recipient name" required>
              <Input
                value={form.name}
                onChange={(event) =>
                  setForm({ ...form, name: event.target.value })
                }
              />
            </Field>
            <div className="grid grid-cols-[120px_1fr] gap-3">
              <Field label="Country code" required>
                <Input
                  value={form.countryCode}
                  onChange={(event) =>
                    setForm({ ...form, countryCode: event.target.value })
                  }
                />
              </Field>
              <Field label="WhatsApp mobile number" required>
                <Input
                  value={form.phoneNumber}
                  inputMode="tel"
                  onChange={(event) =>
                    setForm({ ...form, phoneNumber: event.target.value })
                  }
                />
              </Field>
            </div>
            <Field label="Department / role" required>
              <select
                className="h-9 w-full rounded-lg border border-gray-200 bg-white px-2.5 text-sm"
                value={form.department}
                onChange={(event) =>
                  setForm({ ...form, department: event.target.value })
                }
              >
                {DEPARTMENTS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Notification type" required>
              <select
                className="h-9 w-full rounded-lg border border-gray-200 bg-white px-2.5 text-sm"
                value={form.notificationType}
                onChange={(event) =>
                  setForm({ ...form, notificationType: event.target.value })
                }
              >
                <option value="BULK_PROCUREMENT">Bulk Procurement</option>
              </select>
            </Field>
            <div className="flex items-center justify-between rounded-lg border border-gray-200 px-3 py-2">
              <div>
                <p className="text-sm font-medium">Active</p>
                <p className="text-xs text-[#64748B]">
                  Inactive recipients are kept and do not receive new alerts.
                </p>
              </div>
              <Switch
                checked={form.isActive}
                onCheckedChange={(checked) =>
                  setForm({ ...form, isActive: Boolean(checked) })
                }
              />
            </div>
            <Field label="Description">
              <Textarea
                value={form.description}
                onChange={(event) =>
                  setForm({ ...form, description: event.target.value })
                }
              />
            </Field>
            {formError ? (
              <p className="text-sm text-red-700">{formError}</p>
            ) : null}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={saving}
              onClick={() => void save(needsStopConfirm)}
            >
              {saving
                ? "Saving…"
                : needsStopConfirm
                  ? "Confirm and stop notifications"
                  : "Save recipient"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(testRecipient)}
        onOpenChange={(open) => {
          if (!open) {
            setTestRecipient(null);
            setTestResult(null);
          }
        }}
      >
        <DialogContent className="bg-white sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Send test message</DialogTitle>
            <DialogDescription>
              Sends the approved Bajriwala Bulk Enquiry Alert template with
              identifiable test data to {testRecipient?.name} (
              {testRecipient?.phoneNumber}). This can incur a provider charge.
            </DialogDescription>
          </DialogHeader>
          {testResult ? (
            <div className="space-y-2 rounded-lg bg-[#F8FAFC] p-3 text-sm">
              <p>
                API result:{" "}
                <span className="font-medium">
                  {testResult.accepted ? "Accepted" : "Rejected"}
                </span>
              </p>
              <p>
                Submission ID: {testResult.providerMessageId || "Not returned"}
              </p>
              <p>Status: {testResult.status}</p>
              {testResult.failureReason ? (
                <p className="text-red-700">{testResult.failureReason}</p>
              ) : null}
              <p className="text-[#64748B]">{testResult.note}</p>
              {testResult.providerResponse ? (
                <pre className="max-h-40 overflow-auto rounded-md bg-white p-2 text-xs">
                  {JSON.stringify(testResult.providerResponse, null, 2)}
                </pre>
              ) : null}
            </div>
          ) : (
            <p className="text-sm text-[#64748B]">
              API acceptance is not confirmed WhatsApp delivery.
            </p>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setTestRecipient(null)}>
              Close
            </Button>
            <Button
              disabled={testing || !testRecipient?.isActive}
              onClick={() => void sendTest()}
            >
              {testing ? "Sending…" : "Send Test Message"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(stopConfirm)}
        onOpenChange={(open) => !open && setStopConfirm(null)}
      >
        <DialogContent className="bg-white sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Notifications will stop</DialogTitle>
            <DialogDescription>
              This is the only active Bulk Procurement recipient. New enquiries
              will still be saved, but no WhatsApp alert will be sent until
              another recipient is active.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setStopConfirm(null)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (!stopConfirm) return;
                if (stopConfirm.type === "archive") {
                  void archive(stopConfirm.recipient, true);
                } else {
                  void changeStatus(stopConfirm.recipient, true);
                }
              }}
            >
              Continue
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-[#64748B]">{label}</dt>
      <dd className="mt-1 text-sm font-medium break-words text-[#1A1A1A]">
        {value}
      </dd>
    </div>
  );
}

function Field({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="grid gap-1.5 text-sm">
      <Label>
        {label}
        {required ? <span className="text-red-600"> *</span> : null}
      </Label>
      {children}
    </div>
  );
}
