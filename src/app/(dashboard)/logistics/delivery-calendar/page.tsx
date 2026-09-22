import type { Metadata } from "next";

import { PageHeader } from "@/components/shared/PageHeader";
import { getNavBreadcrumbsFromPath } from "@/constants/navigation.constants";
import { DeliveryCalendarPage } from "@/features/logistics/components/DeliveryCalendarPage";

export const metadata: Metadata = {
  title: "Delivery Calendar",
};

export default function DeliveryCalendarRoute() {
  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Delivery Calendar"
        subtitle="Day view of scheduled deliveries across hubs, with holiday markers from operating config."
        breadcrumbs={getNavBreadcrumbsFromPath("/logistics/delivery-calendar")}
      />
      <DeliveryCalendarPage />
    </div>
  );
}
