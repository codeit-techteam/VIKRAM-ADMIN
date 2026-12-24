import { ROUTES } from "@/constants/routes";
import type {
  NavChildGroup,
  NavChildItem,
} from "@/constants/navigation.constants";

export const FINANCE_NAV_GROUPS: NavChildGroup[] = [
  {
    items: [
      {
        label: "Finance & Payments",
        href: ROUTES.FINANCE_PAYMENTS,
      },
      {
        label: "Online Payments",
        href: ROUTES.FINANCE_ONLINE_PAYMENTS,
      },
      {
        label: "Refunds",
        href: ROUTES.FINANCE_REFUNDS,
      },
      {
        label: "Refund Policy",
        href: ROUTES.FINANCE_REFUND_POLICY,
      },
    ],
  },
];

export const FINANCE_NAV_CHILDREN: NavChildItem[] = FINANCE_NAV_GROUPS.flatMap(
  (group) => group.items,
);
