import "@fontsource-variable/plus-jakarta-sans";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import "@fontsource/ibm-plex-mono/600.css";
import "@fontsource/ibm-plex-mono/700.css";

import Box from "@mui/material/Box";
import { useColorScheme } from "@mui/material/styles";
import { SpendSenseProvider } from "@spendsense/financial-components";
import type { Preview } from "@storybook/react-vite";
import { useEffect } from "react";
import type { ReactNode } from "react";

type StoryTheme = "light" | "dark" | "system";

function SyncThemeMode({ mode, children }: { mode: StoryTheme; children: ReactNode }) {
  const { setMode } = useColorScheme();

  useEffect(() => {
    setMode(mode);
  }, [mode, setMode]);

  return <>{children}</>;
}

const preview: Preview = {
  globalTypes: {
    theme: {
      description: "SpendSense color scheme",
      defaultValue: "light",
      toolbar: {
        icon: "paintbrush",
        items: [
          { value: "light", title: "Sage, Cream, and Charcoal" },
          { value: "dark", title: "Forest Night and Sage" },
          { value: "system", title: "System" }
        ],
        dynamicTitle: true
      }
    }
  },
  decorators: [
    (Story, context) => {
      const mode = context.globals.theme as StoryTheme;

      return (
        <SpendSenseProvider locale="es-MX" currency="MXN" defaultMode={mode}>
          <SyncThemeMode mode={mode}>
            <Box sx={{ minHeight: "100vh", p: 3, bgcolor: "background.default" }}>
              <Story />
            </Box>
          </SyncThemeMode>
        </SpendSenseProvider>
      );
    }
  ],
  parameters: {
    layout: "fullscreen",
    controls: {
      expanded: true,
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i
      }
    },
    a11y: {
      test: "error"
    },
    options: {
      storySort: {
        order: ["Foundation", ["FE-01"], "Financial components", ["AmountDisplay", "TransactionRow", "CategoryChip", "StatCard", "AccountBadge", "RecurringStatusBadge"]]
      }
    }
  },
  tags: ["autodocs"]
};

export default preview;
