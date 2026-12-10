import { createTheme } from "@mui/material/styles";

// The only place with raw colour values (UI production bar: "no hard-coded colours in
// components"). Components use theme names: "divider", "background.subtle",
// "primary.lighter", "text.secondary", or theme.palette.chart for data colours.
const slate = {
  50: "#F8FAFC",
  100: "#F1F5F9",
  150: "#E8EDF4",
  200: "#E2E8F0",
  300: "#CBD5E1",
  500: "#64748B",
  600: "#475569",
  800: "#1E293B",
} as const;

const blue = {
  50: "#EFF6FF",
  100: "#DBEAFE",
  200: "#BFDBFE",
  300: "#93C5FD",
  400: "#60A5FA",
  600: "#2563EB",
  700: "#1D4ED8",
  900: "#1E3A8A",
} as const;

// Data colours, validated with the dataviz palette checks (adjacent pairs stay apart for
// colour-blind readers). Change them only together with a new validation run.
export const chartColors = {
  status: {
    healthy: "#16A34A",
    overstock: blue[600],
    low: "#D97706",
    outOfStock: "#B91C1C",
    dead: slate[500],
  },
  // A magnitude: one hue, light (low) to dark (high).
  sequential: [blue[200], blue[300], blue[400], blue[600], blue[900]],
  neutral: slate[300],
};

declare module "@mui/material/styles" {
  interface TypeBackground {
    subtle: string;
  }
  interface PaletteColor {
    lighter?: string;
  }
  interface SimplePaletteColorOptions {
    lighter?: string;
  }
  interface Palette {
    chart: typeof chartColors;
  }
  interface PaletteOptions {
    chart?: typeof chartColors;
  }
}

const theme = createTheme({
  palette: {
    mode: "light",
    primary: {
      main: blue[600],
      dark: blue[700],
      light: blue[100],
      lighter: blue[50],
      contrastText: "#FFFFFF",
    },
    secondary: {
      main: slate[500],
    },
    background: {
      default: "#F5F7FB",
      paper: "#FFFFFF",
      subtle: slate[50],
    },
    success: {
      main: "#16A34A",
    },
    warning: {
      main: "#D97706",
    },
    error: {
      main: "#DC2626",
    },
    text: {
      primary: slate[800],
      secondary: slate[500],
    },
    divider: slate[150],
    chart: chartColors,
  },
  typography: {
    fontFamily: ["Inter", "Roboto", "Arial", "sans-serif"].join(","),
    fontSize: 14,
    h1: { fontWeight: 700, letterSpacing: "-0.035em" },
    h2: { fontWeight: 700, letterSpacing: "-0.03em" },
    h3: { fontWeight: 700, letterSpacing: "-0.025em" },
    h4: {
      fontWeight: 700,
      fontSize: "1.5rem",
      letterSpacing: "-0.02em",
    },
    h5: {
      fontWeight: 700,
      fontSize: "1.125rem",
    },
    h6: {
      fontWeight: 600,
      fontSize: "1rem",
    },
    subtitle1: {
      fontSize: "0.9375rem",
    },
    body2: {
      fontSize: "0.8125rem",
      lineHeight: 1.5,
    },
    button: {
      textTransform: "none",
      fontWeight: 600,
      fontSize: "0.875rem",
    },
  },
  shape: {
    borderRadius: 10,
  },
  components: {
    MuiCard: {
      styleOverrides: {
        root: {
          border: `1px solid ${slate[200]}`,
          boxShadow: "0 1px 2px rgba(15, 23, 42, 0.025)",
          borderRadius: 12,
          backgroundImage: "none",
        },
      },
    },
    MuiCardContent: {
      styleOverrides: {
        root: {
          padding: 16,
          "&:last-child": { paddingBottom: 16 },
        },
      },
    },
    MuiButton: {
      styleOverrides: {
        root: {
          borderRadius: 8,
          minHeight: 36,
          padding: "7px 14px",
          boxShadow: "none",
        },
        contained: {
          "&:hover": {
            boxShadow: "none",
          },
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        rounded: {
          borderRadius: 10,
        },
      },
    },
    MuiAlert: {
      styleOverrides: {
        root: { borderRadius: 9, paddingTop: 2, paddingBottom: 2 },
        message: { paddingTop: 7, paddingBottom: 7 },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: { fontWeight: 500 },
      },
    },
    MuiTableCell: {
      styleOverrides: {
        root: { borderColor: slate[150], paddingTop: 9, paddingBottom: 9 },
        head: {
          color: slate[600],
          fontWeight: 600,
          fontSize: "0.75rem",
          backgroundColor: slate[50],
        },
      },
    },
  },
});

export default theme;
