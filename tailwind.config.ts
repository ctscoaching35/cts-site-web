import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './app/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    './lib/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      // Les jetons de la trame visuelle de l'app (docs/TRAME_VISUELLE.md ; valeurs dans habillage.module.css, posées sur la page
      // de l'app par `.jetons`) : dans l'app, on écrit `text-gris` ou `rounded-carte`, jamais une valeur.
      colors: {
        // Palette officielle CTS — non négociable
        teal: {
          DEFAULT: '#0C6E5F',
          dark: '#085044',
          light: '#138F7C',
        },
        indigo: {
          DEFAULT: '#2F2D4E',
          dark: '#1F1D38',
          soft: '#3F3D6A',
        },
        sand: {
          DEFAULT: '#F3F7F0',
          dark: '#E8EFE3',
        },
        vert: 'var(--vert)', 'vert-fonce': 'var(--vert-fonce)', menthe: 'var(--menthe)', creme: 'var(--creme)', sauge: 'var(--sauge)',
        'sauge-clair': 'var(--sauge-clair)', blanc: 'var(--blanc)', encre: 'var(--encre)', gris: 'var(--gris)', bord: 'var(--bord)',
        'bord-champ': 'var(--bord-champ)', 'bord-survol': 'var(--bord-survol)', 'indigo-nuit': 'var(--indigo-nuit)', ambre: 'var(--ambre)',
        'ambre-fond': 'var(--ambre-fond)', 'ambre-bord': 'var(--ambre-bord)', 'ambre-texte': 'var(--ambre-texte)', danger: 'var(--danger)',
        'sur-indigo': 'var(--sur-indigo)', 'sur-indigo-discret': 'var(--sur-indigo-discret)', verre: 'var(--verre)', 'verre-bord': 'var(--verre-bord)',
      },
      fontSize: Object.fromEntries(['micro', 'sur', 'note', 'detail', 'texte', 'fort', 'champ', 'chiffre', 'carte', 'bande', 'section', 'page', 'accueil']
        .map((n) => [`t-${n}`, `var(--t-${n})`])),
      borderRadius: { champ: 'var(--rayon-champ)', bouton: 'var(--rayon-bouton)', bloc: 'var(--rayon-bloc)', carte: 'var(--rayon)', bandeau: 'var(--rayon-bandeau)' },
      boxShadow: { relief: 'var(--relief)', 'relief-haut': 'var(--relief-haut)', couleur: 'var(--ombre-couleur)', fenetre: 'var(--ombre-fenetre)', halo: 'var(--halo)' },
      fontFamily: {
        sans: ['var(--font-montserrat)', 'sans-serif'],
        display: ['var(--font-montserrat)', 'sans-serif'],
      },
      letterSpacing: {
        'cts': '0.15em',
        'cts-tight': '0.08em',
      },
      animation: {
        'fade-up': 'fadeUp 0.8s ease-out forwards',
        'fade-in': 'fadeIn 1.2s ease-out forwards',
      },
      keyframes: {
        fadeUp: {
          '0%': { opacity: '0', transform: 'translateY(24px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
      },
      backgroundImage: {
        'grain': "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 400 400' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.5'/%3E%3C/svg%3E\")",
      },
    },
  },
  plugins: [],
};

export default config;
