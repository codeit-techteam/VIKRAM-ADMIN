import type { Metadata } from "next";

import { RefundPolicyPage } from "@/features/finance/components/RefundPolicyPage";

export const metadata: Metadata = {
  title: "Refund Policy | Bajriwala Admin",
};

export default function RefundPolicyRoute() {
  return <RefundPolicyPage />;
}
