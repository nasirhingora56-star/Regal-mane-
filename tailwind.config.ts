import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        obsidian: '#0B0B0D',
        charcoal: '#141418',
        velvet: '#1C1B22',
        champagne: {
          DEFAULT: '#D4AF37',
          light: '#E8CC6E',
          dark: '#A88620',
        },
        ivory: {
          DEFAULT: '#F6F1E7',
          muted: '#C8B99B',
        },
        burgundy: {
          DEFAULT: '#4A0E1C',
          light: '#6D182C',
        },
      },
      fontFamily: {
        serif: ['"Cormorant Garamond"', 'Georgia', 'serif'],
        sans: ['"Plus Jakarta Sans"', '"Noto Sans Gujarati"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        gold: '0 8px 30px rgba(212, 175, 55, 0.14)',
      },
    },
  },
  plugins: [],
};

export default config;
