import type { Config } from "tailwindcss";

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: "#1c82f5",
          50: "#eff6ff",
          100: "#dbeafe",
          200: "#bfdbfe",
          300: "#9dc6f5",
          400: "#60a5fa",
          500: "#1c82f5",
          600: "#1669c9",
          700: "#1554a3",
        },
        accent: {
          DEFAULT: "#ffb90c",
          50: "#fffaeb",
          100: "#fff1c6",
          500: "#ffb90c",
          600: "#e0a000",
        },
      },
    },
  },
  plugins: [],
} satisfies Config;
