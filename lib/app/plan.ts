/**
 * L'app CTS — le plan en données, tel que l'API le rend (GET /v1/plans/{id}/donnees,
 * cts_contenu.plan_en_donnees() dans le dépôt du moteur ; CONTRAT_API_CTS.md).
 *
 * Aucune logique d'entraînement ici : l'app affiche ce que le moteur a décidé, et ne sait
 * que lire des dates. Le texte vient du moteur, une seule fois (cadrage de l'app, D3) :
 * l'app n'écrit pas de phrase d'entraînement à elle. Texte riche : <b>…</b> seulement.
 */

export const SCHEMA_PLAN = 1;

export type Famille = 'repos' | 'ef' | 'qualite' | 'mecanique' | 'sl' | 'course';

// Une ligne de la carte en codes (cts_notation) : libellé (« Échauf. », « Corps », « Retour »,
// « À retenir », « Ravito »), "" pour la suite du corps, null pour une ligne pleine largeur.
export type PartieCarte = [libelle: string | null, texte: string];

// « Tes zones » (moteur v8.311, cadrage de l'app §7.1) : la règle vient du moteur, l'app ne fait que
// remplacer les références (seuil 1, seuil 2, vitesse critique) par les valeurs du profil.
export type CleTest = 'parole' | 'vitesse_critique' | 'fc_seuil2';
export type BorneFc = [reference: 'seuil1' | 'seuil2', ecart: number];
export type SpecFc = { bas?: BorneFc; haut?: BorneFc };
// % de la vitesse critique, du plus lent au plus rapide.
export type SpecAllure = [lent: number, rapide: number];
export type Reperes = {
  fc: SpecFc | null;
  // « en fin de fraction, à partir de la troisième », « sur les blocs » (moteur v8.312).
  fc_precision?: string | null;
  allure_vc: SpecAllure | null;
  // L'allure suit le seuil 1 recoupé (moteur 8.320) : « tout », ses deux bornes se décalent.
  allure_decalee?: 'tout' | 'bas' | null;
  derive_sl: boolean;
  // ecrit : la séance du jour EST le test (TN1, TN2 ; le site en lit le résultat), pas une séance qui s'y règle.
  test: { cle: CleTest; allure_vc?: SpecAllure; ecrit?: boolean } | null;
};
export type TestZones = {
  cle: CleTest;
  titre: string;
  mesure: string;
  pour_qui: string;
  quand: string;
  materiel: string[];
  etapes: string[];
  duree: string;
  change: string[];
  change_general: string[];
  limites: string;
  sources: string;
};
// Le seuil 1 recoupé entre le test de la parole et la vitesse critique (moteur 8.320, Plan.zones.recoupement) :
// les chiffres de la règle et ses phrases ; l'app ne fait que l'arithmétique.
export type Recoupement = {
  centre: number;
  concorde: [number, number];
  retenu: [number, number];
  decalage: [number, number];
  recuperation_sous: number;
  tempo_haut: number;
  textes: Record<'estime' | 'concorde' | 'possible' | 'verifie' | 'transparence' | 'sans_allure', string>;
};
export type LigneZone = {
  fc: SpecFc | null;
  allure_vc: SpecAllure | null;
  // « Plus lent que » ce % de la VC (la récupération) ; « tout » ou « bas » : ce qui suit le seuil 1 recoupé.
  allure_sous_vc?: number;
  // « Plus vite que » ce % de la VC (le sprint).
  allure_sur_vc?: number;
  allure_decalee?: 'tout' | 'bas';
};
export type Zones = {
  titre: string;
  intro: string[];
  rpe_decide: string;
  vitesse_critique_ouverte: boolean;
  tests_disponibles: CleTest[];
  // Faux pour un plan de route (moteur, décision coach du 01/11/2026) : la FC au seuil 2 n'y est jamais proposée.
  fc_seuil2_hors_plan?: boolean;
  tests: TestZones[];
  consentement: string;
  effacer: string;
  encart: { titre: string; lien: string; libelles: Record<CleTest, string>; complet: string };
  mentions: Record<CleTest, string>;
  derive_sl: string;
  tableau: { colonnes: [string, string]; lignes: LigneZone[] };
  // Absent d'un plan produit avant le moteur 8.320 : rien n'y est décalé.
  recoupement?: Recoupement;
};

