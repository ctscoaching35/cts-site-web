import clsx from 'clsx';
import type { LigneTrame, Realise } from '@/lib/app/ecriture';
import { BANNIERE } from '@/lib/app/charte';
import { nomPourLAthlete } from '@/lib/app/nomsSeances';
import { ajouterJours } from '@/lib/app/plan';
import { detailDeLaSemaine, enHeures, environ, ligneTroisJours } from '@/lib/app/tableau';
import type { SemaineDetaillee } from '@/lib/app/tableauDuPlan';
import { contientLaCourse, typeEnClair } from './TableauDeBord';
import { TitreSection } from './habillage/Briques';
import h from './habillage/habillage.module.css';
import { Carte } from './Ui';

// S16 (décision coach du 05/11/2026, « A » ; audit G-21, E6) : la trame promise par les CGV, dans « Ta préparation » : une
// liste de ses semaines. Revue après les audits du 05/11/2026 :
// - Q6-c (décision coach du 05/11/2026 au soir, « A ») : les semaines passées repliées sous une ligne (« 14 semaines
//   faites › ») ; après la course, toute la liste (« Revoir tes 24 semaines › ») ;
// - C3 : une semaine passée porte une coche, au lieu d'être pâlie ;
// - C13 : la semaine de la course s'appelle « Semaine de course », « + ta course » à côté du volume ;
// - C24 : « en cours » en pastille sous le titre ; C4 : ses dates en « 22 mars – 28 mars ».
// Le 07/11/2026 (décision coach), pour les deux versions :
// - une semaine faite, telle qu'elle a été faite (realises : ses séances faites, sa durée, sa sortie longue, lues dans
//   Nolio et rangées chaque dimanche) ; sans rien de lu, son type seul ;
// - la semaine en cours, telle qu'elle est dans Nolio (lib/app/tableauDuPlan.ts, semainesDetaillees : la lecture de
//   « Ta semaine » de l'accueil) ; la suivante aussi une fois écrite le dimanche soir, sinon prévue (la trame : ses
//   séances clés et son week-end choc), avec sa mention ; lue dans Nolio, son volume est celui de Nolio, sans marque
//   des retouches du coach (décision 11 du coach du 09/11/2026) ;
// - au-delà, son type et son volume à la demi-heure près, sans séances ni détail ;
// - « week-end choc » sur les semaines à venir qui en ont un ; une phrase sous la liste.
// depuis : un coaché, le début de son objectif en cours, comme ses blocs (lot 2, 12/11/2026) ; ses semaines se numérotent
// alors à partir de lui (sa première semaine, « Semaine 1 » ; réponse du coach du 12/11/2026) : dans l'affichage seulement,
// jamais les numéros du moteur ni de Nolio (la clé de chaque ligne et tout le reste gardent le numéro du moteur).
const JOUR = (j: string) => (j ? j[0].toUpperCase() + j.slice(1).toLowerCase() : j);
const jourEtMois = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', timeZone: 'UTC' }).replace(/^1 /, '1er ');
const jourDeLaDate = (iso: string) => JOUR(new Date(`${iso}T12:00:00Z`).toLocaleDateString('fr-FR', { weekday: 'long', timeZone: 'UTC' }));
const pluriel = (n: number, mot: string) => `${n} ${mot}${n > 1 ? 's' : ''}`;

