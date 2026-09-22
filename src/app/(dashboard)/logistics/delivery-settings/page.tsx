import type { Metadata } from "next";

import { PageHeader } from "@/components/shared/PageHeader";
import { getNavBreadcrumbsFromPath } from "@/constants/navigation.constants";
import { DeliverySettingsPage } from "@/features/logistics/components/DeliverySettingsPage";

export const metadata: Metadata = {
  title: "Delivery Settings",
};

export default function DeliverySettingsRoute() {
  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Delivery Settings"
        subtitle="Configure delivery operating hours, working days, slot duration, and holiday dates."
        breadcrumbs={getNavBreadcrumbsFromPath("/logistics/delivery-settings")}
      />
      <DeliverySettingsPage />
    </div>
  );
}
