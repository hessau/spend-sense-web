import {
  darkColors,
  fontFamilies,
  fontWeights,
  layoutBreakpoints,
  lightColors,
  radii,
  spacingUnit,
  typeScale
} from "@spendsense/design-tokens";
import { createTheme } from "@mui/material/styles";

function createPalette(colors: typeof lightColors | typeof darkColors) {
  return {
    primary: {
      main: colors.brand.primary,
      dark: colors.brand.primaryHover,
      contrastText: colors.brand.onPrimary
    },
    secondary: {
      main: colors.brand.secondary,
      contrastText: colors.text.inverse
    },
    background: {
      default: colors.surface.base,
      paper: colors.surface.raised
    },
    text: {
      primary: colors.text.primary,
      secondary: colors.text.secondary,
      disabled: colors.text.tertiary
    },
    divider: colors.border.default,
    success: { main: colors.status.success },
    warning: { main: colors.status.warning },
    error: { main: colors.status.danger },
    info: { main: colors.status.info },
    finance: colors.finance,
    status: colors.status
  };
}

export const spendSenseTheme = createTheme({
  breakpoints: {
    values: layoutBreakpoints
  },
  cssVariables: {
    colorSchemeSelector: "class"
  },
  colorSchemes: {
    light: {
      palette: createPalette(lightColors)
    },
    dark: {
      palette: createPalette(darkColors)
    }
  },
  spacing: spacingUnit,
  shape: {
    borderRadius: radii.sm
  },
  typography: {
    fontFamily: fontFamilies.body,
    fontWeightRegular: fontWeights.regular,
    fontWeightMedium: fontWeights.medium,
    fontWeightBold: fontWeights.bold,
    caption: {
      fontSize: typeScale.caption.fontSize,
      lineHeight: `${typeScale.caption.lineHeight}px`
    },
    body2: {
      fontSize: typeScale.label.fontSize,
      lineHeight: `${typeScale.label.lineHeight}px`
    },
    body1: {
      fontSize: typeScale.body.fontSize,
      lineHeight: `${typeScale.body.lineHeight}px`
    },
    h6: {
      fontFamily: fontFamilies.display,
      fontSize: typeScale.titleSmall.fontSize,
      lineHeight: `${typeScale.titleSmall.lineHeight}px`,
      fontWeight: fontWeights.semibold
    },
    h5: {
      fontFamily: fontFamilies.display,
      fontSize: typeScale.titleMedium.fontSize,
      lineHeight: `${typeScale.titleMedium.lineHeight}px`,
      fontWeight: fontWeights.semibold
    },
    h4: {
      fontFamily: fontFamilies.display,
      fontSize: typeScale.titleLarge.fontSize,
      lineHeight: `${typeScale.titleLarge.lineHeight}px`,
      fontWeight: fontWeights.bold
    },
    h3: {
      fontFamily: fontFamilies.display,
      fontSize: typeScale.displaySmall.fontSize,
      lineHeight: `${typeScale.displaySmall.lineHeight}px`,
      fontWeight: fontWeights.bold
    },
    h2: {
      fontFamily: fontFamilies.display,
      fontSize: typeScale.display.fontSize,
      lineHeight: `${typeScale.display.lineHeight}px`,
      fontWeight: fontWeights.bold
    },
    button: {
      fontWeight: fontWeights.semibold,
      textTransform: "none"
    }
  },
  components: {
    MuiButtonBase: {
      styleOverrides: {
        root: ({ theme }) => ({
          "&.Mui-focusVisible": {
            outline: `3px solid ${theme.vars?.palette.primary.main ?? theme.palette.primary.main}`,
            outlineOffset: 2
          }
        })
      }
    },
    MuiButton: {
      styleOverrides: {
        root: {
          minHeight: 44,
          borderRadius: radii.sm,
          boxShadow: "none"
        }
      }
    },
    MuiIconButton: {
      styleOverrides: {
        root: {
          minWidth: 44,
          minHeight: 44
        }
      }
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          minHeight: 48,
          borderRadius: radii.sm,
          fontSize: typeScale.body.fontSize
        }
      }
    },
    MuiInputLabel: {
      styleOverrides: {
        root: {
          fontSize: typeScale.body.fontSize
        }
      }
    },
    MuiDialog: {
      defaultProps: {
        fullWidth: true
      },
      styleOverrides: {
        paper: {
          borderRadius: radii.lg
        }
      }
    },
    MuiTableCell: {
      styleOverrides: {
        root: ({ theme }) => ({
          borderColor: theme.vars?.palette.divider ?? theme.palette.divider
        }),
        head: {
          fontWeight: fontWeights.semibold
        }
      }
    },
    MuiBadge: {
      styleOverrides: {
        badge: {
          minWidth: 20,
          minHeight: 20
        }
      }
    },
    MuiCard: {
      defaultProps: {
        variant: "outlined"
      },
      styleOverrides: {
        root: {
          borderRadius: radii.lg,
          backgroundImage: "none"
        }
      }
    },
    MuiChip: {
      styleOverrides: {
        root: {
          borderRadius: radii.full,
          fontWeight: fontWeights.semibold
        }
      }
    },
    MuiSkeleton: {
      defaultProps: {
        animation: "wave"
      },
      styleOverrides: {
        root: {
          borderRadius: radii.sm
        }
      }
    }
  }
});
