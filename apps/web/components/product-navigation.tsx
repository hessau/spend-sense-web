import AccountBalanceRounded from "@mui/icons-material/AccountBalanceRounded";
import CalendarMonthRounded from "@mui/icons-material/CalendarMonthRounded";
import CategoryRounded from "@mui/icons-material/CategoryRounded";
import DashboardRounded from "@mui/icons-material/DashboardRounded";
import ReceiptLongRounded from "@mui/icons-material/ReceiptLongRounded";
import LogoutRounded from "@mui/icons-material/LogoutRounded";
import SettingsRounded from "@mui/icons-material/SettingsRounded";
import type { ShellNavigationItem } from "@spendsense/financial-components";

export const primaryNavigation: readonly ShellNavigationItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: <DashboardRounded />, exact: true },
  { href: "/budgets", label: "Budget", icon: <CalendarMonthRounded /> },
  { href: "/transactions", label: "Transactions", icon: <ReceiptLongRounded /> },
  { href: "/accounts", label: "Accounts", icon: <AccountBalanceRounded /> },
  { href: "/categories", label: "Categories", icon: <CategoryRounded /> }
];

export const secondaryNavigation: readonly ShellNavigationItem[] = [
  { href: "/settings", label: "Profile and settings", icon: <SettingsRounded /> },
  { href: "/auth/logout", label: "Log out", icon: <LogoutRounded /> }
];
