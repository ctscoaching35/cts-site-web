import Link from 'next/link';
import clsx from 'clsx';
import { Carte } from './Ui';
import { TitreSection } from './habillage/Briques';
import h from './habillage/habillage.module.css';
import { BOUTON_POINT, Geste, Regle } from './PointsCoach';
import type { Point } from '@/lib/app/espaceParAthlete';
import { TEXTES_PAGE_ATHLETE, type LigneAFaire } from '@/lib/app/pageAthleteSimple';
import { motsDuCoach } from '@/lib/app/motsDuCoach';

// « À FAIRE POUR LUI » (les points d'un athlète), EN HAUT DE LA PAGE D'UN ATHLÈTE, SOUS LA 9.x SEULEMENT (décision 220 du coach, 24/11/2026 : la page de l'athlète est courte, ses alertes et ce qui est à
// faire pour lui d'abord ; lib/app/pageAthleteSimple.ts, aFairePourLui). Les mêmes points que « À faire » de « Mes athlètes » (components/app/AFaire.tsx : le même geste, le même
// « Réglé » de PointsCoach.tsx, une ligne par point), puis les étapes de « Son entrée » que le coach fait lui-même (son compte Nolio à associer, son accord à cocher, son objectif
// à démarrer) : elles n'ont pas de « Réglé », elles se cochent d'elles-mêmes. Pas de pastille de couleur par ligne : tout ce qui est ici est à faire. Sous la 8.x, la page garde son bloc
// d'avant. accordRecu : « Accord reçu », le geste de l'accord de lecture, quand son compte Nolio est associé.
// Les phrases des étapes de l'entrée (le rappel du départ) se lisent en mots du coach, sans « Hooper » (lib/app/motsDuCoach.ts, décision 220 du coach, 24/11/2026) : ce composant est celui de la 9.x.
// attend : sa ligne de « Mes athlètes » demande un geste (un manque sur sa carte, un objectif à lancer…) : sans ligne ici, rien ne s'affiche, jamais « Rien à faire » (relecture du 25/11/2026).
// PAGE ÉPURÉE (03/12/2026, plan validé par le coach : « Oui, avec A ») : la seule zone ambre de la page. Ses points d'aujourd'hui, puis « À contacter » (lib/app/identiteAthlete.ts,
// signauxAContacter) et « À compléter » (champsManquants, chaque libellé mène à sa ligne de « Ce qui fait tourner le moteur ») ; rien du tout s'il n'y a rien.
export type ChampDuDossier = { cle: string; libelle: string; ancre: string };
export default function PointsPourLui({ lignes, accordRecu, contacter = [], manques = [], titre }: {
  titre?: string;
  lignes: LigneAFaire[]; accordRecu?: () => Promise<void>; contacter?: { cle: string; texte: string }[]; manques?: ChampDuDossier[];
}) {
  const t = { ...TEXTES_PAGE_ATHLETE, ...(titre ? { aFaire: titre } : {}) };
  const enMots = motsDuCoach(true).enMots;
  const n = lignes.length;
  const ligne = 'flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 py-3 border-t first:border-t-0 border-indigo/[0.07] scroll-mt-6';
  const geste = `${BOUTON_POINT} bg-blanc text-indigo border border-indigo/20 hover:bg-creme`;
  if (n + contacter.length + manques.length === 0) return null;
  return (
    <section className={h.groupe}>
    {/* Trame, famille 3 : le titre de la section porte le nombre de points ; la carte ne le redit pas. */}
    <TitreSection titre={t.aFaire} droite={n > 0 ? <span className={h.mq}>{n}</span> : null} />
    <Carte id="a-faire" className="!p-5 !py-2 scroll-mt-6 !bg-ambre-fond !border-ambre-bord">
      {contacter.length > 0 && (
        <p className={clsx(ligne, 'text-sm font-semibold text-indigo')}>{t.aContacter} : {contacter.map((x) => x.texte).join(' · ')}</p>
      )}
      {manques.length > 0 && (
        <div className="py-3 border-t first:border-t-0 border-indigo/[0.07]">
          <p className="text-sm font-semibold text-indigo">{t.aRemplir}</p>
          <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
            {manques.map((m) => <li key={m.cle}><a href={`#${m.ancre}`} className="text-sm font-bold text-indigo underline underline-offset-[3px]">{m.libelle}</a></li>)}
          </ul>
        </div>
      )}
      {n > 0 && (
        <ul className={clsx(contacter.length + manques.length > 0 && 'border-t border-indigo/[0.07]')}>
          {lignes.map((l) => (l.type === 'point' ? (
            <li key={l.point.cle} className={ligne}>
              <p className="min-w-0 flex-[1_1_300px] text-sm text-gris leading-snug">
                <span className="font-semibold text-indigo">{l.point.texte.charAt(0).toUpperCase()}{l.point.texte.slice(1)}</span>
                {l.point.sous && <span className="block mt-0.5 text-xs text-gris">{l.point.sous}</span>}
              </p>
              {!l.point.sansGeste && (
                <div className="flex items-center gap-2">
                  <Geste r={l.point} />
                  <Regle cles={[l.point.cle]} />
                </div>
              )}
            </li>
          ) : l.type === 'test' ? (
            // Un test que la v1 a écrit : son résultat est à saisir (lib/app/testsASaisir.ts) ; le geste mène à sa partie de la carte « Ce que j'ai besoin de savoir ».
            <li key={`test:${l.test.cle}`} className={ligne}>
              <p className="min-w-0 flex-[1_1_300px] text-sm text-gris leading-snug"><span className="font-semibold text-indigo">{l.test.texte}</span></p>
              <a href={l.test.href} className={geste}>{l.test.geste === 'test_vc' ? t.saisirTest : t.modifierReperes}</a>
            </li>
          ) : l.type === 'alerte' ? (
            // L'alerte du moteur sur un objectif qui n'a pas démarré (entrée 234, lib/app/alerteCoach.ts) : ses phrases, puis « Modifier l'objectif ».
            <li key={`alerte:${l.alerte.planId}`} className={ligne}>
              <p className="min-w-0 flex-[1_1_300px] text-sm text-gris leading-snug">
                <span className="font-semibold text-indigo">{l.alerte.nom}</span>
                {l.alerte.phrases.map((ph) => <span key={ph} className="block mt-0.5 text-xs text-gris">{ph}</span>)}
              </p>
              <Link href={l.alerte.href} className={geste}>{t.gesteObjectif}</Link>
            </li>
          ) : (
            // « son-entree » : l'adresse que « Mes athlètes » donne à « Accord reçu ».
            <li key={`entree:${l.ligne.cle}`} id={l.ligne.cle === 'accord' ? 'son-entree' : undefined} className={ligne}>
              <p className="min-w-0 flex-[1_1_300px] text-sm text-gris leading-snug">
                <span className="font-semibold text-indigo">{l.ligne.texte}</span>
                {l.ligne.sous && <span className="block mt-0.5 text-xs text-gris">{enMots(l.ligne.sous)}</span>}
              </p>
              {l.ligne.bouton === 'accord' && accordRecu && (
                <form action={accordRecu}>
                  <button type="submit" className={geste}>{t.boutonAccord}</button>
                </form>
              )}
              {l.ligne.action && <Link href={l.ligne.action.href} className={geste}>{l.ligne.action.texte}</Link>}
            </li>
          )))}
        </ul>
      )}
    </Carte>
    </section>
  );
}

// « À venir pour lui », dans « Réglages » (9.x) : ce qui arrive (niveau « À venir » : une course A dans Nolio, rien après l'objectif…) a quitté le haut de la
// page. Les mêmes points, le même geste, le même « Réglé » (PointsCoach.tsx) que dans « À faire pour lui » ; rien du tout s'il n'y en a pas.
export function PointsAVenir({ points }: { points: Point[] }) {
  if (points.length === 0) return null;
  return (
    <section id="a-venir" className="py-4 space-y-1">
      <h3 className="text-sm font-bold">{TEXTES_PAGE_ATHLETE.aVenir}</h3>
      <ul>
        {points.map((p) => (
          <li key={p.cle} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 py-3 border-t first:border-t-0 border-indigo/[0.07]">
            <p className="min-w-0 flex-[1_1_300px] text-sm text-gris leading-snug">
              {p.texte.charAt(0).toUpperCase()}{p.texte.slice(1)}
              {p.sous && <span className="block mt-0.5 text-xs text-gris">{p.sous}</span>}
            </p>
            {!p.sansGeste && (
              <div className="flex items-center gap-2">
                <Geste r={p} />
                <Regle cles={[p.cle]} />
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
