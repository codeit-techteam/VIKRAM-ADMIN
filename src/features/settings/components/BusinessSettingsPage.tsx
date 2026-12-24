"use client";

import { useEffect, useState } from "react";

import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { getNavBreadcrumbsFromPath } from "@/constants/navigation.constants";
import { ROUTES } from "@/constants/routes";
import { API_ENDPOINTS } from "@/constants/api-endpoints";
import api from "@/services/api";
import type { ApiResponse } from "@/types/api";
import { notify } from "@/utils/notify";

interface Profile {
  legalName: string;
  tradeName: string | null;
  gstin: string;
  pan: string | null;
  addressLine1: string;
  addressLine2: string;
  city: string;
  state: string;
  stateCode: string | null;
  pincode: string;
  phone: string;
  email: string;
  website: string;
  invoiceTerms: string;
  gstIssues?: Array<{ field: string; message: string }>;
  gstCompliant?: boolean;
}

export function BusinessSettingsPage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void api
      .get<ApiResponse<Profile>>(API_ENDPOINTS.ADMIN_BUSINESS.BASE)
      .then(({ data }) => setProfile(data.data))
      .catch((error) =>
        notify.error(
          error instanceof Error
            ? error.message
            : "Unable to load business profile",
        ),
      );
  }, []);

  const save = async () => {
    if (!profile) return;
    setSaving(true);
    try {
      const { data } = await api.patch<ApiResponse<Profile>>(
        API_ENDPOINTS.ADMIN_BUSINESS.BASE,
        profile,
      );
      setProfile(data.data);
      notify.success("Business profile saved");
    } catch (error) {
      notify.error(
        error instanceof Error ? error.message : "Unable to save profile",
      );
    } finally {
      setSaving(false);
    }
  };

  if (!profile)
    return (
      <p className="text-muted-foreground text-sm">Loading business profile…</p>
    );

  const field = (key: keyof Profile, label: string) => (
    <label className="block text-sm">
      {label}
      <Input
        className="mt-1"
        value={String(profile[key] ?? "")}
        onChange={(event) =>
          setProfile({ ...profile, [key]: event.target.value })
        }
      />
    </label>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="GST & invoice profile"
        description="Seller identity used on tax invoices. Missing GSTIN or address prevents a GST-compliant invoice from being issued."
        breadcrumbs={getNavBreadcrumbsFromPath(ROUTES.BUSINESS_SETTINGS)}
      />
      {profile.gstIssues?.length ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          {profile.gstIssues.map((issue) => (
            <p key={issue.field}>{issue.message}</p>
          ))}
        </div>
      ) : (
        <p className="text-sm text-emerald-700">
          Seller GST configuration is complete.
        </p>
      )}
      <div className="grid gap-4 rounded-xl border bg-white p-4 md:grid-cols-2">
        {field("legalName", "Legal business name")}
        {field("tradeName", "Trade name")}
        {field("gstin", "GSTIN")}
        {field("pan", "PAN")}
        {field("addressLine1", "Registered address line 1")}
        {field("addressLine2", "Address line 2")}
        {field("city", "City")}
        {field("state", "State")}
        {field("stateCode", "State code")}
        {field("pincode", "PIN code")}
        {field("phone", "Phone")}
        {field("email", "Email")}
        {field("website", "Website")}
        <label className="block text-sm md:col-span-2">
          Invoice terms
          <Textarea
            className="mt-1"
            rows={6}
            value={profile.invoiceTerms}
            onChange={(event) =>
              setProfile({ ...profile, invoiceTerms: event.target.value })
            }
          />
        </label>
        <Button disabled={saving} onClick={() => void save()}>
          {saving ? "Saving…" : "Save business profile"}
        </Button>
      </div>
    </div>
  );
}
