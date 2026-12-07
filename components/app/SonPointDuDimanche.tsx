import clsx from 'clsx';
import { Carte } from './Ui';
import { TitreSection } from './habillage/Briques';
import h from './habillage/habillage.module.css';
import { lienNolioAthlete } from '@/lib/app/liensNolio';
import type { PointLu } from '@/lib/app/lectureDuPoint';
import { dateLongue } from '@/lib/app/plan';

// SON POINT DU DIMANCHE, SUR LA PAGE D'UN COACHÉ, EN AUTOMATIQUE COMME À LA MAIN (demande du coach du 26/11/2026 : « je m'appuie dessus pour leur programmation ») : sa dernière réponse des 10 derniers jours, lue dans
// Nolio à l'ouverture de la page. Un arrêt se voit en premier. Textes lus par le coach seul.
const CAUSE = { blessure: 'blessure', maladie: 'maladie', autre: 'autre raison', douleur: 'douleur ou blessure' } as const;
const FEU = { oui: 'oui', pas_encore: 'pas encore' } as const;
const REPRISE = { aucune: 'aucune douleur', un_peu: 'encore un peu de douleur', trop: 'trop de douleur, ne court pas' } as const;

export default function SonPointDuDimanche(props: { point: PointLu | null | 'illisible'; usr: string }) {
  // Trame, famille 3 : le titre de la section au-dessus de la carte, à tiret menthe.
  return <section className={h.groupe}><TitreSection titre="Son point du dimanche" /><LePoint {...props} /></section>;
}

function LePoint({ point, usr }: { point: PointLu | null | 'illisible'; usr: string }) {
  const titre = null;
  if (point === 'illisible') return <Carte id="point-du-dimanche" className="!p-5 space-y-1 scroll-mt-6">{titre}<p className="text-sm text-gris">Nolio ne répond pas : recharge la page dans un instant.</p></Carte>;
  if (!point) return <Carte id="point-du-dimanche" className="!p-5 space-y-1 scroll-mt-6">{titre}<p className="text-sm text-gris">Pas de réponse ces 10 derniers jours.</p></Carte>;
  const r = point.reponses;
  const semaines = r.semaines_arret ? (r.semaines_arret === 5 ? 'plus de 4 semaines' : `${r.semaines_arret} semaine${r.semaines_arret > 1 ? 's' : ''}`) : null;
  const arret = r.arret === 'semaine' ? `toute la semaine${semaines ? `, depuis ${semaines}` : ''}` : r.arret === 'quelques_jours' ? 'quelques jours' : r.arret === 'non' ? 'aucun' : null;
  const lignes: [string, string | null][] = [
    ['Sa semaine', point.note != null ? `${String(point.note).replace('.', ',')}/10` : null],
    ['Jours', r.jours?.length ? r.jours.join(', ') : null],
    ['Séances', r.nb_seances ? String(r.nb_seances) : null],
    ['Sortie longue', r.jour_sl ?? null],
  ];
  return (
    <Carte id="point-du-dimanche" className="!p-5 space-y-2 scroll-mt-6">
      {titre}
      <p className="text-xs text-gris">Répondu le {dateLongue(point.date)}.</p>
      {arret && (
        <p className={clsx('text-sm font-semibold', r.arret === 'non' ? 'text-gris' : 'text-danger')}>
          Arrêt : {arret}{r.cause ? ` · ${CAUSE[r.cause]}` : ''}
        </p>
      )}
      {r.signaler && r.cause && <p className="text-sm font-semibold text-danger">Signalé : {CAUSE[r.cause]}</p>}
      {r.feu_vert && <p className={clsx('text-sm font-semibold', r.feu_vert === 'pas_encore' ? 'text-danger' : 'text-gris')}>Feu vert pour reprendre : {FEU[r.feu_vert]}</p>}
      {r.reprise_douleur && <p className={clsx('text-sm font-semibold', r.reprise_douleur === 'trop' ? 'text-danger' : 'text-gris')}>Semaine de reprise : {REPRISE[r.reprise_douleur]}</p>}
      <dl className="text-sm text-indigo">
        {lignes.filter(([, v]) => v).map(([t, v]) => (
          <div key={t} className="grid grid-cols-[112px_1fr] gap-x-3 py-1"><dt className="font-semibold text-gris">{t}</dt><dd>{v}</dd></div>
        ))}
      </dl>
      {point.mot && <a href={lienNolioAthlete(usr)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center min-h-11 text-sm font-bold text-vert">Un mot pour toi, à lire dans Nolio ›</a>}
    </Carte>
  );
}
