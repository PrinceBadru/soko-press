import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        paper: "#F7F5F0",
        surface: "#FFFFFF",
        "surface-subtle": "#EFECE5",
        hairline: "#E4E0D8",
        "hairline-strong": "#CFCAC0",
        ink: "#141413",
        stone: "#5F5C55",
        "stone-muted": "#8A857B",
        airtel: "#D92020",
        "airtel-dark": "#B71818",
        verified: "#166534",
        "verified-bg": "#ECFDF3",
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
