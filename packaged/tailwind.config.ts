import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#1c1917",
        paper: "#f7f5f2",
        card: "#ffffff",
        line: "#e7e2db",
        brand: {
          DEFAULT: "#3f3a8c",
          dark: "#2d2968",
          soft: "#eeedf8",
        },
        accent: {
          DEFAULT: "#0f6e56",
          soft: "#e7f4ef",
        },
      },
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"],
        serif: ["Source Serif 4", "Georgia", "serif"],
      },
      boxShadow: {
        card: "0 1px 2px rgba(28,25,23,0.04), 0 12px 32px rgba(28,25,23,0.06)",
      },
    },
  },
  plugins: [],
};

export default config;
