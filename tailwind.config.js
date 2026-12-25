/** @type {import('tailwindcss').Config} */
// Tokens live in src/styles/tokens.css (docs/04 §1); Tailwind maps them to utilities.
// rgb(var(--x-rgb) / alpha) keeps opacity modifiers like bg-tag/25 working with CSS variables.
const c = (name) => `rgb(var(--${name}-rgb) / <alpha-value>)`;

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    screens: { sm: "480px", md: "768px", lg: "1024px", xl: "1280px" },
    extend: {
      colors: {
        paper: c("paper"),
        card: c("card"),
        ink: { DEFAULT: c("ink"), soft: c("ink-soft") },
        tag: { DEFAULT: c("tag"), deep: c("tag-deep") },
        sage: { DEFAULT: c("sage"), deep: c("sage-deep") },
        strike: { DEFAULT: c("strike"), deep: c("strike-deep") },
        collar: c("collar"),
        cork: c("cork"),
        edge: c("card-edge"),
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
