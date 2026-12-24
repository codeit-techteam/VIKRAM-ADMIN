import type { Metadata } from "next";

import { RefundsPage } from "@/features/finance/components/RefundsPage";

export const metadata: Metadata = {
  title: "Refunds | Bajriwala Admin",
};

export default function RefundsRoute() {
  return <RefundsPage />;
}
