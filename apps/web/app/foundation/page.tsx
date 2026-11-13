import AddRounded from "@mui/icons-material/AddRounded";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import {
  EmptyState,
  ErrorState,
  LoadingState,
  PageContainer,
  PageHeader,
  SpendSenseCard,
  SpendSenseTable,
  SpendSenseTextField,
  UnauthorizedState,
} from "@spendsense/financial-components";
import { WebAppShell } from "../../components/app-shell";
import {
  primaryNavigation,
  secondaryNavigation,
} from "../../components/product-navigation";

export default function FoundationPage() {
  return (
    <WebAppShell
      navigation={primaryNavigation}
      secondaryNavigation={secondaryNavigation}
      title="Foundation preview"
    >
      <PageContainer sx={{ py: { xs: 4, sm: 5, md: 6 } }}>
        <Stack spacing={{ xs: 4, md: 6 }}>
          <PageHeader
            eyebrow="FE-01 application foundation"
            title="A calm foundation for clearer financial decisions."
            description="This preview exercises the shared responsive shell, design tokens, controls, data display, and accessible feedback states before domain workflows are added."
            actions={
              <Button
                variant="contained"
                startIcon={<AddRounded />}
                href="#controls"
              >
                Try a control
              </Button>
            }
          />

          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: {
                xs: "1fr",
                md: "repeat(2, minmax(0, 1fr))",
              },
              gap: { xs: 2, md: 3 },
            }}
          >
            <SpendSenseCard sx={{ p: { xs: 2.5, sm: 3 } }}>
              <Stack spacing={2}>
                <Typography component="h2" variant="h6">
                  Shared form controls
                </Typography>
                <SpendSenseTextField
                  label="Account name"
                  defaultValue="Everyday account"
                  helperText="Labels remain visible and inputs keep a 16px text size."
                />
                <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
                  <Button variant="contained">Save account</Button>
                  <Button variant="outlined">Cancel</Button>
                </Stack>
              </Stack>
            </SpendSenseCard>

            <SpendSenseCard sx={{ p: { xs: 2.5, sm: 3 } }}>
              <Stack spacing={2}>
                <Typography component="h2" variant="h6">
                  Responsive data display
                </Typography>
                <SpendSenseTable
                  aria-label="Foundation preview data table"
                  mobileFallback={
                    <Stack spacing={1}>
                      <Typography variant="body2">
                        Everyday account · MXN
                      </Typography>
                      <Typography variant="body2">
                        Main checking · MXN
                      </Typography>
                    </Stack>
                  }
                >
                  <tbody>
                    <tr>
                      <td>Everyday account</td>
                      <td>MXN</td>
                    </tr>
                    <tr>
                      <td>Main checking</td>
                      <td>MXN</td>
                    </tr>
                  </tbody>
                </SpendSenseTable>
              </Stack>
            </SpendSenseCard>
          </Box>

          <Box id="states" sx={{ scrollMarginTop: 96 }}>
            <Typography component="h2" variant="h5" sx={{ mb: 2 }}>
              Standard states
            </Typography>
            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: {
                  xs: "1fr",
                  md: "repeat(2, minmax(0, 1fr))",
                },
                gap: { xs: 2, md: 3 },
              }}
            >
              <LoadingState label="Loading recent transactions" />
              <EmptyState
                title="No transactions yet"
                description="Add income or an expense to see your activity here."
                action={{ label: "Add transaction", href: "#controls" }}
              />
              <ErrorState
                title="Transactions couldn’t load"
                description="Your existing data is safe. Try again or check your connection."
                action={{ label: "Try again", href: "/foundation" }}
              />
              <UnauthorizedState
                title="Authentication is ready to plug in"
                description="FE-02 will connect this shared unauthorized state to Auth0 without changing the surrounding shell."
              />
            </Box>
          </Box>

          <Box id="controls" sx={{ scrollMarginTop: 96 }}>
            <Typography component="h2" variant="h5" sx={{ mb: 2 }}>
              Foundation notes
            </Typography>
            <Typography color="text.secondary">
              Desktop navigation begins at 900px. Compact layouts preserve
              financial meaning and add bottom padding for mobile navigation.
              API requests use the server-only API_BASE_URL configuration.
            </Typography>
          </Box>
        </Stack>
      </PageContainer>
    </WebAppShell>
  );
}