export type Jour = {
  id: string;
  jour: string;
  date: string;
  date_iso: string | null;
  seance: string;
  // Le nom du calendrier (moteur 8.461) : le code de sa séance de la barre, puis les mots (« S2c 5×3′/1′ R · Seuil 2
  // court, route ») ; absent d'un plan écrit avant.
  nom?: string;
  terrain: string;
  duree: string;
  rpe: string;
  famille: Famille;
  lignes: string[];
  terrain_detail: string | null;
  carte: { entete: Record<string, string>; parties: PartieCarte[] } | null;
  definition: string | null;
  // La définition propre à la séance du jour (EF, sortie longue ; moteur v8.306) : sans elle, celle
  // du glossaire, qui présente toute la famille. Absente d'un plan plus ancien.
  definition_du_jour?: string | null;
  // Les repères de « Tes zones » (moteur v8.311) : absents d'un plan plus ancien.
  reperes?: Reperes | null;
  // La couleur de la séance dans Nolio (V5, moteur 8.330), que l'app reprend : absente d'un plan plus ancien (la
  // couleur de la famille la remplace).
  couleur?: string | null;
  // La classe du jour pour les règles du déplacement, et s'il est fixe (moteur v8.313) : absent d'un
  // plan plus ancien.
  placement?: Placement | null;
  // Posé par l'app quand l'athlète a déplacé la séance (deplacement.ts) : son jour prévu.
  prevu?: { jour: string; date_iso: string | null } | null;
  // S'adapter aux retours (moteur v8.314) : la séance qui reprend cette marche (règle 2), la version EF
  // de cette séance de qualité (règle 3). Absent d'un plan plus ancien.
  adaptation?: { suite: string | null; ef: ContenuJour | null } | null;
  // Posé par l'app quand un ajustement est appliqué (adaptation.ts) : la règle, la séance d'où vient la
  // marche reprise, la séance prévue ; pour une séance allégée, son contenu d'avant (la marche non tenue).
  // recul : la séance a seulement reculé d'une marche, derrière une marche reprise (A9).
  ajuste?: { regle: 'marche' | 'fatigue'; source: string | null; prevu: string; avant?: Jour; recul?: boolean } | null;
};

// Le contenu d'un jour, sans sa place dans le calendrier (id, jour, date) : la version EF d'une séance.
export type ContenuJour = Omit<Jour, 'id' | 'jour' | 'date' | 'date_iso' | 'adaptation' | 'ajuste' | 'prevu'>;

// Déplacer une séance (moteur v8.313, cadrage §7.2, E1-E6) : un échange est « moins propice » quand il
// crée deux jours de classes a et b à moins de ecart_min jours l'un de l'autre. La règle et sa raison
// viennent du moteur ; l'app ne mesure que des écarts de dates.
export type Placement = { etiquettes: string[]; fixe: boolean };
export type RegleDeplacement = { cle: string; a: string; b: string; ecart_min: number; raison: string };

export type Semaine = {
  numero: string;
  numero_int: number;
  type: string;
  bloc: string;
  // La saison de fond (moteur 8.353) : le thème du bloc, « Vitesse » ou « Seuil ».
  theme?: string;
  volume: string;
  seances: string;
  dates: string;
  progression: string;
  passee: boolean;
  lundi: string | null;
  jours: Jour[];
  // La semaine écrite de reprise après la course d'un autre objectif (moteur 8.459, OM4) : son bandeau Nolio parle de la
  // course (lib/app/coaching.ts, seancesDuMoteur, la rend au moteur).
  reprise_apres_course?: boolean;
  // La semaine de reprise après un arrêt de 8 jours et plus (moteur 8.462, C2 de la revue des plans du 12/11/2026) : sans
  // intensité, son bandeau Nolio s'appelle « Semaine de reprise » et parle de l'arrêt.
  reprise_arret?: boolean;
  // « Pourquoi cette semaine » (moteur 8.460, la doctrine de la semaine en sept questions ; décision 11 du coach du
  // 09/11/2026 : côté coach seulement) : sept réponses dans l'ordre, chacune une phrase, et la donnée qui n'a pas pu être
  // lue (CONTRAT_API_CTS.md). Absente d'une semaine que le moteur a écrite sans rien lire. Rien ne l'affiche ici.
  pourquoi?: SeptReponse[];
};

export type SeptReponse = {
  n: number;
  libelle: 'Sécurité' | 'Fait' | 'Dose' | 'Contenu' | 'Cadre' | 'Tri et placement' | 'Contrôle';
  texte: string;
  manque?: string;
};

