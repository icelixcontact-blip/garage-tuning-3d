import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        garage: {
          bg: "#09090B",
          panel: "#18181B",
          border: "#27272A",
          text: "#FAFAFA",
          muted: "#A1A1AA",
          accent: "#EF4444",
        },
      },
    },
  },
  plugins: [],
};
export default config;
