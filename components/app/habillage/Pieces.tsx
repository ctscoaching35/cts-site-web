/**
 * Les pièces de l'habillage (lot 1 de l'app, maquette validée par le coach le 30/11/2026), réutilisables par les lots
 * suivants : pictogrammes, logo seul, bandeau, étiquettes, silhouette d'un profil réel, frise des douze mois. Sans état :
 * servent au serveur comme au navigateur.
 */
import Link from 'next/link';
import clsx from 'clsx';
import s from './habillage.module.css';
import { couleurEtat, libelleEtat, type Etat } from '@/lib/app/saison';

export const PICTOS = {
  drapeau: <><path d="M6 21V4" /><path d="M6 5h11l-2.5 3.5L17 12H6" /></>,
  cadenas: <><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>,
  coche: <path d="M5 12l4 4L19 7" />,
  agenda: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></>,
  chevron: <path d="M9 6l6 6-6 6" />,
  bas: <path d="M6 9l6 6 6-6" />,
  fleche: <path d="M5 12h14M13 6l6 6-6 6" />,
  plus: <path d="M12 5v14M5 12h14" />,
  croix: <path d="M6 6l12 12M18 6L6 18" />,
  lien: <><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" /><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></>,
  fiche: <path d="M3 20 9 9l4 6 3-4 5 9z" />,
  nutrition: <><path d="M8 3h8l-1 5a5 5 0 0 1 2 4v7a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2v-7a5 5 0 0 1 2-4z" /><path d="M7 14h10" /></>,
  test: <path d="M4 14h3l2-6 3 10 2-6 2 3h4" />,
  livre: <><path d="M3 5h6a3 3 0 0 1 3 3v12a2 2 0 0 0-2-2H3z" /><path d="M21 5h-6a3 3 0 0 0-3 3v12a2 2 0 0 1 2-2h7z" /></>,
  pouls: <path d="M4 14h3l2-6 3 10 2-6 2 3h4" />,
  descente: <><path d="M3 6l17 12M3 19h18" /><path d="M20 13v5h-5" /></>,
  cotes: <path d="M2 18C6 18 7 9 11 9s4 6 7 5 2-6 4-6" />,
  plat: <path d="M3 15h18M3 19h18" />,
  zones: <path d="M4 19V11M9 19V7M14 19V13M19 19V5" />,
  haltere: <path d="M6 8v8M3 10v4M18 8v8M21 10v4M6 12h12" />,
  lune: <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" />,
  sac: <><path d="M7 9a5 5 0 0 1 10 0v10a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2z" /><path d="M10 5V4a2 2 0 0 1 4 0v1M9 14h6" /></>,
  loupe: <><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></>,
  eclair: <path d="M13 3 5 14h6l-1 7 8-11h-6z" />,
  objectif: <><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="3" /></>,
} as const;

export function Ic({ p, taille = 's' }: { p: keyof typeof PICTOS; taille?: 'm' | 's' | 'xs' }) {
  return <svg className={clsx(s.ic, taille === 's' && s.s, taille === 'xs' && s.xs)} viewBox="0 0 24 24" aria-hidden="true">{PICTOS[p]}</svg>;
}

// Le logo seul (décision du coach du 30/11/2026) : plus de nom écrit à côté.
export function LogoPuce({ href }: { href: string }) {
  return (
    <Link href={href} className={s.logoPuce} aria-label="CTS, accueil">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/app/logo.png" alt="" width={44} height={43} />
    </Link>
  );
}

export function Pastille({ initiales, href }: { initiales: string; href: string }) {
  return <Link href={href} className={s.avatar} aria-label="Ton compte">{initiales}</Link>;
}

// Où en est la fiche d'une course (maquette v5). La fiche est une option, jamais un manque (coach, 06/12/2026) : sans fiche, une pastille
// neutre « Créer la fiche » ; sur un objectif (`mise`), la même, mise en avant. Plus d'orange ni de « à compléter ».
export function RepereFiche({ prete, mise = false }: { prete: boolean; mise?: boolean }) {
  if (prete) return <span className={clsx(s.rep, s.ok)}><Ic p="coche" taille="xs" />Fiche prête</span>;
  return <span className={clsx(s.rep, mise ? s.mise : s.neutre)}><Ic p="fiche" taille="xs" />{mise ? 'Créer ma fiche ›' : 'Créer la fiche'}</span>;
}

export function PastilleEtat({ etat }: { etat: Etat }) {
  return (
    <span className={s.pill}>
      {etat === 'dossard' ? <span style={{ color: couleurEtat(etat), display: 'flex' }}><Ic p="coche" taille="xs" /></span>
        : <i className={s.dot} style={{ background: couleurEtat(etat) }} />}
      {libelleEtat(etat)}
    </span>
  );
}

// La silhouette d'une trace réelle (lib/app/saison.ts, silhouette) : rien n'est dessiné sans trace.
export function Silhouette({ hauteurs, w, h, clair = false }: { hauteurs: number[]; w: number; h: number; clair?: boolean }) {
  const d = hauteurs.map((y, i) => `${i ? 'L' : 'M'}${Math.round((i / (hauteurs.length - 1)) * w * 10) / 10} ${Math.round((h - 3 - y * (h - 13)) * 10) / 10}`).join('');
  return (
    <svg className={clsx(s.profil, clair && s.clair)} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
      <path className={s.aire} d={`${d}V${h}H0z`} />
      <path className={s.trait} d={d} />
    </svg>
  );
}

// Une photo de l'app, en entier et à ses proportions (3:2) : jamais recadrée (retour du coach du 01/12/2026).
// detail : la photo de détail entre deux sections (« Le corps des pages », 03/12/2026) : entière sur téléphone, en bande plus basse sur
// ordinateur, le sujet gardé entier (cadrage vérifié à l'œil pour « chaussures » ; toute autre photo se vérifie avant).
export function Photo({ fichier, alt, legende, detail = false }: { fichier: 'sommet' | 'vallee' | 'chaussures'; alt: string; legende?: string; detail?: boolean }) {
  return (
    <figure className={clsx(s.photo, detail && s.detail)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/app/${fichier}.jpg`} alt={alt} width={1200} height={801} loading="lazy" />
      {legende && <figcaption>{legende}</figcaption>}
    </figure>
  );
}
