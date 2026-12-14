/**
 * LA CARTE D'IDENTITÉ DE L'ATHLÈTE (étape 3 du dossier unique, 02/12/2026) : les lignes que la carte montre, tirées du dossier
 * (lib/app/dossier.ts). Pur : aucun réseau, aucune base. Chaque valeur porte sa date et son auteur (niveau A du coach : rien de plus).
 * Une valeur absente se dit « à remplir ». L'indice d'endurance est calculé (jamais saisi, jamais modifiable) ; il arrive tout fait.
 */
import { allureDepuisVitesse } from './allureCoach';
import { derniereModif, etiquetteModif, jourMois, type DerniereModif, type DossierLu, type SemaineReponse } from './dossier';
import { dateLongue } from './plan';
import { listeDesPoints, pointsTrail, POINTS_TRAIL } from './pointsTrail';
import { coteEnClair } from '../cote';
import { CRITERES, estReponseCritere, titreReponse, titreTerrain } from '../criteres';
import { QUESTIONS_COACHING } from './coachingRegles';
import { texteCourseModifiee } from './courseDeLObjectif';

export const A_REMPLIR = 'à remplir';
export type LigneIdentite = { cle: string; libelle: string; valeur: string | null; modif: string; note?: string };
// modifiee : `parametres.course_modifiee` de son plan (étape 7, lot 2a), dit à côté de la course.
export type CourseIdentite = { nom: string; date: string; distance_km: string; chrono: string; modifiee?: unknown };
export type TitresTests = { fc1: string; vs1: string; vc: string; fc2: string };
export const TITRES_TESTS: TitresTests = { fc1: 'FC au seuil 1', vs1: 'Allure au seuil 1', vc: 'Vitesse critique', fc2: 'FC au seuil 2' };

const JOURS_COURTS: Record<string, string> = { lundi: 'lun', mardi: 'mar', mercredi: 'mer', jeudi: 'jeu', vendredi: 'ven', samedi: 'sam', dimanche: 'dim' };

// La plus récente de plusieurs dernières modifications (les quatre points du trail ne forment qu'une ligne).
function laPlusRecente(dernieres: Record<string, DerniereModif>, champs: string[]): DerniereModif | undefined {
  return champs.map((c) => derniereModif(dernieres, c)).filter((m): m is DerniereModif => Boolean(m))
    .sort((x, y) => String(y.le).localeCompare(String(x.le)))[0];
}
const ligne = (cle: string, libelle: string, valeur: string | null, m: DerniereModif | undefined, note?: string): LigneIdentite =>
  ({ cle, libelle, valeur: valeur && valeur.trim() ? valeur : null, modif: valeur && valeur.trim() ? etiquetteModif(m) : '', ...(note ? { note } : {}) });

// « Lundi 30 novembre : mar, jeu, sam · sortie longue le samedi · 4 séances » : seulement ce que sa réponse contient.
export function texteDuDimanche(r: SemaineReponse | null | undefined): string | null {
  if (!r) return null;
  const jours = Array.isArray(r.jours) ? r.jours.map((j) => JOURS_COURTS[String(j)] ?? String(j)).join(', ') : '';
  const morceaux = [jours && `jours : ${jours}`, r.jour_sl && `sortie longue le ${r.jour_sl}`,
    typeof r.nb_seances === 'number' && `${r.nb_seances} séance${r.nb_seances > 1 ? 's' : ''}`].filter(Boolean) as string[];
  return morceaux.length ? morceaux.join(' · ') : null;
}

// Ses jours de départ (profil : jours, sortie longue, séances) ; null tant qu'il manque l'un des trois.
const joursDeDepart = (profil: Record<string, string | string[]>): string[] => (Array.isArray(profil.jours_disponibles) ? profil.jours_disponibles : []);
function texteDuDepart(profil: Record<string, string | string[]>): string | null {
  const j = joursDeDepart(profil);
  if (!j.length || !profil.jour_sl || !profil.freq_hebdo) return null;
  return `${j.map((x) => JOURS_COURTS[x] ?? x).join(', ')} · sortie longue le ${profil.jour_sl} · ${profil.freq_hebdo} séances`;
}

const texteDe = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null);

