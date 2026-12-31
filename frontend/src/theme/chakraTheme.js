import { extendTheme } from "@chakra-ui/react";
import {
  UI_MODAL_MOTION_PRESET,
  UI_MOTION_MS,
} from "../constants/uiMotion.js";

const sansFont =
  'var(--font-sans, "Instagram Sans", "Inter Variable", Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif)';

/** Desktop navbar search field chrome. Outline variants set bg:inherit, so this has to live on the variant. */
const navFieldChrome = {
  borderRadius: "var(--nav-field-radius)",
  bg: "var(--nav-field-bg)",
  color: "var(--nav-field-fg)",
  borderColor: "var(--glass-border-soft)",
  fontWeight: "500",
  letterSpacing: "var(--tracking-tight)",
  _placeholder: { color: "hsl(var(--workout-text-muted))" },
  _hover: { borderColor: "var(--glass-border-soft)", bg: "var(--nav-field-bg)" },
  _focusVisible: {
    borderColor: "hsl(var(--workout-border-input))",
    boxShadow: "none",
    bg: "var(--nav-field-bg)",
  },
};

const theme = extendTheme({
  fonts: {
    heading: sansFont,
    body: sansFont,
  },
  transition: {
    duration: {
      // Keep modal / dialog motion in the 150–250ms polish band.
      ultra: `${UI_MOTION_MS}ms`,
      fastest: `${UI_MOTION_MS}ms`,
      faster: `${UI_MOTION_MS}ms`,
      fast: `${UI_MOTION_MS}ms`,
      normal: "250ms",
    },
  },
  radii: {
    md: "var(--radius-sm)",
    lg: "var(--radius)",
    xl: "var(--radius-continuous)",
    "2xl": "var(--radius-2xl)",
    "3xl": "var(--radius-3xl)",
  },
  colors: {
    silver: {
      50: "#f8f9fa",
      100: "#e9ecef",
      200: "#dee2e6",
      300: "#ced4da",
      400: "#adb5bd",
      500: "#6c757d",
      600: "#495057",
      700: "#343a40",
      800: "#212529",
      900: "#1a1d20",
    },
    // Custom status colors with silver aesthetic
    success: {
      50: "#f0f9f4",
      100: "#dcf2e3",
      200: "#bce5c9",
      300: "#8dd4a8",
      400: "#5bbd85",
      500: "#3da06b",
      600: "#2f8054",
      700: "#276545",
      800: "#225139",
      900: "#1e4330",
    },
    error: {
      50: "#fef2f2",
      100: "#fee2e2",
      200: "#fecaca",
      300: "#fca5a5",
      400: "#f87171",
      500: "#ef4444",
      600: "#dc2626",
      700: "#b91c1c",
      800: "#991b1b",
      900: "#7f1d1d",
    },
    warning: {
      50: "#fffbeb",
      100: "#fef3c7",
      200: "#fde68a",
      300: "#fcd34d",
      400: "#fbbf24",
      500: "#f59e0b",
      600: "#d97706",
      700: "#b45309",
      800: "#92400e",
      900: "#78350f",
    },
    info: {
      50: "#eff6ff",
      100: "#dbeafe",
      200: "#bfdbfe",
      300: "#93c5fd",
      400: "#60a5fa",
      500: "#3b82f6",
      600: "#2563eb",
      700: "#1d4ed8",
      800: "#1e40af",
      900: "#1e3a8a",
    },
  },
  components: {
    Avatar: {
      baseStyle: {
        container: {
          // Name-hash color lives in --avatar-bg until data-loaded. WKWebView
          // often never sets that attribute, so the hex stays behind photos.
          bg: "transparent",
          "--avatar-bg": "transparent",
          "&:not([data-loaded])": {
            bg: "transparent",
            "--avatar-bg": "transparent",
          },
        },
      },
    },
    Toast: {
      baseStyle: {
        container: {
          bg: "var(--glass-fill-strong)",
          color: "silver.800",
          borderRadius: "xl",
          boxShadow: "var(--glass-highlight-soft), var(--shadow-raised)",
          border: "1px solid var(--glass-border-soft)",
          backdropFilter: "blur(var(--glass-blur)) saturate(1.3)",
          WebkitBackdropFilter: "blur(var(--glass-blur)) saturate(1.3)",
          _dark: {
            bg: "var(--glass-fill-strong)",
            color: "silver.100",
            borderColor: "var(--glass-border)",
          },
        },
        title: {
          fontWeight: "600",
          fontSize: "sm",
          color: "silver.900",
          _dark: {
            color: "silver.50",
          },
        },
        description: {
          fontSize: "sm",
          color: "silver.700",
          _dark: {
            color: "silver.300",
          },
        },
        icon: {
          color: "silver.600",
          _dark: {
            color: "silver.400",
          },
        },
      },
      variants: {
        solid: (props) => ({
          container: {
            bg: `${props.colorScheme}.50`,
            color: `${props.colorScheme}.800`,
            borderColor: `${props.colorScheme}.200`,
            _dark: {
              bg: `${props.colorScheme}.900`,
              color: `${props.colorScheme}.100`,
              borderColor: `${props.colorScheme}.700`,
            },
          },
          title: {
            color: `${props.colorScheme}.900`,
            _dark: {
              color: `${props.colorScheme}.50`,
            },
          },
          description: {
            color: `${props.colorScheme}.700`,
            _dark: {
              color: `${props.colorScheme}.300`,
            },
          },
          icon: {
            color: `${props.colorScheme}.600`,
            _dark: {
              color: `${props.colorScheme}.400`,
            },
          },
        }),
        subtle: (props) => ({
          container: {
            bg: `${props.colorScheme}.50`,
            color: `${props.colorScheme}.800`,
            borderColor: `${props.colorScheme}.200`,
            _dark: {
              bg: `${props.colorScheme}.900`,
              color: `${props.colorScheme}.100`,
              borderColor: `${props.colorScheme}.700`,
            },
          },
        }),
        leftAccent: (props) => ({
          container: {
            borderLeft: "4px solid",
            borderLeftColor: `${props.colorScheme}.500`,
            bg: `${props.colorScheme}.50`,
            color: `${props.colorScheme}.800`,
            _dark: {
              bg: `${props.colorScheme}.900`,
              color: `${props.colorScheme}.100`,
            },
          },
        }),
        topAccent: (props) => ({
          container: {
            borderTop: "4px solid",
            borderTopColor: `${props.colorScheme}.500`,
            bg: `${props.colorScheme}.50`,
            color: `${props.colorScheme}.800`,
            _dark: {
              bg: `${props.colorScheme}.900`,
              color: `${props.colorScheme}.100`,
            },
          },
        }),
      },
      defaultProps: {
        variant: "solid",
      },
    },
    Input: {
      baseStyle: {
        field: navFieldChrome,
      },
      variants: {
        outline: { field: navFieldChrome },
        filled: { field: navFieldChrome },
        flushed: { field: navFieldChrome },
      },
      defaultProps: {
        focusBorderColor: "transparent",
      },
    },
    Textarea: {
      baseStyle: navFieldChrome,
      variants: {
        outline: navFieldChrome,
        filled: navFieldChrome,
        flushed: navFieldChrome,
      },
    },
    Select: {
      baseStyle: {
        field: navFieldChrome,
      },
      variants: {
        outline: { field: navFieldChrome },
        filled: { field: navFieldChrome },
        flushed: { field: navFieldChrome },
      },
      defaultProps: {
        focusBorderColor: "transparent",
      },
    },
    Button: {
      baseStyle: {
        borderRadius: "var(--radius-continuous)",
        fontWeight: "500",
        letterSpacing: "var(--tracking-tight)",
      },
    },
    Menu: {
      baseStyle: {
        list: {
          borderRadius: "var(--radius-continuous)",
          border: "1px solid var(--glass-border-soft)",
          bg: "var(--glass-fill-strong)",
          boxShadow: "var(--glass-highlight), var(--glass-shadow)",
          backdropFilter: "blur(var(--glass-blur)) saturate(1.35)",
          WebkitBackdropFilter: "blur(var(--glass-blur)) saturate(1.35)",
          py: 2,
          px: 1,
        },
        item: {
          fontSize: "xs",
          fontWeight: "500",
          borderRadius: "md",
          mx: 1,
          px: 2,
          py: 1.5,
          _hover: { bg: "blackAlpha.50" },
          _focus: { bg: "blackAlpha.50" },
          _dark: {
            _hover: { bg: "whiteAlpha.100" },
            _focus: { bg: "whiteAlpha.100" },
          },
        },
      },
    },
    Modal: {
      baseStyle: {
        overlay: {
          bg: "var(--overlay-scrim)",
          backdropFilter: "blur(var(--overlay-blur)) saturate(1.2)",
          WebkitBackdropFilter: "blur(var(--overlay-blur)) saturate(1.2)",
        },
        dialog: {
          borderRadius: "var(--radius-continuous)",
          border: "1px solid var(--glass-border-soft)",
          bg: "color-mix(in srgb, hsl(var(--card)) 82%, var(--glass-fill-strong))",
          boxShadow: "var(--glass-highlight), var(--glass-shadow)",
          backdropFilter: "blur(var(--glass-blur)) saturate(1.35)",
          WebkitBackdropFilter: "blur(var(--glass-blur)) saturate(1.35)",
          maxH: { base: "80vh", md: "85vh" },
          my: { base: 4, md: 10 },
          mx: { base: 4, md: 0 },
          overflow: "hidden",
        },
        header: {
          fontWeight: "500",
          fontSize: "lg",
          letterSpacing: "var(--tracking-tight)",
          color: "var(--nav-field-fg)",
          py: { base: 4, md: 5 },
          px: { base: 5, md: 6 },
        },
        closeButton: {
          borderRadius: "full",
          top: "14px",
          right: "14px",
          color: "hsl(var(--workout-text-muted))",
        },
        body: {
          overflowY: "auto",
          px: { base: 5, md: 6 },
          py: { base: 2, md: 3 },
        },
        footer: {
          px: { base: 5, md: 6 },
          py: { base: 4, md: 5 },
          gap: 3,
        },
      },
      sizes: {
        // Narrower defaults so "md/lg/xl" don't feel huge on iPhone widths.
        md: { dialog: { maxW: { base: "92vw", md: "28rem" } } },
        lg: { dialog: { maxW: { base: "92vw", md: "34rem" } } },
        xl: { dialog: { maxW: { base: "92vw", md: "40rem" } } },
        "2xl": { dialog: { maxW: { base: "92vw", md: "48rem" } } },
        "4xl": { dialog: { maxW: { base: "92vw", md: "56rem" } } },
      },
      defaultProps: {
        isCentered: true,
        scrollBehavior: "inside",
        motionPreset: UI_MODAL_MOTION_PRESET,
      },
    },
  },
  styles: {
    global: (props) => ({
      body: {
        fontFamily: sansFont,
        bg: "silver.50",
        color: "silver.900",
        _dark: {
          bg: "silver.900",
          color: "silver.100",
        },
        // Dark black theme
        ".dark-black &": {
          bg: "#141414", // Very dark black
          color: "#f5f5f5",
        },
        ".dark-blue &": {
          bg: "#050508",
          color: "#e6f0ff",
        },
      },
    }),
  },
});

export default theme;

