/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        obsidian: {
          950: '#07090D',
          900: '#0A0D12',
          850: '#0F141D',
          800: '#131822',
          750: '#1A2130',
        },
        whoopMint: '#00E599',
        fitnessCoral: '#FF3B5C',
        garminSky: '#38BDF8',
        brand: {
          50: '#f0fdf4',
          100: '#dcfce7',
          500: '#10b981',
          600: '#059669',
          700: '#047857',
        },
        protein: '#38BDF8', // Garmin Sky Blue
        carbs: '#F59E0B',   // Amber
        fats: '#FB7185',    // Coral Pink
        fiber: '#00E599',   // WHOOP Mint
        caloIn: '#38BDF8',  // Sky Blue
        caloOut: '#FF3B5C', // Apple Fitness Coral Red
        workout: '#A855F7', // Vibrant Violet
      }
    },
  },
  plugins: [],
}
