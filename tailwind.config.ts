import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        paper: "rgb(var(--c-paper) / <alpha-value>)",
        surface: "rgb(var(--c-surface) / <alpha-value>)",
        "surface-subtle": "rgb(var(--c-surface-subtle) / <alpha-value>)",
        hairline: "rgb(var(--c-hairline) / <alpha-value>)",
        "hairline-strong": "rgb(var(--c-hairline-strong) / <alpha-value>)",
        ink: "rgb(var(--c-ink) / <alpha-value>)",
        stone: "rgb(var(--c-stone) / <alpha-value>)",
        "stone-muted": "rgb(var(--c-stone-muted) / <alpha-value>)",
        airtel: "rgb(var(--c-airtel) / <alpha-value>)",
        "airtel-dark": "rgb(var(--c-airtel-dark) / <alpha-value>)",
        verified: "rgb(var(--c-verified) / <alpha-value>)",
        "verified-bg": "rgb(var(--c-verified-bg) / <alpha-value>)",
      },
      fontFamily: {
        serif: ["var(--font-serif)", "Georgia", "serif"],
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
    },
  },
  plugins: [],
};

export default config;
