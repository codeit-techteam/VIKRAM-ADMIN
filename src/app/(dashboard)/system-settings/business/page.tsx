import type { Metadata } from "next";

import { BusinessSettingsPage } from "@/features/settings/components/BusinessSettingsPage";

export const metadata: Metadata = {
  title: "GST & Invoice Profile | Bajriwala Admin",
};

export default function BusinessSettingsRoute() {
  return <BusinessSettingsPage />;
}
