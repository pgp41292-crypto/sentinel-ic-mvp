import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        ink: "#0b1220",
        paper: "#f7f8fa",
        alert: "#b3261e",
        warn: "#a15c00",
        ok: "#1a7f37",
      },
    },
  },
  plugins: [],
};

export default config;