// Bloc 1, « Qui il est » : lecture seule (la course vient de son plan en cours ; le nom se corrige à part).
export function blocQui(d: DossierLu, course: CourseIdentite | null): LigneIdentite[] {
  const r = d.fiche.semaine_reponse;
  const dim = texteDuDimanche(r);
  const laCourse = course ? [course.nom, course.date && dateLongue(course.date, true), course.distance_km && `${course.distance_km} km`, course.chrono && `chrono visé ${course.chrono}`]
    .filter(Boolean).join(' · ') : null;
  return [
    { cle: 'nom', libelle: 'Nom', valeur: d.fiche.nom || null, modif: '' },
    { cle: 'offre', libelle: 'Offre', valeur: d.fiche.mode === 'plan' ? 'Plan' : 'Coaching', modif: '' },
    { cle: 'course', libelle: 'Course objectif', valeur: laCourse, modif: texteCourseModifiee(course?.modifiee), note: laCourse ? 'Lue dans son plan en cours' : undefined },
    { cle: 'dimanche', libelle: 'Dernière réponse du dimanche', valeur: dim, modif: dim ? etiquetteModif(derniereModif(d.dernieres, 'semaine_reponse') ?? (r?.le ? { par: 'dimanche', le: r.le } : undefined)) : '' },
  ];
}

// Bloc 2, « Ce qui change peu » : ses tests (puis son indice, calculé), côte, tapis, critères, points forts et faibles en trail.
// profil : celui que la page lit (sa fiche, sinon son dernier objectif) ; la date et l'auteur, eux, viennent du dossier.
export function blocPeuChange(d: DossierLu, profil: Record<string, string | string[]>, indice: string | null, titres: TitresTests = TITRES_TESTS): LigneIdentite[] {
  const f = d.fiche;
  const m = (champ: string) => derniereModif(d.dernieres, champ);
  const points = pointsTrail(profil);
  const forts = listeDesPoints(points, 'fort');
  const faibles = listeDesPoints(points, 'faible');
  const touche = POINTS_TRAIL.some((p) => points[p.champ]);
  const cles = POINTS_TRAIL.map((p) => `profil.${p.champ}`);
  return [
    ligne('fc_seuil1', titres.fc1, f.fc_seuil1 ? `${f.fc_seuil1} bpm` : null, m('fc_seuil1')),
    ligne('v_seuil1_ms', titres.vs1, f.v_seuil1_ms ? `${allureDepuisVitesse(f.v_seuil1_ms)} /km` : null, m('v_seuil1_ms')),
    ligne('vc_ms', titres.vc, f.vc_ms ? `${allureDepuisVitesse(f.vc_ms)} /km` : null, m('vc_ms')),
    ligne('d_prime_m', 'D′', f.d_prime_m ? `${Math.round(f.d_prime_m)} m` : null, m('d_prime_m')),
    ligne('fc_seuil2', titres.fc2, f.fc_seuil2 ? `${f.fc_seuil2} bpm` : null, m('fc_seuil2')),
    { cle: 'indice', libelle: 'Indice d’endurance', valeur: indice, modif: '', note: 'Calculé d’après son test, jamais modifiable' },
    ligne('terrain_quotidien', 'Terrain au quotidien', titreTerrain(profil.terrain_quotidien), m('profil.terrain_quotidien')),
    ligne('cote_min', 'Plus longue côte', coteEnClair(profil.cote_min), m('profil.cote_min')),
    ligne('tapis', 'Tapis qui monte', profil.tapis === 'oui' ? 'Oui' : profil.cote_min ? 'Non' : null, m('profil.tapis')),
    ...CRITERES.map((q) => ligne(q.champ, q.fiche, estReponseCritere(profil[q.champ]) ? titreReponse(String(profil[q.champ])) : null, m(`profil.${q.champ}`))),
    // « Semaine de départ » : montrée seulement si le dossier l'a (réponse du dimanche ou ancienne demande) ; plus signalée « à remplir » avant le premier dimanche (02/12/2026).
    ...(texteDuDepart(profil) ? [ligne('depart', 'Semaine de départ', texteDuDepart(profil), laPlusRecente(d.dernieres, ['profil.jours_disponibles', 'profil.jour_sl', 'profil.freq_hebdo']))] : []),
    // Ce qu'il a déclaré, en durée (demande de coaching, 02/12/2026) : gardé dans le dossier, pas encore envoyé au moteur.
    ligne('volume_hebdo_actuel', QUESTIONS_COACHING.carte.volume, texteDe(profil.volume_hebdo_actuel), m('profil.volume_hebdo_actuel')),
    ligne('sortie_longue_actuelle', QUESTIONS_COACHING.carte.sortieLongue, texteDe(profil.sortie_longue_actuelle), m('profil.sortie_longue_actuelle')),
    ligne('trail_forts', 'Points forts en trail', touche ? forts || 'Aucun' : null, laPlusRecente(d.dernieres, cles)),
    ligne('trail_faibles', 'Points faibles en trail', touche ? faibles || 'Aucun' : null, laPlusRecente(d.dernieres, cles)),
  ];
}

