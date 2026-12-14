import type { Config } from 'tailwindcss'

const config: Config = {
  darkMode: 'class',
  content: [
    './src/app/**/*.{ts,tsx}',
    './src/components/**/*.{ts,tsx}',
    './src/stores/**/*.{ts,tsx}',
    './src/lib/**/*.{ts,tsx}'
  ],
  theme: {
    extend: {
      colors: {
        gray: {
          50: '#fafafa',
          100: '#f4f4f5',
          200: '#e4e4e7',
          300: '#d4d4d8',
          400: '#a1a1aa',
          500: '#71717a',
          600: '#52525b',
          700: '#3f3f46',
          800: '#27272a',
          900: '#18181b',
          950: '#09090b'
        }
      },
      borderRadius: {
        lg: '12px',
        xl: '16px',
        '2xl': '20px'
      },
      boxShadow: {
        subtle: '0 1px 2px rgba(9, 9, 11, 0.04)',
        card: '0 8px 24px -8px rgba(9, 9, 11, 0.08), 0 1px 2px rgba(9, 9, 11, 0.04)',
        float: '0 20px 48px -16px rgba(9, 9, 11, 0.16), 0 4px 12px -4px rgba(9, 9, 11, 0.08)'
      }
    }
  },
  plugins: [require('tailwindcss-animate')]
}

export default config