// Une partie de texte : un titre et ses puces (Jour J, mode d'emploi, déterminants).
export type Partie = { titre: string; puces: string[] };

export type Plan = {
  schema: number;
  version_moteur: string | null;
  athlete: { nom: string };
  // Une saison de fond (lib/app/fond.ts, décisions coach du 24/10/2026) : sa place, ses thèmes, ses dates.
  // tests_les : les lundis des semaines de vitesse critique (la fin du premier bloc à l'entrée, la dernière).
  fond?: { saison: number; themes: string[]; debut: string; fin: string; tests_le: string; tests_les?: string[] };
  course: {
    nom: string;
    date: string;
    date_lettres: string;
    distance_km: number;
    dplus_m: number;
    dmoins_m: number;
    dmoins_estime: boolean;
    densite_mkm: number;
    format: string;
    format_clair: string;
    temps_cible: string;
    date_debut_plan: string;
    date_debut_plan_lettres: string;
    duree_semaines: number;
    rejoint: { semaine: number; lundi: string } | null;
  };
  couverture: { surtitre: string; reperes: [string, string][]; debut: string; rendez_vous: string };
  demarche: { titre: string; piliers: [string, string][] };
  avertissement: { surtitre: string; paragraphes: string[] };
  ta_course: { titre: string; lignes: [string, string][] };
  profil: {
    titre: string;
    sans_trace: string | null;
    pentes: [cle: string, libelle: string, pourcentage: number][] | null;
    troncons: { titre: string; sous_titre: string; homogene: string | null; tableau: string[][] | null } | null;
    points: {
      pas_km: number | null;
      km: number[] | null;
      altitude_m: number[] | null;
      plages: [debut: number, fin: number, categorie: string][] | null;
      secteurs: { distance_km: number; dplus_m: number; dmoins_m: number; type: string; categorie: string }[] | null;
    } | null;
  };
  determinants: {
    titre: string;
    physio: Partie;
    mecanique: Partie | null;
    secteurs_cles: Partie | null;
    sans_trace: string | null;
  };
  terrain: { titre: string; texte: string } | null;
  architecture: {
    titre: string;
    types_semaine: [string, string][];
    legende_graphique: string;
    tableau: string[][];
    note: string;
    roles: { titre: string; blocs: [string, string][] };
    semaines: { numero: number; type: string; nature: string; bloc: number; volume_h: number }[];
  };
  point_de_depart: { titre: string; texte: string | null; puces: string[] } | null;
  mode_emploi: {
    titre: string;
    effort: { titre: string; intro: string; zones: string[][]; note: string };
    lire_semaine: { titre: string; texte: string; familles: [Famille, string][] };
    lire_seance: { titre: string; texte: string; codes: [string, string][] };
    seances: { titre: string; glossaire: [string, string][] };
    adapter: Partie;
    fatigue: Partie;
    renforcement: { titre: string; texte: string };
  };
  jour_j: {
    titre: string;
    nutrition: { titre: string; lignes: [string, string][]; fiche: [string, string] };
    parties: Partie[];
    fiche_ultra: [string, string] | null;
  };
  pour_aller_plus_loin: {
    titre: string;
    intro: string;
    qr: string;
    app: string;
    fiches: { cle: string; titre: string; url: string }[];
  };
  semaines: Semaine[];
  // « Tes zones » (moteur v8.311) : absent d'un plan plus ancien, qui n'a donc pas la rubrique.
  zones?: Zones | null;
  // Les règles du déplacement (moteur v8.313) : absentes d'un plan plus ancien, dont les jours ne se
  // colorent pas (E6).
  deplacement?: { regles: RegleDeplacement[] } | null;
  // Les seuils et les textes des règles d'adaptation (moteur v8.314, cadrage §7.2, étape 3).
  adaptation?: ReglesAdaptation | null;
};

export type ReglesAdaptation = {
  seuils: { rpe_ecart: number; signaux: number; fenetre_jours: number; sensations_max: number };
  textes: {
    rattrape: string;
    marche: {
      titre: string; suite: string; suite_sl: string;
      raisons: { pas_faite: string; raccourcie: string; trop_dure: string; allegee?: string };
    };
    fatigue: {
      titre: string; raison: string; proposition: string; renvoi: string;
      signaux: { sensations: string; raccourcie: string; rpe: string };
    };
  };
};

export type JourDuPlan = Jour & { semaine: Semaine };

