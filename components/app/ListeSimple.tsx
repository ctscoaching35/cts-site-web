import Link from 'next/link';
import clsx from 'clsx';
import { Carte } from './Ui';
import type { LigneDUnMot } from '@/lib/app/motsDesCoaches';
import { attendLeCoach } from '@/lib/app/unMot';

// « MES ATHLÈTES » SOUS LA 9.x (décision 241 du coach, 25/11/2026, moment 3) : une ligne par coaché, son nom et un seul mot à droite. Le nom ouvre toujours la page de l'athlète, le mot ouvre son geste (la
// page, à l'ancre du formulaire à remplir, ou l'endroit du point : Nolio, sa demande…) ; quand le geste est sur sa page, toute la ligne y mène. Les mots : lib/app/unMot.ts ; la liste garde l'ordre de Nolio (le prénom).
const TONS = {
  ko: 'bg-blanc border border-danger text-danger', warn: 'bg-ambre-fond text-ambre-texte', ok: 'bg-sauge text-vert-fonce', neutre: 'bg-indigo/[0.05] text-gris',
} as const;

export default function ListeSimple({ lignes }: { lignes: LigneDUnMot[] }) {
  if (!lignes.length) return <Carte className="!p-5"><p className="text-sm text-gris">Aucun coaché pour l’instant.</p></Carte>;
  return (
    <Carte className="!p-0 overflow-hidden">
      <ul className="divide-y divide-indigo/[0.07]">
        {lignes.map((ligne) => {
          // Le coach (27/11/2026) : à côté du nom, la saison de fond ou la prochaine course ; au bout de la ligne, seulement ce qui l'attend en priorité, sinon « Rien à faire pour le moment ». Le reste est sur sa page.
          const l: LigneDUnMot = attendLeCoach(ligne.un) ? ligne : { ...ligne, un: { ...ligne.un, mot: 'Rien à faire pour le moment', ton: 'neutre', href: `/app/coach/athlete/${ligne.id}`, externe: false } };
          const puce = 'whitespace-nowrap rounded-full border border-indigo/15 px-2 py-0.5 text-t-note font-semibold text-gris';
          const nom = (
            <span className="min-w-0 flex-auto flex flex-wrap items-center gap-x-2 gap-y-1 text-t-fort font-bold text-indigo">
              {l.nom}
              {l.tag && <span className={puce}>{l.tag}</span>}
              {l.aLaMain && <span className={puce}>à la main</span>}
            </span>
          );
          const mot = <span className={clsx('shrink-0 text-t-detail font-bold px-3 py-1.5 rounded-full', TONS[l.un.ton])}>{l.un.mot}</span>;
          const fleche = <span aria-hidden className="text-gris">›</span>;
          const contenu = <>{nom}{mot}{fleche}</>;
          // Sur téléphone, un nom long ne passe plus sous le mot : le mot va à la ligne (vu le 03/12/2026).
          const classe = 'flex flex-wrap sm:flex-nowrap items-center gap-x-3 gap-y-1 min-h-14 px-4 py-2 hover:bg-creme';
          // Quand le geste est ailleurs que sur sa page (Nolio, sa demande, un nouvel objectif), le nom ouvre sa page et le mot seul mène au geste ; sans cela, sa page ne s'ouvrait plus (vu en ligne le 26/11/2026).
          const page = `/app/coach/athlete/${l.id}`;
          if (!l.un.href.startsWith(page)) {
            const classeDuMot = 'shrink-0 min-h-11 flex items-center';
            return (
              <li key={l.id} className={classe}>
                <Link href={page} className="min-w-0 flex-auto min-h-11 flex items-center">{nom}</Link>
                {l.un.externe ? <a href={l.un.href} target="_blank" rel="noopener" className={classeDuMot}>{mot}</a> : <Link href={l.un.href} className={classeDuMot}>{mot}</Link>}
                {fleche}
              </li>
            );
          }
          return (
            <li key={l.id}>
              {l.un.externe ? <a href={l.un.href} target="_blank" rel="noopener" className={classe}>{contenu}</a> : <Link href={l.un.href} className={classe}>{contenu}</Link>}
            </li>
          );
        })}
      </ul>
    </Carte>
  );
}
