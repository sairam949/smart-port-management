/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Ocean Blue & Arctic White Design Palette
        maritime: {
          white: "#FFFFFF",        // Main workspace
          ice: "#EAF4FA",          // Page shading
          sky: "#5289AD",          // Primary actions
          steel: "#D5E4EC",        // Borders and shading
          cloud: "#F4F8FA",        // Secondary surfaces
          navy: "#1B365D",         // High-contrast maritime headings
          dark: "#0F2137",         // Deep ocean text
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