// Le nom de page d'une fiche citée par le plan (« renforcement »), tiré de son adresse sur le site.
export const slugFiche = (url: string) => new URL(url).pathname.split('/').pop() ?? '';

// Une fiche citée par le plan s'ouvre dans l'app, dans la bibliothèque.
export const cheminFiche = (plan: Plan, cle: string) => {
  const fiche = plan.pour_aller_plus_loin.fiches.find((f) => f.cle === cle);
  return fiche ? `/app/bibliotheque/${slugFiche(fiche.url)}` : null;
};

export const tousLesJours = (plan: Plan): JourDuPlan[] =>
  plan.semaines.flatMap((semaine) => semaine.jours.map((j) => ({ ...j, semaine })));

export const jourParId = (plan: Plan, id: string) => tousLesJours(plan).find((j) => j.id === id);

export const jourParDate = (plan: Plan, iso: string) => tousLesJours(plan).find((j) => j.date_iso === iso);

export const semaineDeDate = (plan: Plan, iso: string) =>
  plan.semaines.find((s) => s.jours.some((j) => j.date_iso === iso));

// Où en est l'athlète : avant la première semaine, pendant le plan, après la course.
export function moment(plan: Plan, iso: string): 'avant' | 'pendant' | 'apres' {
  if (iso < plan.course.date_debut_plan) return 'avant';
  if (iso > plan.course.date) return 'apres';
  return 'pendant';
}

// ─── Dates ────────────────────────────────────────────────────────────────
// Les dates du plan sont des jours, sans heure : elles se lisent en UTC pour ne jamais
// glisser d'un jour selon le fuseau de l'appareil. « Aujourd'hui » se prend à Paris.

const enDate = (iso: string) => new Date(`${iso}T00:00:00Z`);

export const ajouterJours = (iso: string, n: number) => {
  const d = enDate(iso);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

export const joursEntre = (de: string, a: string) =>
  Math.round((enDate(a).getTime() - enDate(de).getTime()) / 86_400_000);

export const aujourdhuiIso = () =>
  new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris' }).format(new Date());

// « mardi 16 mars », « le 1er février » (audit du 27/09/2026, K2 : jamais « le 1 février »).
export const dateLongue = (iso: string, avecAnnee = false) =>
  enDate(iso)
    .toLocaleDateString('fr-FR', {
      weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC',
      ...(avecAnnee ? { year: 'numeric' } : {}),
    })
    .replace(/ 1 /, ' 1er ');

// Les dates courtes de l'espace coach (05/11/2026) : « lundi 26 oct. », « dimanche 1er nov. » ; sans le jour, « 12 avr. ».
export const dateAbregee = (iso: string, avecJour = true) =>
  enDate(iso)
    .toLocaleDateString('fr-FR', { ...(avecJour ? { weekday: 'long' } : {}), day: 'numeric', month: 'short', timeZone: 'UTC' })
    .replace(/(^| )1 /, '$11er ');

export const moisLong = (iso: string) =>
  enDate(iso).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' });

export const jourDuMois = (iso: string) => enDate(iso).getUTCDate();

// Lundi = 0 … dimanche = 6.
export const rangDansSemaine = (iso: string) => (enDate(iso).getUTCDay() + 6) % 7;

// Le calculateur « Ta nutrition en course » prérempli depuis une fiche de course (décision coach du 19/10/2026 : les
// repères du moteur, puis le calculateur pour la stratégie détaillée) : la durée visée (« 2h15 ») et le niveau du
// questionnaire, que le calculateur lit dans son adresse ; l'athlète ajoute son poids, les conditions, sa sueur.
export function requeteCalculateurNutrition(temps: string, niveau?: string | null): string {
  const m = /(\d{1,2})\s*h\s*(\d{0,2})/.exec(temps ?? '');
  const params = new URLSearchParams();
  if (m) {
    params.set('heures', String(Number(m[1])));
    if (m[2]) params.set('minutes', String(Number(m[2])));
  }
  const n = { debutant: 'deb', intermediaire: 'int', confirme: 'exp' }[niveau ?? ''];
  if (n) params.set('niveau', n);
  return params.toString();
}

// L'app parle en jours avant l'objectif, pas en semaines (décisions coach du 19/10/2026 : « on parlera plutôt en J- en
// se basant sur l'objectif », pour tous, plans achetés compris) : « J-61 » ; une semaine se dit par son lundi, « 19/10 ».
export const jMoins = (de: string, course: string) => `J-${Math.max(0, joursEntre(de, course))}`;
export const jourMois = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
