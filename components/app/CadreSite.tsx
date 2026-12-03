'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Retour from './Retour';
import clsx from 'clsx';
import s from './habillage/habillage.module.css';

// Une page du site ouverte dans l'app (une fiche, un calculateur, un document), sous la barre d'onglets (décision
// coach du 19/10/2026 : « tout reste dans l'app ») : sans l'en-tête ni le pied du site ; ses liens restent dans l'app
// (une fiche, un calculateur, un document s'ouvrent à leur place dans l'app), un lien vers un autre site s'ouvre
// dans un nouvel onglet.
const DOCUMENTS = ['cgv', 'confidentialite', 'mentions-legales'];

// La peau de l'app (public/app/peau-calculateur.css) : les calculateurs prennent la trame (docs/TRAME_VISUELLE.md) sans
// que le HTML ni le JavaScript de la page du site changent. Les jetons de la trame sont lus ici, dans la feuille de
// l'habillage (une seule source), et copiés dans la page du cadre, avec le motif des courbes de niveau.
const JETONS_PEAU = [
  'indigo', 'vert', 'vert-fonce', 'menthe', 'creme', 'sauge', 'sauge-clair', 'blanc', 'encre', 'gris', 'bord', 'bord-champ',
  'ambre-fond', 'ambre-bord', 'ambre-texte', 'sur-indigo', 'sur-indigo-discret', 'verre', 'verre-bord',
  'rayon-champ', 'rayon-bouton', 'rayon-bloc', 'rayon', 'rayon-bandeau', 'relief', 'ombre-couleur', 'halo', 'pas', 'marge', 'dans',
  't-micro', 't-sur', 't-note', 't-detail', 't-texte', 't-fort', 't-champ', 't-chiffre', 't-carte', 't-bande', 't-section', 't-page', 't-accueil',
];

export function versApp(chemin: string, requete = ''): string {
  const morceaux = chemin.replace(/\/+$/, '').split('/').filter(Boolean);
  if (morceaux[0] === 'bibliotheque') return morceaux[1] ? `/app/bibliotheque/${morceaux[1]}` : '/app/bibliotheque';
  if (morceaux[0] === 'calculateurs') return '/app/bibliotheque';
  if (morceaux[0]?.startsWith('calculateur')) return `/app/calculateurs/${morceaux[0]}${requete}`;
  if (morceaux[0] && DOCUMENTS.includes(morceaux[0])) return `/app/document/${morceaux[0]}`;
  if (morceaux[0] === 'app') return `${chemin}${requete}`;
  return '/app';
}

