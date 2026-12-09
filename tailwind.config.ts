import type { Config } from "tailwindcss";

/**
 * "Dubai dusk" palette. The default Tailwind scales are remapped on purpose so every existing
 * utility (slate, sky, amber, emerald, rose, violet, indigo) lands on this palette:
 *   slate   mineral grey-green neutrals        sky     gulf blue
 *   brand   deep teal (primary)                 amber   brass (the one accent)
 *   emerald date-palm green                     rose    brick red (danger only)
 *   violet  rosewood (screening status)         night   sidebar / ink
 */
const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    borderRadius: {
      none: "0",
      sm: "3px",
      DEFAULT: "4px",
      md: "5px",
      lg: "6px", // controls
      xl: "10px", // panels
      "2xl": "10px",
      "3xl": "14px",
      full: "9999px",
    },
    extend: {
      fontFamily: {
        sans: ['"Manrope Variable"', "ui-sans-serif", "system-ui", "sans-serif"],
        display: ['"Fraunces Variable"', "ui-serif", "Georgia", "serif"],
      },
      colors: {
        night: { 700: "#17414A", 800: "#10343C", 900: "#0C2A31", 950: "#081D22" },
        slate: {
          50: "#F3F5F3", 100: "#E8ECE9", 200: "#D6DDD9", 300: "#B9C4BF", 400: "#8C9A94",
          500: "#67766F", 600: "#4D5B55", 700: "#38443F", 800: "#25302C", 900: "#162220", 950: "#0C1715",
        },
        brand: {
          50: "#E7F3F2", 100: "#CBE5E3", 200: "#9ECBC8", 300: "#6BADAA", 400: "#3A8D8C",
          500: "#1B7A7B", 600: "#0E6B6F", 700: "#0B5559", 800: "#0A4144", 900: "#0B3033",
        },
        indigo: {
          50: "#E7F3F2", 100: "#CBE5E3", 500: "#1B7A7B", 600: "#0E6B6F", 700: "#0B5559",
        },
        amber: {
          50: "#FBF6E8", 100: "#F5E8C4", 200: "#EBD59B", 300: "#DDBA63", 400: "#CBA043",
          500: "#B98A2E", 600: "#9A7023", 700: "#805C1E", 800: "#66491A", 900: "#4D3817",
        },
        emerald: {
          50: "#EDF5EE", 100: "#D6E9D9", 200: "#B2D5B8", 300: "#86BC90", 400: "#5A9F69",
          500: "#3F8754", 600: "#316C43", 700: "#285838", 800: "#214630", 900: "#1B3926",
        },
        sky: {
          50: "#EAF3F7", 100: "#D0E4ED", 200: "#A8CEDD", 300: "#78B1C8", 400: "#4B93B1",
          500: "#2F7896", 600: "#256079", 700: "#1F4E62", 800: "#1B3F50", 900: "#173443",
        },
        violet: {
          50: "#F7EEF2", 100: "#EEDAE3", 200: "#DDB9CB", 300: "#C791AB", 400: "#AD6B8A",
          500: "#94506F", 600: "#7A4059", 700: "#633449", 800: "#4F2B3B", 900: "#3D222F",
        },
        rose: {
          50: "#FBEFEC", 100: "#F5DAD4", 200: "#EBB7AD", 300: "#DE8E7F", 400: "#CD6551",
          500: "#B84A38", 600: "#9C3B2C", 700: "#7F3125", 800: "#66291F", 900: "#4F211A",
        },
      },
      boxShadow: {
        card: "0 1px 0 rgb(12 42 49 / 0.05)",
      },
    },
  },
  plugins: [],
};

export default config;
