import type { Config } from 'tailwindcss'

const config: Config = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: { primary: '#F66161', accent: '#FEE2E2' },
      borderRadius: { '2xl': '1rem' }
    },
  },
  plugins: [],
};
export default config;
