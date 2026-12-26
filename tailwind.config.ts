import animate from "tailwindcss-animate";
import daisyui from "daisyui";
import type { Config } from "tailwindcss";

export default {
  darkMode: ["class"],
  content: [
    "./src/**/*.{ts,tsx}",
  ],
  prefix: "",
  theme: {
    container: {
      center: true,
      padding: "2rem",
      screens: {
        "2xl": "1400px",
      },
    },
    extend: {
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        "land-primary": "#a855f7",
        "land-accent": "#ccff00",
        "cyan-glow": "#06b6d4",
        "background-light": "#0f172a",
        "background-dark": "#020617",
        "surface": "#1e293b",
        "navy-deep": "#0a101f",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
      fontFamily: {
        "display": ["Rajdhani", "sans-serif"],
        "body": ["Manrope", "sans-serif"],
        "mono": ["JetBrains Mono", "monospace"],
      },
      boxShadow: {
        'neon': '0 0 20px rgba(168, 85, 247, 0.4), 0 0 40px rgba(168, 85, 247, 0.1)',
        'neon-accent': '0 0 15px rgba(204, 255, 0, 0.4), 0 0 30px rgba(204, 255, 0, 0.1)',
        'neon-cyan': '0 0 15px rgba(6, 182, 212, 0.4), 0 0 30px rgba(6, 182, 212, 0.1)',
      },
      keyframes: {
        "accordion-down": {
          from: { height: "0" },
          to: { height: "var(--radix-accordion-content-height)" },
        },
        "accordion-up": {
          from: { height: "var(--radix-accordion-content-height)" },
          to: { height: "0" },
        },
        "fade-in": {
          "0%": { opacity: "0", transform: "translateY(10px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "slide-in": {
          "0%": { transform: "translateX(-100%)" },
          "100%": { transform: "translateX(0)" },
        },
        "pulse-soft": {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0.85" },
        },
        "gradient-animation": {
          "0%": { backgroundPosition: "0% 50%" },
          "50%": { backgroundPosition: "100% 50%" },
          "100%": { backgroundPosition: "0% 50%" },
        },
        "float": {
          "0%, 100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-5px)" },
        },
        "glow-pulse": {
          "0%": { opacity: "0.5" },
          "50%": { opacity: "0.8", transform: "scale(1.05)" },
          "100%": { opacity: "0.5" },
        },
        "gentle-bounce": {
          "0%, 100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-3px)" },
        },
        "glow-shadow": {
          "0%, 100%": { boxShadow: "0 10px 15px -3px rgba(99, 102, 241, 0.3), 0 4px 6px -4px rgba(99, 102, 241, 0.3)" },
          "50%": { boxShadow: "0 15px 20px -3px rgba(99, 102, 241, 0.4), 0 8px 10px -4px rgba(99, 102, 241, 0.4)" },
        },
        "pulse-slow": {
          "0%, 100%": { transform: "scale(1)" },
          "50%": { transform: "scale(1.1)" },
        },
        "rotate-left": {
          "0%": { transform: "rotate(-6deg) translateX(-12px)" },
          "33%": { transform: "rotate(-10deg) translateX(-10px)" },
          "66%": { transform: "rotate(-4deg) translateX(-14px)" },
          "100%": { transform: "rotate(-6deg) translateX(-12px)" },
        },
        "rotate-right": {
          "0%": { transform: "rotate(6deg) translateX(12px)" },
          "33%": { transform: "rotate(10deg) translateX(10px)" },
          "66%": { transform: "rotate(4deg) translateX(14px)" },
          "100%": { transform: "rotate(6deg) translateX(12px)" },
        },
        scanline: {
          '0%': { backgroundPosition: '0 -100%' },
          '100%': { backgroundPosition: '0 200%' },
        },
        gridMove: {
          '0%': { backgroundPosition: '0 0' },
          '100%': { backgroundPosition: '0 40px' },
        },
        borderTrace: {
          '0%, 100%': { backgroundPosition: '0% 50%' },
          '50%': { backgroundPosition: '100% 50%' },
        },
        meshDrift: {
          '0%': { transform: 'translate(0, 0) scale(1)' },
          '100%': { transform: 'translate(-20px, -20px) scale(1.1)' },
        }
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
        "fade-in": "fade-in 0.3s ease-out",
        "slide-in": "slide-in 0.3s ease-out",
        "pulse-soft": "pulse-soft 2s ease-in-out infinite",
        "gradient-animation": "gradient-animation 6s ease infinite",
        "float": "float 3s ease-in-out infinite",
        "glow-pulse": "glow-pulse 3s infinite ease-in-out",
        "gentle-bounce": "gentle-bounce 3s infinite ease-in-out",
        "glow-shadow": "glow-shadow 3s infinite ease-in-out",
        "pulse-slow": "pulse-slow 3s infinite ease-in-out",
        "rotate-left": "rotate-left 5s infinite ease-in-out",
        "rotate-right": "rotate-right 5s infinite ease-in-out",
        'scanline': 'scanline 8s linear infinite',
        'grid-move': 'gridMove 20s linear infinite',
        'border-trace': 'borderTrace 4s linear infinite',
        'mesh-drift': 'meshDrift 20s ease-in-out infinite alternate',
      },
    },
  },
  plugins: [animate, daisyui],
  // Um tema só (claro). O desenho do app vive em src/styles/op-light.css.
  daisyui: {
    themes: ["light"],
  },
}