// « CE QUI FAIT TOURNER LE MOTEUR » (page d'un athlète épurée, 03/12/2026, sous la 9.x) : seulement ce que le moteur lit, chaque valeur une fois, avec sa date et son auteur.
// Les lignes de « Ce qui change peu » sans ce que le moteur ne lit pas d'ici (sa semaine de départ, son volume et sa plus longue sortie déclarés : gardés dans le dossier et dans
// le formulaire « Modifier »), puis sa course objectif : date, distance, D+, chrono, trace (le D+ et la trace, sur une course de trail seulement).
export type CourseMoteur = CourseIdentite & { dplus_m?: string; trace?: boolean; route?: boolean };
export const CLES_HORS_MOTEUR = ['depart', 'volume_hebdo_actuel', 'sortie_longue_actuelle', 'dimanche'] as const;
export function blocMoteur(d: DossierLu, profil: Record<string, string | string[]>, indice: string | null, titres: TitresTests = TITRES_TESTS, course: CourseMoteur | null = null): LigneIdentite[] {
  const hors = new Set<string>(CLES_HORS_MOTEUR);
  const coureur = blocPeuChange(d, profil, indice, titres).filter((l) => !hors.has(l.cle));
  const modif = course ? texteCourseModifiee(course.modifiee) : '';
  const lu = (cle: string, libelle: string, valeur: string | null): LigneIdentite => ({ cle, libelle, valeur: valeur && valeur.trim() ? valeur : null, modif: valeur && valeur.trim() ? modif : '' });
  const laCourse = course ? [course.nom, course.date && dateLongue(course.date, true)].filter(Boolean).join(' · ') : null;
  return [
    ...coureur,
    { cle: 'course', libelle: 'Course objectif', valeur: laCourse, modif, note: laCourse ? 'Lue dans son plan en cours' : undefined },
    ...(course ? [
      lu('course_distance', 'Distance', course.distance_km ? `${course.distance_km} km` : null),
      ...(course.route ? [] : [lu('course_dplus', 'D+', course.dplus_m ? `${course.dplus_m} m` : null)]),
      lu('course_chrono', 'Chrono visé', course.chrono || null),
      ...(course.route ? [] : [lu('course_trace', 'Trace GPX', course.trace ? 'Donnée' : null)]),
    ] : []),
  ];
}

// « À compléter » : les infos manquantes du dossier, en clair, chacune avec l'ancre de sa ligne dans la carte (id « identite-<cle> »).
// profil : celui que la page lit (sa fiche, sinon son dernier objectif) ; sans lui, celui du dossier. course : sa course objectif lue du plan en cours
// (demandée seulement à un coaché, pas à un plan acheté). Le tapis ne se demande que tant que le profil n'est pas commencé (sans côte, ni tapis).
export type ChampManquant = { cle: string; libelle: string; ancre: string };
export function champsManquants(d: DossierLu, profil?: Record<string, string | string[]> | null, course?: CourseIdentite | null): ChampManquant[] {
  const f = d.fiche;
  const p = profil ?? f.profil ?? {};
  const vide = (cle: string, libelle: string, manque: boolean): ChampManquant[] => (manque ? [{ cle, libelle, ancre: `identite-${cle}` }] : []);
  return [
    ...vide('fc_seuil1', 'FC au seuil 1', !f.fc_seuil1),
    ...vide('fc_seuil2', 'FC au seuil 2', !f.fc_seuil2),
    ...vide('vc_ms', 'Vitesse critique', !f.vc_ms),
    ...vide('cote_min', 'Plus longue côte', coteEnClair(p.cote_min) === null),
    ...vide('tapis', 'Tapis qui monte', p.tapis === undefined && coteEnClair(p.cote_min) === null),
    ...CRITERES.flatMap((q) => vide(q.champ, `Expérience : ${q.fiche.toLowerCase()}`, !estReponseCritere(p[q.champ]))),
    // Les quatre points forts et faibles en trail : une seule ligne « à compléter » tant qu'aucun n'est donné (ils ne sont plus posés à la demande, 02/12/2026).
    ...vide('trail_forts', 'Points forts et faibles en trail', !POINTS_TRAIL.some((q) => pointsTrail(p)[q.champ])),
    ...vide('volume_hebdo_actuel', QUESTIONS_COACHING.carte.volumeManque, texteDe(p.volume_hebdo_actuel) === null),
    ...vide('sortie_longue_actuelle', QUESTIONS_COACHING.carte.sortieLongueManque, texteDe(p.sortie_longue_actuelle) === null),
    ...vide('dimanche', 'Dernière réponse du dimanche', texteDuDimanche(f.semaine_reponse) === null),
    ...(f.mode === 'plan' ? [] : vide('course', 'Course objectif', !course)),
  ];
}

