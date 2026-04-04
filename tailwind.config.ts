import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: "#132454",
          dark: "#0F193C",
        },
        secondary: {
          DEFAULT: "#885119",
          light: "#C8864A",
          dark: "#6B3E12",
        },
        tertiary: "#34240C",
        surface: {
          DEFAULT: "#FAF8FF",
          low: "#F3F2FF",
          card: "#FFFFFF",
          dim: "#D1D8FF",
          dark: "#132454",
        },
        "text-primary": "#0F193C",
        "text-secondary": "#4A5278",
        "text-muted": "#6B7280",
        "text-on-dark": "#FFFFFF",
        "text-copper": "#885119",
        success: "#15803D",
        warning: "#D97706",
        error: "#DC2626",
        info: "#1D4ED8",
      },
      fontFamily: {
        serif: ["var(--font-noto-serif)", "Georgia", "serif"],
        sans: ["var(--font-public-sans)", "system-ui", "sans-serif"],
        work: ["var(--font-work-sans)", "system-ui", "sans-serif"],
        mono: ["JetBrains Mono", "monospace"],
      },
      fontSize: {
        "display-lg": ["3.5rem", { lineHeight: "1.15", fontWeight: "700" }],
        "display-md": ["2.5rem", { lineHeight: "1.2", fontWeight: "700" }],
        "heading-xl": ["2rem", { lineHeight: "1.25", fontWeight: "600" }],
        "heading-lg": ["1.5rem", { lineHeight: "1.3", fontWeight: "600" }],
        "heading-md": ["1.25rem", { lineHeight: "1.35", fontWeight: "600" }],
        "body-lg": ["1rem", { lineHeight: "1.75", fontWeight: "400" }],
        "body-md": ["0.9375rem", { lineHeight: "1.6", fontWeight: "400" }],
        "body-sm": ["0.875rem", { lineHeight: "1.5", fontWeight: "400" }],
        "label-lg": ["0.875rem", { lineHeight: "1.4", fontWeight: "600" }],
        "label-md": ["0.8125rem", { lineHeight: "1.4", fontWeight: "500" }],
        "label-sm": ["0.75rem", { lineHeight: "1.4", fontWeight: "500" }],
      },
      spacing: {
        "1": "4px",
        "2": "8px",
        "3": "12px",
        "4": "16px",
        "5": "20px",
        "6": "24px",
        "8": "32px",
        "10": "40px",
        "12": "48px",
        "16": "64px",
        "20": "80px",
        "24": "96px",
        "32": "128px",
      },
      maxWidth: {
        content: "1280px",
      },
      height: {
        nav: "72px",
      },
      borderRadius: {
        sharp: "2px",
      },
      boxShadow: {
        card: "0 2px 8px rgba(15, 25, 60, 0.04)",
        "card-hover": "0 16px 32px rgba(15, 25, 60, 0.06)",
        nav: "0 1px 3px rgba(15, 25, 60, 0.08)",
      },
      transitionDuration: {
        fast: "150ms",
        normal: "200ms",
        slow: "300ms",
      },
      animation: {
        shimmer: "shimmer 1.5s ease-in-out infinite",
      },
      keyframes: {
        shimmer: {
          "0%": { backgroundPosition: "-200% 0" },
          "100%": { backgroundPosition: "200% 0" },
        },
      },
    },
  },
  plugins: [],
};
export default config;
