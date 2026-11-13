import "@fontsource-variable/plus-jakarta-sans";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import "@fontsource/ibm-plex-mono/600.css";
import "@fontsource/ibm-plex-mono/700.css";

import { AppRouterCacheProvider } from "@mui/material-nextjs/v16-appRouter";
import {
  SpendSenseInitColorSchemeScript,
  SpendSenseProvider
} from "@spendsense/financial-components";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { getWebConfig } from "../lib/env";

export const metadata: Metadata = {
  title: "SpendSense",
  description: "A clearer view of your financial life"
};

export default function RootLayout({ children }: { children: ReactNode }) {
  const config = getWebConfig();

  return (
    <html lang="es-MX" suppressHydrationWarning>
      <body>
        <SpendSenseInitColorSchemeScript defaultMode="system" />
        <AppRouterCacheProvider options={{ enableCssLayer: true }}>
          <SpendSenseProvider locale={config.locale} currency={config.currency} defaultMode="system">
            {children}
          </SpendSenseProvider>
        </AppRouterCacheProvider>
      </body>
    </html>
  );
}
