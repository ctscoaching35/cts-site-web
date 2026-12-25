/**
 * L'entrée d'un athlète coaché (décision coach du 22/10/2026, « la carte Son entrée » ; CTS_NOLIO_CADRAGE.md dans le
 * dépôt du moteur) : ce qu'il faut, dans l'ordre, pour que ses semaines s'écrivent seules — relié à Nolio, son accord
 * de lecture, son objectif (le questionnaire de « Nouvel objectif » remplit son profil quand il n'est pas connu), son départ (les questionnaires et le Hooper du week-end se posent seuls : plus d'étape à cocher, 06/12/2026). Chaque étape se coche d'elle-même, d'après la
 * base. Programmé à la main : ni objectif ni départ à faire. Le calcul seul, sans lecture.
 */
import { lienDuPlan, TEXTES_PLAN, type PlanDUnObjectif } from './ecranPlanCoaching';
import { dateLongue } from './plan';

export type EtapeEntree = { cle: string; titre: string; fait: boolean; detail?: string; action?: { texte: string; href: string }; aReprendre?: boolean };
export type Entree = { etapes: EtapeEntree[]; faites: number; total: number; complete: boolean };

// Le rappel qui va avec le départ (sous la carte « Son entrée » ; sous la 9.x, sous « Démarrer » dans « À faire pour lui », lib/app/pageAthleteSimple.ts) : un seul texte.
export const NOTE_AVANT_DE_DEMARRER = 'Avant de démarrer, retire de son Nolio tes anciennes séries de questionnaire et de Hooper : les siennes partent désormais d’ici.';

// objectif : son prochain objectif, à venir ; ecrit, écrit semaine par semaine (un objectif envoyé en entier n'a rien
// à démarrer) ; prevu, son départ programmé. courseA : sa course A dans Nolio, pas encore dans CTS
// (lib/app/coursesNolio.ts) ; son objectif se crée alors déjà rempli.
export function entreeDe(x: {
  athleteId: string; nolio: boolean; accord: boolean; programmation: 'auto' | 'main';
  // Sous la 9.x, `plan` : où en est son plan ; `route` : une course sur route, pour laquelle aucun plan ne se génère.
  objectif: { plan_id: string; ecrit: boolean; demarre: boolean; prevu: string | null; plan?: PlanDUnObjectif; route?: boolean } | null;
  // Sous la 9.x (25/12, 384), plus de départ semaine par semaine : l'étape est son plan, généré en entier.
  v9?: boolean;
  dimanchesJusqua?: string | null; aujourdhui: string; courseA?: { id: string; nom: string } | null;
  // Une saison de fond tourne : elle tient lieu d'objectif et de départ (coach, 06/12/2026 : « sans démarré dans Nolio, on est en saison de fond »).
  fond?: boolean;
}): Entree {
  const { nolio, accord, objectif: o } = x;
  const main = x.programmation === 'main';
  const enFond = Boolean(x.fond && !o);
  const envoye = Boolean(x.v9 && o?.plan === 'envoye');
  const parti = Boolean(o && (!o.ecrit || o.demarre || o.prevu || envoye));
  const depart: EtapeEntree = x.v9
    ? o?.route && !parti ? { cle: 'depart', titre: 'Rien à démarrer', fait: true, detail: 'Course sur route : le moteur n’écrit que des plans de trail.' }
      : { cle: 'depart', titre: envoye ? 'Plan envoyé dans Nolio' : parti ? 'Démarré dans Nolio' : 'Son plan dans Nolio', fait: parti,
        detail: o?.prevu && !o.demarre && !envoye ? `Démarre le ${dateLongue(o.prevu, true)}.` : undefined,
        aReprendre: !parti && o?.plan === 'a_reprendre' ? true : undefined,
        action: !parti && o && nolio
          ? { texte: `${o.plan === 'a_reprendre' ? TEXTES_PLAN.reprendreLEnvoi : TEXTES_PLAN.genererSonPlan} ›`, href: lienDuPlan(o.plan_id) } : undefined }
    : { cle: 'depart', titre: 'Démarré dans Nolio', fait: parti,
      detail: o?.prevu && !o.demarre ? `Démarre le ${dateLongue(o.prevu, true)}.` : undefined,
      action: !parti && o && nolio ? { texte: 'Démarrer ›', href: `/app/coach/plan/${o.plan_id}` } : undefined };
  const etapes: EtapeEntree[] = [
    { cle: 'nolio', titre: 'Relié à Nolio', fait: nolio, action: nolio ? undefined : { texte: 'Associer ›', href: '#son-nolio' } },
    // « Accord reçu » se coche ici, sur sa fiche (CarteEntree ; le Suivi des 7 jours est supprimé, 04/11/2026).
    { cle: 'accord', titre: 'Son accord de lecture', fait: accord,
      detail: accord ? undefined : nolio
        ? 'Envoie-lui le message d’accord dans Nolio : ses séances faites, son RPE et son Hooper remontent alors. Quand il répond oui, coche « Accord reçu » : sa réponse écrite reste ta preuve.'
        : 'Une fois son compte Nolio associé, envoie-lui le message d’accord dans Nolio.' },
    main
      ? { cle: 'objectif', titre: 'Programmé à la main', fait: true, detail: 'Tu écris ses séances dans Nolio : rien à écrire ici.' }
      : enFond ? { cle: 'objectif', titre: 'Saison de fond en cours', fait: true, detail: x.v9 ? undefined : 'Ses semaines s’écrivent seules, en attendant son prochain objectif.' }
      : { cle: 'objectif', titre: 'Son objectif', fait: Boolean(o),
        detail: o ? undefined : x.courseA ? x.v9 ? `${x.courseA.nom} est dans Nolio : génère son plan depuis ses courses à venir.` : `${x.courseA.nom} est dans Nolio : son objectif se crée déjà rempli.`
          : 'Son profil se remplit avec son premier objectif.',
        action: o ? undefined : x.courseA
          ? x.v9 ? { texte: 'Voir ses courses ›', href: '#courses-nolio' } : { texte: 'Créer l’objectif ›', href: `/app/coach/nouveau?athlete=${x.athleteId}&course=${x.courseA.id}` }
          : { texte: '+ Nouvel objectif', href: `/app/coach/nouveau?athlete=${x.athleteId}` } },
    main || enFond
      ? { cle: 'depart', titre: 'Rien à démarrer', fait: true }
      : depart,
  ];
  const faites = etapes.filter((e) => e.fait).length;
  return { etapes, faites, total: etapes.length, complete: faites === etapes.length };
}
