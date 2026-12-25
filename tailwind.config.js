/** @type {import('tailwindcss').Config} */
// Tokens live in src/styles/tokens.css (docs/04 §1); Tailwind maps them to utilities.
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    screens: { sm: "480px", md: "768px", lg: "1024px", xl: "1280px" },
    extend: {
      colors: {
        paper: "var(--paper)",
        card: "var(--card)",
        ink: { DEFAULT: "var(--ink)", soft: "var(--ink-soft)" },
        tag: { DEFAULT: "var(--tag)", deep: "var(--tag-deep)" },
        sage: { DEFAULT: "var(--sage)", deep: "var(--sage-deep)" },
        strike: "var(--strike)",
        collar: "var(--collar)",
        cork: "var(--cork)",
        edge: "var(--card-edge)",
      },
      fontFamily: {
        display: ['"Fraunces"', "Georgia", "serif"],
        body: ['"Atkinson Hyperlegible"', "system-ui", "sans-serif"],
        hand: ['"Kalam"', '"Comic Sans MS"', "cursive"],
      },
      fontSize: {
        xs: ["14px", { lineHeight: "1.5" }],
        sm: ["16px", { lineHeight: "1.5" }],
        base: ["18px", { lineHeight: "1.5" }],
        lg: ["22px", { lineHeight: "1.4" }],
        xl: ["28px", { lineHeight: "1.2" }],
        "2xl": ["40px", { lineHeight: "1.1" }],
        "3xl": ["64px", { lineHeight: "1.05" }],
        "4xl": ["96px", { lineHeight: "1" }],
      },
      borderRadius: { card: "var(--radius-card)" },
      boxShadow: { card: "var(--shadow-card)", lift: "var(--shadow-lift)" },
    },
  },
  plugins: [require("tailwindcss-animate")],
};
