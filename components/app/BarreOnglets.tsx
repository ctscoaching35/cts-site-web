'use client';

import Link from 'next/link';
import clsx from 'clsx';
import { useEffect } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { PARAMETRES_DEMONSTRATION } from '@/lib/app/demonstrationPorte';
import { CHEMIN_ONGLET, ordreDesOnglets, ongletAllume, TITRE_ONGLET, type CleOnglet } from '@/lib/app/ongletsApp';

// Une seule app, deux jeux d'onglets (refonte de l'app payante, décisions du coach du 16/11/2026 ; lib/app/ongletsApp.ts) :
// visiteur et compte gratuit, Accueil, Courses, Profil, Bibliothèque ; acheteur et coaché, Accueil, Plan, Courses, Profil,
// Bibliothèque. « Données » (dans Plan) et « Compte » (les initiales de l'en-tête) ne sont plus des onglets. En bas sur
// téléphone, comme une app. Lot 1 : le coaché a les quatre mêmes onglets.
const trait = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
const ICONES: Record<CleOnglet, React.ReactNode> = {
  accueil: <><path d="M3 11l9-8 9 8" {...trait} /><path d="M5 10v10h14V10" {...trait} /></>,
  plan: <><rect x="4" y="5" width="16" height="16" rx="2" {...trait} /><path d="M4 10h16M8 3v4M16 3v4" {...trait} /></>,
  courses: <path d="M3 20 9 9l4 6 3-4 5 9z" {...trait} />,
  profil: <><circle cx="12" cy="8" r="4" {...trait} /><path d="M4 21c1.6-4 4.6-6 8-6s6.4 2 8 6" {...trait} /></>,
  bibliotheque: <><path d="M3 5h6a3 3 0 0 1 3 3v12a2 2 0 0 0-2-2H3z" {...trait} /><path d="M21 5h-6a3 3 0 0 0-3 3v12a2 2 0 0 1 2-2h7z" {...trait} /></>,
};

// Pas d'onglets avant d'avoir un plan à lire, ni dans l'espace coach.
const SANS_ONGLETS = ['/app/connexion', '/app/sans-plan', '/app/bienvenue'];

export default function BarreOnglets({ gratuit = false, coache = false }: { gratuit?: boolean; coache?: boolean }) {
  const chemin = usePathname();
  const params = useSearchParams();
  // Les pages vues dans l'app pendant la session : le bouton retour (Retour) revient d'où l'on vient s'il y en a une.
  useEffect(() => {
    try {
      sessionStorage.setItem('cts-pages-vues', String(Number(sessionStorage.getItem('cts-pages-vues') ?? 0) + 1));
    } catch {
      // Sans stockage (navigation privée stricte) : le retour mène à la page parente.
    }
  }, [chemin]);
  if (SANS_ONGLETS.includes(chemin) || chemin.startsWith('/app/coach')) return null;
  // Les onglets gardent le plan, le jour et les états de la démonstration (avant, ils perdaient « à la main », « sans
  // objectif » et les états ; audits du 05/11/2026) ; une adresse réelle n'en a aucun.
  const garde = new URLSearchParams();
  for (const cle of PARAMETRES_DEMONSTRATION) {
    const valeur = params.get(cle);
    if (valeur) garde.set(cle, valeur);
  }
  const requete = garde.toString();
  const suite = requete ? `?${requete}` : '';
  // C5 (audits du 05/11/2026) : un calculateur ouvert depuis une fiche de course (?garder=…) allume Accueil, depuis la
  // bibliothèque, Bibliothèque. L'onglet Plan est allumé sur « Ta préparation » comme sur « Tes données ».
  const depuisUneFiche = Boolean(params.get('garder'));
  // En démonstration, la version coachée se dit par l'adresse (?coache=1, main, sansobjectif).
  const liste = ordreDesOnglets(gratuit, coache || ['coache', 'main', 'sansobjectif'].some((cle) => params.get(cle) === '1'));
  // La barre « flottante indigo » (lot 2, maquette v5, variante 1) : l'onglet ouvert en pastille menthe. Sa hauteur totale
  // est --barre-app (app/globals.css) : la page garde cette place en bas, la fiche ouverte s'arrête au-dessus.
  const quatre = liste.length === 4;
  return (
    <nav
      data-barre-app
      aria-label="Navigation de l’app"
      className="pointer-events-none fixed bottom-0 inset-x-0 z-20 pt-3 pb-[calc(10px+env(safe-area-inset-bottom,0px))] bg-gradient-to-b from-sand/0 to-sand to-60%"
      // Une marge sur les côtés : les coins arrondis de l'iPhone coupaient le « A » d'« Aujourd'hui »
      // (retour du coach du 07/10/2026).
      style={{ paddingLeft: 'max(12px, env(safe-area-inset-left))', paddingRight: 'max(12px, env(safe-area-inset-right))' }}
    >
      {/* Cinq onglets (l'acheteur) : chacun la largeur de son nom, pour que « Bibliothèque » tienne sur un petit écran. */}
      <ul className={clsx('pointer-events-auto mx-auto max-w-md gap-0.5 p-[5px] rounded-[26px] bg-indigo shadow-[0_16px_30px_-14px_rgba(33,31,56,0.8)]',
        quatre ? 'grid grid-cols-4' : 'flex')}>
        {liste.map((cle) => {
          const ouvert = ongletAllume(cle, chemin, gratuit, depuisUneFiche);
          return (
            <li key={cle} className={clsx('min-w-0', !quatre && 'flex-auto')}>
              <Link
                href={`${CHEMIN_ONGLET[cle]}${suite}`}
                aria-current={ouvert ? 'page' : undefined}
                className={clsx(
                  'flex flex-col items-center justify-center gap-[3px] h-[54px] px-0.5 rounded-[21px] tracking-tight whitespace-nowrap transition-colors',
                  quatre ? 'text-[0.656rem]' : 'text-[0.625rem]',
                  ouvert ? 'bg-[#8FD1C3] text-indigo font-extrabold' : 'text-[#C2C0D8] font-semibold hover:text-white'
                )}
              >
                <svg viewBox="0 0 24 24" className="w-[23px] h-[23px]" aria-hidden>
                  {ICONES[cle]}
                </svg>
                {TITRE_ONGLET[cle]}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
