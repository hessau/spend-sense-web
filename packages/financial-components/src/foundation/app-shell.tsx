"use client";

import DarkModeRounded from "@mui/icons-material/DarkModeRounded";
import LightModeRounded from "@mui/icons-material/LightModeRounded";
import MenuRounded from "@mui/icons-material/MenuRounded";
import LogoutRounded from "@mui/icons-material/LogoutRounded";
import IconButton from "@mui/material/IconButton";
import List from "@mui/material/List";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import Paper from "@mui/material/Paper";
import BottomNavigation from "@mui/material/BottomNavigation";
import BottomNavigationAction from "@mui/material/BottomNavigationAction";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import Box from "@mui/material/Box";
import { useColorScheme } from "@mui/material/styles";
import { useState } from "react";
import type { ReactElement, ReactNode } from "react";

export type ShellNavigationItem = {
  href: string;
  label: string;
  icon: ReactElement;
  exact?: boolean;
};

export type AppShellProps = {
  children: ReactNode;
  navigation: readonly ShellNavigationItem[];
  secondaryNavigation?: readonly ShellNavigationItem[];
  brand?: ReactNode;
  title?: string;
  topBarActions?: ReactNode;
  onLogout?: () => void;
  pathname?: string | null;
};

function isActivePath(pathname: string | null, item: ShellNavigationItem) {
  if (!pathname) {
    return false;
  }

  return item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
}

function ThemeToggle() {
  const { mode, setMode } = useColorScheme();
  const isDark = mode === "dark";

  return (
    <IconButton
      aria-label={isDark ? "Use light theme" : "Use dark theme"}
      onClick={() => setMode(isDark ? "light" : "dark")}
      color="primary"
    >
      {isDark ? <LightModeRounded /> : <DarkModeRounded />}
    </IconButton>
  );
}

function Brand({ brand }: { brand?: ReactNode }) {
  return (
    <Typography component="div" variant="h6" sx={{ px: 3, py: 3, color: "primary.main" }}>
      {brand ?? "SpendSense"}
    </Typography>
  );
}

function NavigationList({ items, pathname, label }: { items: readonly ShellNavigationItem[]; pathname: string | null; label: string }) {
  return (
    <List component="div" aria-label={label} sx={{ px: 1.5 }}>
      {items.map((item) => (
        <ListItemButton
          key={item.href}
          component="a"
          href={item.href}
          selected={isActivePath(pathname, item)}
          aria-current={isActivePath(pathname, item) ? "page" : undefined}
          sx={{ minHeight: 48, mb: 0.5, borderRadius: 1.5 }}
        >
          <ListItemIcon sx={{ minWidth: 40 }}>{item.icon}</ListItemIcon>
          <ListItemText primary={item.label} />
        </ListItemButton>
      ))}
    </List>
  );
}

export function AppShell({
  children,
  navigation,
  secondaryNavigation = [],
  brand,
  title,
  topBarActions,
  onLogout,
  pathname = null
}: AppShellProps) {
  const [menuAnchor, setMenuAnchor] = useState<null | HTMLElement>(null);
  const mobileNavigation = navigation.slice(0, 5);

  return (
    <Box sx={{ display: "flex", minHeight: "100dvh", bgcolor: "background.default" }}>
      <Box
        component="aside"
        aria-label="Main navigation"
        sx={{
          display: { xs: "none", md: "flex" },
          width: { md: 240, lg: 256 },
          flexShrink: 0,
          flexDirection: "column",
          borderRight: 1,
          borderColor: "divider",
          bgcolor: "background.paper"
        }}
      >
        <Brand brand={brand} />
        <NavigationList items={navigation} pathname={pathname} label="Primary navigation" />
        <Box sx={{ flex: 1 }} />
        <NavigationList items={secondaryNavigation} pathname={pathname} label="Secondary navigation" />
        {onLogout ? (
          <ListItemButton component="button" onClick={onLogout} sx={{ minHeight: 48, mx: 1.5, mb: 2, borderRadius: 1.5 }}>
            <ListItemIcon sx={{ minWidth: 40 }}><LogoutRounded /></ListItemIcon>
            <ListItemText primary="Log out" />
          </ListItemButton>
        ) : null}
      </Box>

      <Box sx={{ minWidth: 0, flex: 1, display: "flex", flexDirection: "column" }}>
        <Box component="header" sx={{ position: "sticky", top: 0, zIndex: 10, borderBottom: 1, borderColor: "divider", bgcolor: "background.default" }}>
          <Stack direction="row" spacing={1} sx={{ minHeight: { xs: 64, md: 72 }, alignItems: "center", justifyContent: "space-between", px: { xs: 2, sm: 4, md: 6 } }}>
            <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", minWidth: 0 }}>
              <Box sx={{ display: { xs: "block", md: "none" } }}><Brand brand={brand} /></Box>
              <Typography component="p" variant="body2" color="text.secondary" noWrap>{title ?? "SpendSense"}</Typography>
            </Stack>
            <Stack direction="row" spacing={0.5} sx={{ alignItems: "center" }}>
              {topBarActions}
              <ThemeToggle />
              {secondaryNavigation.length > 0 || onLogout ? (
                <>
                  <IconButton aria-label="Open secondary navigation" onClick={(event) => setMenuAnchor(event.currentTarget)}>
                    <MenuRounded />
                  </IconButton>
                  <Menu anchorEl={menuAnchor} open={Boolean(menuAnchor)} onClose={() => setMenuAnchor(null)}>
                    {secondaryNavigation.map((item) => (
                      <MenuItem key={item.href} component="a" href={item.href} onClick={() => setMenuAnchor(null)}>
                        {item.label}
                      </MenuItem>
                    ))}
                    {onLogout ? <MenuItem onClick={() => { setMenuAnchor(null); onLogout(); }}>Log out</MenuItem> : null}
                  </Menu>
                </>
              ) : null}
            </Stack>
          </Stack>
        </Box>

        {/* Room for the bar below, which is 56px high plus the phone's own margin. */}
        <Box component="main" sx={{ flex: 1, pb: { xs: "calc(88px + env(safe-area-inset-bottom))", md: 0 } }}>{children}</Box>

        <Paper component="nav" aria-label="Mobile navigation" elevation={8} sx={{ display: { xs: "block", md: "none" }, position: "fixed", right: 0, bottom: 0, left: 0, zIndex: 20, pb: "env(safe-area-inset-bottom)" }}>
          <BottomNavigation showLabels value={mobileNavigation.findIndex((item) => isActivePath(pathname, item))}>
            {mobileNavigation.map((item, index) => (
              <BottomNavigationAction key={item.href} component="a" href={item.href} label={item.label} icon={item.icon} value={index} aria-current={isActivePath(pathname, item) ? "page" : undefined}
                // Five items at the default minimum of 80px are wider than a 390px phone, and the last label was cut.
                sx={{ minWidth: 0, px: 0.5 }} />
            ))}
          </BottomNavigation>
        </Paper>
      </Box>
    </Box>
  );
}
