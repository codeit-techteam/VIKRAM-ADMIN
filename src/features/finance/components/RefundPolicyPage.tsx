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

interface Policy {
  requestWindowDays: number;
  allowBeforeDelivery: boolean;
  allowAfterDelivery: boolean;
  requireEvidenceForDamage: boolean;
  allowPartialRefunds: boolean;
  allowReplacement: boolean;
  inspectionRequired: boolean;
  policyText: string;
}

export function RefundPolicyPage() {
  const [policy, setPolicy] = useState<Policy | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void api
      .get<ApiResponse<Policy>>(API_ENDPOINTS.ADMIN_REFUNDS.POLICY)
      .then(({ data }) => setPolicy(data.data))
      .catch((error) =>
        notify.error(
          error instanceof Error ? error.message : "Unable to load policy",
        ),
      );
  }, []);

  const save = async () => {
    if (!policy) return;
    setSaving(true);
    try {
      const { data } = await api.patch<ApiResponse<Policy>>(
        API_ENDPOINTS.ADMIN_REFUNDS.POLICY,
        policy,
      );
      setPolicy({ ...policy, ...data.data });
      notify.success("Refund policy saved");
    } catch (error) {
      notify.error(
        error instanceof Error ? error.message : "Unable to save policy",
      );
    } finally {
      setSaving(false);
    }
  };

  if (!policy)
    return <p className="text-muted-foreground text-sm">Loading policy…</p>;

  const toggle = (key: keyof Policy) =>
    setPolicy({ ...policy, [key]: !policy[key] });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Refund & return policy"
        description="Configurable eligibility for damaged, missing, incorrect, and cancelled orders. Legitimate claims are not blocked by a blanket no-return rule."
        breadcrumbs={getNavBreadcrumbsFromPath(ROUTES.FINANCE_REFUND_POLICY)}
      />
      <div className="space-y-4 rounded-xl border bg-white p-4">
        <label className="block text-sm">
          Request window (days)
          <Input
            type="number"
            className="mt-1 w-40"
            value={policy.requestWindowDays}
            onChange={(event) =>
              setPolicy({
                ...policy,
                requestWindowDays: Number(event.target.value),
              })
            }
          />
        </label>
        {(
          [
            ["allowBeforeDelivery", "Allow requests before delivery"],
            ["allowAfterDelivery", "Allow requests after delivery"],
            [
              "requireEvidenceForDamage",
              "Require evidence for damage/quality claims",
            ],
            ["allowPartialRefunds", "Allow partial quantity refunds"],
            ["allowReplacement", "Allow replacement"],
            ["inspectionRequired", "Require inspection after delivery"],
          ] as const
        ).map(([key, label]) => (
          <label key={key} className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={Boolean(policy[key])}
              onChange={() => toggle(key)}
            />
            {label}
          </label>
        ))}
        <Textarea
          value={policy.policyText}
          onChange={(event) =>
            setPolicy({ ...policy, policyText: event.target.value })
          }
          rows={8}
        />
        <Button disabled={saving} onClick={() => void save()}>
          {saving ? "Saving…" : "Save policy"}
        </Button>
      </div>
    </div>
  );
}
