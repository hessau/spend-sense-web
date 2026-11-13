"use client";

import { AppShell } from "@spendsense/financial-components";
import { usePathname } from "next/navigation";
import type { AppShellProps } from "@spendsense/financial-components";

export function WebAppShell(props: AppShellProps) {
  const pathname = usePathname();
  return <AppShell {...props} pathname={pathname} />;
}