// garder : le calculateur de nutrition ouvert depuis une fiche de course (décision coach du 20/10/2026) ; son bouton
// « Garder ma stratégie » envoie ses réponses et ses repères au cadre, qui les range puis revient à la fiche.
// masquer : ce que la page du site montre en plus, à cacher dans l'app (C31 : le surtitre « Calculateur gratuit » d'un
// calculateur, écrit pour les visiteurs du site).
export default function CadreSite({ src, titre, retour, garder, masquer = '', peau = false }: {
  src: string; titre: string; retour: { href: string; libelle: string }; peau?: boolean;
  garder?: (donnees: unknown) => Promise<{ ok: boolean; message: string }>; masquer?: string;
}) {
  const router = useRouter();
  const cadre = useRef<HTMLIFrameElement>(null);
  const jetons = useRef<HTMLSpanElement>(null);
  const tete = useRef<HTMLDivElement>(null);
  const [message, setMessage] = useState<string | null>(null);
  // Avec la peau, la page du cadre ne s'affiche qu'une fois sa feuille chargée (pas d'éclair de l'ancien habillage).
  const [pret, setPret] = useState(!peau);
  const copierJetons = () => {
    const doc = cadre.current?.contentDocument;
    if (!peau || !doc || !jetons.current || !tete.current) return;
    const lus = getComputedStyle(jetons.current);
    for (const n of JETONS_PEAU) doc.documentElement.style.setProperty(`--${n}`, lus.getPropertyValue(`--${n}`).trim());
    doc.documentElement.style.setProperty('--courbes', getComputedStyle(tete.current).backgroundImage);
  };
  useEffect(() => {
    if (!peau) return;
    window.addEventListener('resize', copierJetons);
    return () => window.removeEventListener('resize', copierJetons);
  });
  useEffect(() => {
    if (!garder) return;
    const recevoir = async (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.source !== cadre.current?.contentWindow) return;
      if ((e.data as { type?: unknown } | null)?.type !== 'cts-strategie') return;
      setMessage('Enregistrement…');
      const r = await garder(e.data).catch(() => ({ ok: false, message: 'L’enregistrement n’a pas abouti. Réessaie dans un moment.' }));
      if (r.ok) router.push(retour.href);
      else setMessage(r.message);
    };
    window.addEventListener('message', recevoir);
    return () => window.removeEventListener('message', recevoir);
  }, [garder, retour.href, router]);
  const brancher = () => {
    const doc = cadre.current?.contentDocument;
    if (!doc || doc.getElementById('cts-dans-l-app')) return;
    const style = doc.createElement('style');
    style.id = 'cts-dans-l-app';
    style.textContent = `header, footer${masquer ? `, ${masquer}` : ''} { display: none !important; }`;
    doc.head.appendChild(style);
    if (peau) {
      copierJetons();
      const lien = doc.createElement('link');
      lien.rel = 'stylesheet';
      lien.href = '/app/peau-calculateur.css';
      lien.onload = lien.onerror = () => setPret(true);
      doc.head.appendChild(lien);
      setTimeout(() => setPret(true), 1500);
    }
    doc.addEventListener('click', (e) => {
      const a = (e.target as Element | null)?.closest?.('a');
      const href = a?.getAttribute('href') ?? '';
      if (!a || !href || href.startsWith('#')) return;
      let url: URL;
      try {
        url = new URL(href, doc.location.href);
      } catch {
        return;
      }
      e.preventDefault();
      const duSite = url.origin === window.location.origin || /(^|\.)cts-coaching\.com$/.test(url.hostname);
      if (!duSite) {
        window.open(url.href, '_blank', 'noopener');
        return;
      }
      router.push(versApp(url.pathname, url.search));
    });
  };
  // Un cadre déjà chargé avant que la page prenne la main (depuis le cache) : son chargement est passé, on se branche.
  useEffect(() => {
    if (cadre.current?.contentDocument?.readyState === 'complete') brancher();
  });
  // Le cadre occupe l'écran jusqu'à la barre d'onglets (--barre-app, BarreOnglets).
  return (
    <div className="fixed inset-x-0 top-0 lg:top-[var(--barre-haut,0px)] bottom-[var(--barre-app)] z-10 flex flex-col bg-sand">
      {/* Le même bandeau que les autres pages, resserré. */}
      <span ref={jetons} className={s.racine} hidden />
      <div ref={tete} className={clsx(s.cadreTete, s.contours)}>
        <div className="mx-auto max-w-2xl lg:max-w-[1200px] h-16 px-3 lg:px-8 flex items-center gap-3">
          {/* Le retour de la trame (le même que dans un bandeau). Avec la peau, le titre est dans le bandeau de la page : on ne le redit pas. */}
          <Retour href={retour.href} libelle={retour.libelle} className={clsx(s.lienClair, s.press)} />
          {!peau && <span className="text-t-texte font-extrabold text-blanc truncate">{titre}</span>}
        </div>
        {message && <p role="status" className="mx-auto max-w-2xl lg:max-w-[1200px] px-4 lg:px-8 pb-2 text-sm font-semibold text-white">{message}</p>}
      </div>
      <iframe ref={cadre} src={src} title={titre} onLoad={brancher} className="flex-1 w-full border-0 bg-white"
        style={pret ? undefined : { opacity: 0 }} />
    </div>
  );
}
