import type { Metadata } from "next";

import { RefundDetailPage } from "@/features/finance/components/RefundDetailPage";

export const metadata: Metadata = {
  title: "Refund Request | Bajriwala Admin",
};

export default async function RefundDetailRoute({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <RefundDetailPage id={id} />;
}
