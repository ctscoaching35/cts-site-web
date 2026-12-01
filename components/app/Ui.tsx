import clsx from 'clsx';
import { ECRIRE_A_CTS } from '@/lib/app/contact';

// Rayons, bords et ombres : ceux de la trame (docs/TRAME_VISUELLE.md ; les jetons sont dans habillage/habillage.module.css).
// Les pièces de la refonte de l'app (CTS_NOLIO_CADRAGE.md dans le dépôt du moteur, AP1 à AP4 ; maquettes validées
// par le coach le 19/10/2026) : une carte blanche aux coins arrondis, une carte sombre, un surtitre.

export function Carte({ children, className, id }: { children: React.ReactNode; className?: string; id?: string }) {
  return (
    <section id={id} className={clsx('bg-blanc rounded-carte border border-bord p-[var(--dans)] shadow-relief', className)}>
      {children}
    </section>
  );
}

export function CarteSombre({ children, className }: { children: React.ReactNode; className?: string }) {
  return <section className={clsx('bg-indigo text-blanc rounded-carte p-5', className)}>{children}</section>;
}

export function Surtitre({ children, ton = 'teal', as: Balise = 'h2' }: {
  children: React.ReactNode; ton?: 'teal' | 'clair' | 'ocre' | 'gris'; as?: 'h2' | 'h3' | 'div';
}) {
  const couleur = { teal: 'text-vert', clair: 'text-menthe', ocre: 'text-ambre-texte', gris: 'text-gris' }[ton];
  return <Balise className={clsx('text-t-sur font-bold tracking-[0.14em] uppercase', couleur)}>{children}</Balise>;
}

// Une pastille de date, « 22 / NOV. ».
export function PastilleDate({ iso, sombre = false }: { iso: string; sombre?: boolean }) {
  const d = new Date(`${iso}T12:00:00Z`);
  const mois = d.toLocaleDateString('fr-FR', { month: 'short', timeZone: 'UTC' }).replace('.', '').toUpperCase();
  return (
    <span className={clsx('w-11 h-11 rounded-bouton flex flex-col items-center justify-center shrink-0',
      sombre ? 'bg-verre text-blanc' : 'bg-sauge text-vert-fonce')}>
      <span className="text-t-fort font-extrabold leading-none">{d.getUTCDate()}</span>
      <span className="text-t-micro font-bold tracking-[0.06em]">{mois}.</span>
    </span>
  );
}

// Q4 (décision coach du 05/11/2026 au soir, « A ») : un seul bouton principal dans l'app, le rectangle vert arrondi, sans
// majuscules (avant, trois : le bouton carré du site en capitales, ce rectangle, la pilule blanche) ; un bouton
// secondaire bordé ; un champ arrondi. Toutes les cibles font 44 px de haut au moins (C1).
export const BOUTON = 'inline-flex items-center justify-center min-h-12 px-5 rounded-bouton bg-vert text-blanc text-t-texte font-bold text-center disabled:opacity-50';
export const BOUTON_SECONDAIRE = 'inline-flex items-center justify-center min-h-11 px-4 rounded-bouton border border-indigo/25 bg-blanc text-indigo text-t-texte font-bold text-center disabled:opacity-50';
// Un geste qui efface ou retire (supprimer son compte, retirer son accord, effacer sa stratégie ou ses repères).
export const BOUTON_DANGER = 'inline-flex items-center justify-center min-h-11 px-4 rounded-bouton border border-danger bg-blanc text-danger text-t-texte font-bold text-center disabled:opacity-50';
export const CHAMP = 'w-full min-h-11 rounded-champ border-[1.5px] border-bord-champ bg-blanc px-3 text-t-champ text-indigo outline-none focus:border-vert focus:shadow-halo';
// Un lien d'une ligne, « Donner mon accord › » : 44 px de haut.
export const LIEN = 'inline-flex items-center min-h-11 text-t-detail font-bold text-vert';
// Le titre d'une page de l'app.
export const TITRE = 'text-t-page font-extrabold text-indigo tracking-tight leading-tight';

// Le lien vers CTS (Q5, lib/app/contact.ts), « Écris-nous › », 44 px de haut.
export function EcrisNous({ texte = 'Écris-nous ›' }: { texte?: string }) {
  return <a href={ECRIRE_A_CTS} className={LIEN}>{texte}</a>;
}
