/** @type {import('tailwindcss').Config} */
export default {
  // ThemeContext always adds `.dark` for dark / dark-black / dark-blue.
  // A custom selector of only `.dark-black` left default `dark` without Tailwind dark: utilities.
  darkMode: "class",
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
    "./public/**/*.html", // Add this line to include HTML files in the public directory
    "./components/**/*.{js,ts,jsx,tsx}", // Add this line to include files in the components directory
    "./src/pages/**/*.{js,ts,jsx,tsx}", // Add this line to include files in the pages directory
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          "Instagram Sans",
          "Inter Variable",
          "Inter",
          "-apple-system",
          "BlinkMacSystemFont",
          "SF Pro Text",
          "Segoe UI",
          "Roboto",
          "Helvetica Neue",
          "Arial",
          "sans-serif",
        ],
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 0.25rem)",
        sm: "calc(var(--radius) - 0.5rem)",
        xs: "var(--radius-xs)",
        continuous: "var(--radius-continuous)",
        dock: "var(--radius-dock)",
        "2xl": "var(--radius-2xl)",
        "3xl": "var(--radius-3xl)",
      },
      spacing: {
        "eg-1": "var(--space-1)",
        "eg-2": "var(--space-2)",
        "eg-3": "var(--space-3)",
        "eg-4": "var(--space-4)",
        "eg-5": "var(--space-5)",
        "eg-6": "var(--space-6)",
        "eg-8": "var(--space-8)",
        "eg-10": "var(--space-10)",
        "eg-12": "var(--space-12)",
      },
      fontSize: {
        "2xs": ["var(--text-2xs)", { lineHeight: "var(--leading-tight)" }],
        eg: ["var(--text-base)", { lineHeight: "var(--leading-snug)" }],
        "eg-sm": ["var(--text-sm)", { lineHeight: "var(--leading-snug)" }],
        "eg-lg": ["var(--text-lg)", { lineHeight: "var(--leading-tight)" }],
      },
      letterSpacing: {
        eg: "var(--tracking-tight)",
        display: "var(--tracking-display)",
      },
      boxShadow: {
        soft: "var(--shadow-soft)",
        raised: "var(--shadow-raised)",
        float: "var(--shadow-float)",
        press: "var(--shadow-press)",
        glass: "var(--glass-highlight), var(--glass-shadow)",
        dock: "var(--glass-highlight), var(--glass-shadow-dock)",
      },
      backdropBlur: {
        glass: "var(--glass-blur)",
        "glass-lg": "var(--blur-2xl)",
        overlay: "var(--overlay-blur)",
      },
      transitionTimingFunction: {
        eg: "var(--ui-motion-ease)",
        "eg-soft": "var(--ui-motion-ease-soft)",
      },
      transitionDuration: {
        eg: "var(--ui-motion-duration)",
      },
      colors: {
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        /* Shared with Log inputs, workout cards, and edit-modal fields */
        "workout-border": "hsl(var(--workout-border))",
        "workout-input": "hsl(var(--workout-border-input))",
        chart: {
          1: "hsl(var(--chart-1))",
          2: "hsl(var(--chart-2))",
          3: "hsl(var(--chart-3))",
          4: "hsl(var(--chart-4))",
          5: "hsl(var(--chart-5))",
        },
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
};