/**
 * « À CONTACTER » (règle A du coach, 02/12/2026), lue dans le dossier seulement. Deux sources :
 *  1. sa dernière réponse du dimanche (`semaine_reponse`) : ce qui compte comme « signalé » est décidé dans `signauxDuDimanche`, seul endroit à
 *     compléter quand le moteur des étages ajoutera ses clés (`signaler`, `cause`, `adapter`, `palier`, `feu`) ;
 *  2. le silence : aucune réponse depuis 2 dimanches, seulement s'il est relié à Nolio et que sa fiche a plus de 14 jours.
 * Un plan acheté (mode « plan », sans suivi) : rien. Sinon, rien à dire : la carte n'affiche rien.
 */
export type SignalAContacter = { cle: string; texte: string };

// Comment le dossier remplit ces clés (passagesV9.ts, dimancheV9.ts) : `arret` vaut « non », « quelques_jours » ou « semaine » (seuls les deux
// derniers sont un arrêt) ; `fatigue` est un booléen (vrai : fatigue déclarée) ; `reprise_douleur` vaut « aucune », « un_peu » ou « trop » (les deux
// derniers : douleur) ; `feu_vert` vaut « oui » ou « pas_encore » (« pas_encore » : il ne peut pas reprendre). Une clé absente n'est jamais devinée.
// Choix pris : `semaines_arret` ne signale rien seul (il accompagne `arret`) ; « pas encore » le feu vert compte, car l'athlète dit ne pas pouvoir reprendre.
export function signauxDuDimanche(r: SemaineReponse | null | undefined): SignalAContacter[] {
  if (!r) return [];
  const jour = jourMois(r.le);
  const le = jour ? ` le ${jour}` : '';
  const x = r as SemaineReponse & Record<string, unknown>;
  const signaux: SignalAContacter[] = [];
  if (x.reprise_douleur === 'un_peu' || x.reprise_douleur === 'trop') signaux.push({ cle: 'douleur', texte: `douleur déclarée${le}` });
  if (x.arret === 'quelques_jours' || x.arret === 'semaine') signaux.push({ cle: 'arret', texte: `arrêt déclaré${le}` });
  if (x.fatigue === true) signaux.push({ cle: 'fatigue', texte: `fatigue déclarée${le}` });
  if (x.feu_vert === 'pas_encore') signaux.push({ cle: 'feu_vert', texte: `reprise pas encore possible${le}` });
  // 361 : une douleur, une blessure ou une maladie dite une semaine où il court (la cause n'est pas rangée dans le dossier).
  if (x.signale === true) signaux.push({ cle: 'signale', texte: `douleur ou maladie signalée${le}` });
  return signaux;
}

const MS_JOUR = 86_400_000;
const jourUtc = (iso: string): number | null => {
  const t = Date.parse(`${iso.slice(0, 10)}T12:00:00Z`);
  return Number.isNaN(t) ? null : t;
};
// Les dimanches (dates « AAAA-MM-JJ ») passés après `depuis` jusqu'à `aujourdhui` compris.
function dimanchesDepuis(depuis: string, aujourdhui: string): number {
  const a = jourUtc(depuis);
  const b = jourUtc(aujourdhui);
  if (a === null || b === null) return 0;
  let n = 0;
  for (let t = a + MS_JOUR; t <= b; t += MS_JOUR) if (new Date(t).getUTCDay() === 0) n += 1;
  return n;
}

// aujourdhui : « AAAA-MM-JJ », à Paris.
export function signauxAContacter(d: DossierLu, aujourdhui: string): SignalAContacter[] {
  const f = d.fiche;
  if (f.mode === 'plan') return [];
  const signaux = signauxDuDimanche(f.semaine_reponse);
  const creeLe = f.cree_le ? jourUtc(f.cree_le) : null;
  const aujourd = jourUtc(aujourdhui);
  const ancienne = creeLe !== null && aujourd !== null && (aujourd - creeLe) / MS_JOUR > 14;
  if (f.nolio_athlete_id && ancienne) {
    // La plus récente de ses réponses connues : celle que le moteur a rangée, ou celle lue dans Nolio (coaching en pause, 14/12/2026).
    const repondues = [f.semaine_reponse?.le, f.repondu_le].filter((x): x is string => Boolean(x) && jourUtc(x as string) !== null)
      .sort((x, y) => x.slice(0, 10).localeCompare(y.slice(0, 10)));
    const depuis = repondues.pop() ?? f.cree_le;
    if (depuis && dimanchesDepuis(depuis, aujourdhui) >= 2) signaux.push({ cle: 'silence', texte: 'pas de réponse depuis 2 dimanches' });
  }
  return signaux;
}
