import type { Metadata } from "next";
import Link from "next/link";

import { PageHeader } from "@/components/shared/PageHeader";
import { getNavBreadcrumbsFromPath } from "@/constants/navigation.constants";
import { ROUTES } from "@/constants/routes";

export const metadata: Metadata = {
  title: "Settings",
};

export default function SystemSettingsPage() {
  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Settings"
        subtitle="Platform notification and integration settings."
        breadcrumbs={getNavBreadcrumbsFromPath("/system-settings")}
      />
      <div className="grid gap-4 md:grid-cols-2">
        <Link
          href={ROUTES.WHATSAPP_NOTIFICATIONS}
          className="rounded-xl border border-gray-200 bg-white p-5 transition hover:border-gray-300"
        >
          <p className="text-xs font-medium tracking-wide text-[#64748B] uppercase">
            Notifications
          </p>
          <h2 className="mt-2 text-base font-semibold text-[#1A1A1A]">
            WhatsApp Notifications
          </h2>
          <p className="mt-1 text-sm text-[#64748B]">
            Manage Bulk Procurement recipients for the Bajriwala enquiry alert.
          </p>
        </Link>
        <Link
          href={ROUTES.BUSINESS_SETTINGS}
          className="rounded-xl border border-gray-200 bg-white p-5 transition hover:border-gray-300"
        >
          <p className="text-xs font-medium tracking-wide text-[#64748B] uppercase">
            Finance
          </p>
          <h2 className="mt-2 text-base font-semibold text-[#1A1A1A]">
            GST & Invoice Profile
          </h2>
          <p className="mt-1 text-sm text-[#64748B]">
            Configure legal name, GSTIN, registered address, and invoice terms.
          </p>
        </Link>
      </div>
    </div>
  );
}
