import type { Config } from "tailwindcss";

export default {
    darkMode: ["class"],
    content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
  	extend: {
  		colors: {
  			background: 'hsl(var(--background))',
  			foreground: 'hsl(var(--foreground))',
  			primary: {
  				DEFAULT: 'hsl(var(--primary))',
  				foreground: 'hsl(var(--primary-foreground))'
  			},
  			secondary: {
  				DEFAULT: 'hsl(var(--secondary))',
  				foreground: 'hsl(var(--secondary-foreground))'
  			},
  			// Eski adlar yeni sisteme bağlı: bg-dark = zemin (giriş kutuları), text-light = mürekkep.
  			dark: 'hsl(var(--background))',
  			light: 'hsl(var(--foreground))',
  			// Tailwind gri skalası zemine uyan, hafif mavi tonlu "sessiz" grilerle değiştirildi.
  			// Koyu yüzeylerde 300-500 metin içindir (en düşük kontrast: gray-500 / gray-800 = 4,6:1).
  			gray: {
  				'50': '#F5F7FA',
  				'100': '#EDF0F6',
  				'200': '#D9DEE8',
  				'300': '#C3CAD7',
  				'400': '#A7B0C3',
  				'500': '#8C95AA',
  				'600': '#646D82',
  				'700': '#4F586D',
  				'800': '#262D3B',
  				'900': '#1A202B',
  				'950': '#11151D'
  			},
  			accent: {
  				DEFAULT: 'hsl(var(--accent))',
  				foreground: 'hsl(var(--accent-foreground))'
  			},
  			card: {
  				DEFAULT: 'hsl(var(--card))',
  				foreground: 'hsl(var(--card-foreground))'
  			},
  			popover: {
  				DEFAULT: 'hsl(var(--popover))',
  				foreground: 'hsl(var(--popover-foreground))'
  			},
  			muted: {
  				DEFAULT: 'hsl(var(--muted))',
  				foreground: 'hsl(var(--muted-foreground))'
  			},
  			destructive: {
  				DEFAULT: 'hsl(var(--destructive))',
  				foreground: 'hsl(var(--destructive-foreground))'
  			},
  			border: 'hsl(var(--border))',
  			input: 'hsl(var(--input))',
  			ring: 'hsl(var(--ring))',
  			chart: {
  				'1': 'hsl(var(--chart-1))',
  				'2': 'hsl(var(--chart-2))',
  				'3': 'hsl(var(--chart-3))',
  				'4': 'hsl(var(--chart-4))',
  				'5': 'hsl(var(--chart-5))'
  			}
  		},
  		fontFamily: {
  			sans: ['var(--font-govde)', 'system-ui', 'sans-serif'],
  			display: ['var(--font-baslik)', 'var(--font-govde)', 'system-ui', 'sans-serif'],
  			mono: ['var(--font-mono)', 'ui-monospace', 'monospace']
  		},
  		maxWidth: {
  			container: '1200px'
  		},
  		height: {
  			header: '400px'
  		},
  		gridTemplateColumns: {
  			features: 'repeat(3, 1fr)'
  		},
  		gap: {
  			features: '24px'
  		},
  		width: {
  			card: '320px'
  		},
  		padding: {
  			desktop: '24px',
  			mobile: '16px'
  		},
  		borderRadius: {
  			lg: 'var(--radius)',
  			md: 'calc(var(--radius) - 2px)',
  			sm: 'calc(var(--radius) - 4px)'
  		}
  	},
  	screens: {
  		sm: '768px',
  		md: '1024px',
  		lg: '1440px'
  	}
  },
  plugins: [require("tailwindcss-animate")],
} satisfies Config;