// reprises : les lundis des semaines écrites de reprise après une course (« Semaine de reprise », décision coach du
// 08/11/2026 ; lib/app/tableauDuPlan.ts, donneesTableau).
// coache : la voix du coach (« je prépare ») pour un coaché, la voix neutre (« est préparée ») pour un acheteur (« Deux voix »,
// 24/11/2026).
export default function SemainesDuPlan({ trame, jour, course, realises = [], encours = null, suivante = null, depuis = null, reprises = [], coache = false }: {
  trame: LigneTrame[]; jour: string; course: string; realises?: Realise[]; encours?: SemaineDetaillee; suivante?: SemaineDetaillee;
  depuis?: string | null; reprises?: string[]; coache?: boolean;
}) {
  const semaines = trame.filter((l) => l.lundi && (!depuis || l.lundi >= depuis));
  if (!semaines.length) return null;
  const numeroAffiche = new Map(semaines.map((l, i) => [l.numero, depuis ? String(i + 1) : l.numero.replace('S', '')]));
  const faites = new Map(realises.map((r) => [r.lundi, r]));
  const passees = semaines.filter((l) => detailDeLaSemaine(l.lundi, jour) === 'faite');
  const suite = semaines.filter((l) => detailDeLaSemaine(l.lundi, jour) !== 'faite');
  const apresLaCourse = course < jour;

  // Les séances d'une semaine détaillée (Nolio, ou la semaine écrite par le moteur).
  const seances = (s: SemaineDetaillee) => (s === 'dans_nolio' ? <p>Tes séances de la semaine sont dans Nolio.</p>
    : s && !s.seances.length ? <p>Rien de prévu dans Nolio cette semaine.</p>
    : s ? (
      <ul className="space-y-0.5">
        {s.seances.map((x) => (
          <li key={x.cle}>
            <span className="font-semibold text-indigo">{x.date ? jourDeLaDate(x.date) : JOUR(x.jour)}</span> · {nomPourLAthlete(x.nom)}
            {x.minutes ? <span className="text-gris"> · {enHeures(x.minutes)}</span> : null}
          </li>
        ))}
      </ul>
    ) : null);
  // Une semaine prévue : ce que la trame en dit (son week-end choc, ses séances clés, sa sortie longue).
  const prevue = (l: LigneTrame) => {
    const sl = l.seances_cles.filter((s) => s.famille === 'sl');
    const cles = l.seances_cles.filter((s) => s.famille !== 'sl');
    // Le bloc de trois jours (D3 ; décision coach du 08/11/2026) : « trois jours de suite », « au plus long des trois
    // jours » ; le bloc de deux jours ne change pas.
    const trois = sl.length >= 3;
    const jours = sl.map((s) => JOUR(s.jour).toLowerCase());
    return (
      <>
        {l.week_end_choc && (
          <p><span className="font-bold text-indigo">Week-end choc</span> : {trois ? 'trois jours de suite' : 'deux sorties longues de suite'}
            {sl.length >= 2 ? `, ${jours.length > 2 ? `${jours.slice(0, -1).join(', ')} et ${jours[jours.length - 1]}` : jours.join(' et ')}` : ''}, {trois ? 'annoncés' : 'annoncées'} d’avance.</p>
        )}
        {cles.length > 0 ? (
          <ul className="space-y-0.5">
            {cles.map((s, i) => (
              <li key={`${s.jour}-${i}`}><span className="font-semibold text-indigo">{JOUR(s.jour)}</span> · {nomPourLAthlete(s.nom ?? s.seance)}</li>
            ))}
          </ul>
        ) : <p>Pas de séance clé : une semaine d’endurance.</p>}
        {!l.week_end_choc && sl.length > 0 && (
          <p><span className="font-semibold text-indigo">{JOUR(sl[0].jour)}</span> · {nomPourLAthlete(sl[0].nom ?? sl[0].seance)}</p>
        )}
        {l.sl_min ? <p className="text-xs text-gris">Sortie longue : {enHeures(l.sl_min)}{l.week_end_choc ? ` au plus long des ${trois ? 'trois' : 'deux'} jours` : ''}.</p> : null}
      </>
    );
  };
  // Une semaine faite : ce qui en a été lu dans Nolio.
  const faite = (r: Realise) => (
    <>
      <p>
        {r.seances_prevues > 0 ? `${pluriel(r.seances_faites, 'séance')} faite${r.seances_faites > 1 ? 's' : ''} sur ${r.seances_prevues}`
          : `${pluriel(r.seances_faites, 'séance')} faite${r.seances_faites > 1 ? 's' : ''}`}
        {r.duree_faite_min > 0 ? ` · ${enHeures(r.duree_faite_min)} de course` : ''}
      </p>
      {r.sl_faite_min ? <p className="text-xs text-gris">Sortie longue : {enHeures(r.sl_faite_min)}.</p> : null}
    </>
  );

  const ligne = (l: LigneTrame) => {
    const detail = detailDeLaSemaine(l.lundi, jour);
    const r = detail === 'faite' ? faites.get(l.lundi) ?? null : null;
    const deCourse = contientLaCourse(l.lundi, course);
    const lue = detail === 'encours' ? encours : detail === 'suivante' ? suivante : null;
    // Le volume : fait, pour une semaine faite ; celui de Nolio, pour la semaine en cours et la suivante lues dans Nolio
    // (décision 11 du coach du 09/11/2026 ; rien, si rien n'y est prévu) ; à la demi-heure près, au-delà de la suivante.
    const dansNolio = lue && typeof lue === 'object' && typeof lue.volume_min === 'number' ? lue.volume_min : null;
    const volume = detail === 'faite' ? (r ? enHeures(r.duree_faite_min) : null)
      : detail === 'resumee' ? environ(Math.round(l.volume_h * 60))
      : dansNolio !== null ? (dansNolio > 0 ? enHeures(dansNolio) : null) : enHeures(Math.round(l.volume_h * 60));
    const corps = detail === 'faite' ? (r ? faite(r) : null)
      : detail === 'resumee' ? null
      : (
        <>
          {detail === 'suivante' && !lue && (
            // La mention de la semaine suivante, mot pour mot celle de la décision coach du 07/11/2026 (à valider).
            <p className="text-xs font-semibold text-ambre-texte">{coache ? 'Prévue : je la prépare dimanche d’après ton questionnaire.' : 'Prévue : elle est préparée dimanche d’après ton questionnaire.'}</p>
          )}
          <p className="text-xs text-gris">{l.bloc}</p>
          {lue ? seances(lue) : prevue(l)}
        </>
      );
    const titre = (
      <span className="min-w-0 flex-1 flex items-start gap-2">
        {detail === 'faite' && (
          <svg viewBox="0 0 24 24" className="mt-0.5 w-4 h-4 shrink-0 text-vert" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M5 12.5 10 17 19 7" />
          </svg>
        )}
        <span className="min-w-0">
          <span className="block text-sm font-bold text-indigo whitespace-nowrap">
            Semaine {numeroAffiche.get(l.numero)}<span className="sr-only">{detail === 'faite' ? ', faite' : detail === 'encours' ? ', en cours' : ''}</span>
          </span>
          <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="text-xs text-gris">{jourEtMois(l.lundi)} – {jourEtMois(ajouterJours(l.lundi, 6))}</span>
            {detail === 'encours' && <span className="text-t-sur font-bold text-white bg-vert-fonce rounded-full px-2 py-0.5 whitespace-nowrap">en cours</span>}
          </span>
        </span>
      </span>
    );
    const droite = (
      <span className="shrink-0 max-w-[52%] flex flex-wrap items-center justify-end gap-x-2 gap-y-0.5 text-right text-xs font-semibold">
        <span style={{ color: deCourse ? '#0C6E5F' : BANNIERE[l.type] ?? '#4F6F69' }}>{deCourse ? 'Semaine de course' : typeEnClair(l.type, reprises.includes(l.lundi))}</span>
        {l.week_end_choc && detail !== 'faite' && detail !== 'encours' && <span className="text-indigo whitespace-nowrap">· week-end choc</span>}
        {volume && (
          <span className="text-indigo tabular-nums whitespace-nowrap">
            · {volume}{deCourse && detail !== 'faite' ? ' + ta course' : ''}
          </span>
        )}
        {corps && <span aria-hidden className="text-gris inline-block group-open:rotate-90">›</span>}
      </span>
    );
    // D3 (lib/app/tableau.ts, ligneTroisJours) : visible sans déplier, tant que la semaine n'est pas faite.
    const troisJours = detail !== 'faite' ? ligneTroisJours(l) : null;
    return (
      <li key={l.numero} className="border-t border-bord first:border-t-0">
        {corps ? (
          <details open={detail === 'encours'} className="group">
            <summary className="cursor-pointer list-none min-h-11 py-2.5 flex items-center justify-between gap-3">{titre}{droite}</summary>
            <div className="mb-3 p-3 rounded-bloc bg-sauge-clair space-y-1.5 text-t-detail text-gris leading-snug">{corps}</div>
          </details>
        ) : (
          <div className="min-h-11 py-2.5 flex items-center justify-between gap-3">{titre}{droite}</div>
        )}
        {troisJours && <p className="-mt-1 pb-2.5 pl-0.5 text-xs font-semibold text-ambre-texte leading-snug">{troisJours}</p>}
      </li>
    );
  };
  const repliees = (liste: LigneTrame[], titre: string) => (
    <li className="border-t border-bord first:border-t-0">
      <details className="group/faites">
        <summary className="cursor-pointer list-none min-h-11 py-2.5 flex items-center justify-between gap-3 text-sm font-bold text-vert">
          <span>{titre}</span><span aria-hidden className="inline-block group-open/faites:rotate-90">›</span>
        </summary>
        <ul className="pb-1">{liste.map(ligne)}</ul>
      </details>
    </li>
  );
  return (
    <div className={h.groupe}>
    {/* Trame, §5 : un titre de section, la carte ne le redit pas ; le détail d'une semaine ouverte est un bloc sauge. */}
    <TitreSection titre="Tes semaines, une à une" />
    <Carte className="!py-1.5">
      <ul className={clsx(apresLaCourse && 'pb-1')}>
        {/* Validé par le coach le 05/11/2026 (1A ; les deux lignes repliées). */}
        {apresLaCourse ? repliees(semaines, `Revoir tes ${semaines.length} semaines`) : (
          <>
            {passees.length > 0 && repliees(passees, `${passees.length} semaine${passees.length > 1 ? 's' : ''} faite${passees.length > 1 ? 's' : ''}`)}
            {suite.map(ligne)}
          </>
        )}
      </ul>
      {/* La phrase sous la liste, mot pour mot celle de la décision coach du 07/11/2026 (à valider). */}
      {suite.some((l) => detailDeLaSemaine(l.lundi, jour) !== 'encours') && (
        <p className="mt-1 mb-2 p-3 rounded-bloc bg-sauge-clair text-t-note text-gris leading-relaxed">
          {coache ? 'Je prépare les semaines à venir chaque dimanche d’après tes réponses : leur contenu peut changer.'
            : 'Les semaines à venir sont préparées chaque dimanche d’après tes réponses : leur contenu peut changer.'}
        </p>
      )}
    </Carte>
    </div>
  );
}
