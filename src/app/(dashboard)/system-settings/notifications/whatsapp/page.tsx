import type { Metadata } from "next";

import { PageHeader } from "@/components/shared/PageHeader";
import { getNavBreadcrumbsFromPath } from "@/constants/navigation.constants";
import { WhatsappRecipientsPage } from "@/features/whatsapp-notifications/components/WhatsappRecipientsPage";

export const metadata: Metadata = {
  title: "WhatsApp Notifications",
};

export default function WhatsappNotificationsRoute() {
  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="WhatsApp Notifications"
        subtitle="Bulk Procurement recipients for the approved AiSensy campaign."
        breadcrumbs={getNavBreadcrumbsFromPath(
          "/system-settings/notifications/whatsapp",
        )}
      />
      <WhatsappRecipientsPage />
    </div>
  );
}
