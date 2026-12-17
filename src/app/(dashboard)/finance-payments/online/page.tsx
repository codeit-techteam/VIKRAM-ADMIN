import type { Metadata } from "next";

import { OnlinePaymentsPage } from "@/features/finance/components/OnlinePaymentsPage";

export const metadata: Metadata = {
  title: "Online Payments | Bajriwala Admin",
};

export default function OnlinePaymentsRoute() {
  return <OnlinePaymentsPage />;
}
