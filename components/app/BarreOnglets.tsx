'use client';

import Link from 'next/link';
import clsx from 'clsx';
import { useEffect } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { PARAMETRES_DEMONSTRATION } from '@/lib/app/demonstrationPorte';
import { CHEMIN_ONGLET, ORDRE_PAYANT, ordreDesOnglets, ongletAllume, TITRE_ONGLET, type CleOnglet } from '@/lib/app/ongletsApp';

// Une seule app, deux jeux d'onglets (refonte de l'app payante, décisions du coach du 16/11/2026 ; lib/app/ongletsApp.ts) :
// visiteur et compte gratuit, Accueil, Courses, Profil, Bibliothèque ; acheteur et coaché, Accueil, Plan, Courses, Profil,
// Bibliothèque. « Données » (dans Plan) et « Compte » (les initiales de l'en-tête) ne sont plus des onglets. En bas sur
// téléphone, comme une app. Lot 1 : le coaché a les quatre mêmes onglets. À partir de 1024 px (retour du coach du
// 01/12/2026), une barre de site en haut à la place : le logo, les onglets, le compte ou « Me connecter ».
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

export default function BarreOnglets({ gratuit = false, coache = false, avecPlan = false, visiteur = false, initiale = '' }: {
  gratuit?: boolean; coache?: boolean;
  // Un plan acheté : l'onglet « Plan » en plus.
  avecPlan?: boolean;
  // Sans compte : « Me connecter » en haut à droite sur ordinateur. initiale : celle de l'adresse du compte, si on l'a.
  visiteur?: boolean; initiale?: string;
}) {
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
  const liste = avecPlan ? ORDRE_PAYANT : ordreDesOnglets(gratuit, coache || ['coache', 'main', 'sansobjectif'].some((cle) => params.get(cle) === '1'));
  // La barre « flottante indigo » (lot 2, maquette v5, variante 1) : l'onglet ouvert en pastille menthe. Sa hauteur totale
  // est --barre-app (app/globals.css) : la page garde cette place en bas, la fiche ouverte s'arrête au-dessus.
  const quatre = liste.length === 4;
  // La démonstration : ?compte=1 ou vide montre un compte gratuit.
  const sansCompte = visiteur && !['1', 'vide'].includes(params.get('compte') ?? '');
  return (
    <>
    <nav
      data-nav-ordi
      aria-label="Navigation de l’app"
      className="hidden lg:block fixed top-0 inset-x-0 z-30 h-[68px] bg-indigo border-b border-white/10"
    >
      <div className="mx-auto max-w-[1200px] h-full px-8 flex items-center gap-8">
        <Link href={`/app${suite}`} aria-label="CTS, accueil" className="flex items-center justify-center w-11 h-11 rounded-full bg-sand shrink-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/app/logo.png" alt="" width={36} height={35} />
        </Link>
        <ul className="flex items-center gap-1">
          {liste.map((cle) => {
            const ouvert = ongletAllume(cle, chemin, gratuit, depuisUneFiche);
            return (
              <li key={cle}>
                <Link
                  href={`${CHEMIN_ONGLET[cle]}${suite}`}
                  aria-current={ouvert ? 'page' : undefined}
                  className={clsx('flex items-center min-h-11 px-4 rounded-full text-t-texte transition-colors',
                    ouvert ? 'bg-menthe text-indigo font-extrabold' : 'text-sur-indigo font-semibold hover:bg-white/10')}
                >
                  {TITRE_ONGLET[cle]}
                </Link>
              </li>
            );
          })}
        </ul>
        {sansCompte ? (
          <Link href="/app/me-connecter" aria-current={chemin === '/app/me-connecter' ? 'page' : undefined}
            className="ml-auto flex items-center min-h-11 px-4 rounded-full border border-white/60 text-white text-t-detail font-bold hover:bg-white/10">
            Me connecter
          </Link>
        ) : (
          <Link href={`/app/compte${suite}`} aria-current={chemin === '/app/compte' ? 'page' : undefined}
            className={clsx('ml-auto flex items-center gap-2.5 min-h-11 pl-1.5 pr-4 rounded-full border text-white text-t-detail font-bold',
              chemin === '/app/compte' ? 'border-menthe bg-white/10' : 'border-white/40 hover:bg-white/10')}>
            <span className="flex items-center justify-center w-8 h-8 rounded-full bg-sand text-teal text-t-note font-extrabold" aria-hidden>
              {initiale || <svg viewBox="0 0 24 24" className="w-[18px] h-[18px]">{ICONES.profil}</svg>}
            </span>
            Mon compte
          </Link>
        )}
      </div>
    </nav>
    <nav
      data-barre-app
      aria-label="Navigation de l’app"
      className="lg:hidden pointer-events-none fixed bottom-0 inset-x-0 z-20 pt-3 pb-[calc(10px+env(safe-area-inset-bottom,0px))] bg-gradient-to-b from-sand/0 to-sand to-60%"
      // Une marge sur les côtés : les coins arrondis de l'iPhone coupaient le « A » d'« Aujourd'hui »
      // (retour du coach du 07/10/2026).
      style={{ paddingLeft: 'max(12px, env(safe-area-inset-left))', paddingRight: 'max(12px, env(safe-area-inset-right))' }}
    >
      {/* Cinq onglets (l'acheteur) : chacun la largeur de son nom, pour que « Bibliothèque » tienne sur un petit écran. */}
      <ul className={clsx('pointer-events-auto mx-auto max-w-md gap-0.5 p-[5px] rounded-bandeau bg-indigo shadow-fenetre',
        quatre ? 'grid grid-cols-4' : 'flex')}>
        {liste.map((cle) => {
          const ouvert = ongletAllume(cle, chemin, gratuit, depuisUneFiche);
          return (
            <li key={cle} className={clsx('min-w-0', !quatre && 'flex-auto')}>
              <Link
                href={`${CHEMIN_ONGLET[cle]}${suite}`}
                aria-current={ouvert ? 'page' : undefined}
                className={clsx(
                  'flex flex-col items-center justify-center gap-[3px] h-[54px] px-0.5 rounded-carte tracking-tight whitespace-nowrap transition-colors',
                  quatre ? 'text-t-micro' : 'text-t-micro',
                  ouvert ? 'bg-menthe text-indigo font-extrabold' : 'text-sur-indigo-discret font-semibold hover:text-white'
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
    </>
  );
}
