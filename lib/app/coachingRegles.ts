/**
 * LA DEMANDE DE COACHING (app gratuite, lot A2, décisions du coach du 16/11/2026) : les questions de départ, leur lecture
 * et leur contrôle. Pur : le même contrôle tourne sur le serveur (jamais cru sur parole) et sert les tests, sans réseau ni
 * base. Tout ce que lit la personne est dans QUESTIONS_COACHING (UN SEUL BLOC, à faire valider par le coach).
 */
import { coteEnClair, TEXTES_COTE } from '../cote';
import { CRITERES, type ReponseCritere } from '../criteres';
import { lireTemps, textes as textesPlan } from '../plan';
import { TEXTES_TRAIL, type ValeursTrail } from './pointsTrail';
import { estExperience, EXPERIENCES, type Experience } from './profilGratuit';

// ─── Les textes à valider, en un bloc ─────────────────────────────────────────────────────────────────────────────────
// Les questions du coach (16/11/2026), leurs intitulés et leurs choix : VALIDÉS en bloc par le coach le 16/11/2026, voix « je »
// (les demandes ne vont qu'à Romain) ; retouches à l'usage.
type Choix = { cle: string; titre: string };
export const QUESTIONS_COACHING = {
  titre: 'Demander le coaching',
  intro: 'Nous sommes deux kinés du sport, Juliette et Romain. Quelques questions pour comprendre où tu en es et ce que tu vises, puis on t’appelle pour voir si on peut travailler ensemble. Aucun paiement ici, cinq minutes au plus.',
  dejaConnu: 'Repris de ton compte : tes tests et tes courses sont joints à ta demande, tu ne les redonnes pas.',
  // Ta semaine : le nombre de séances, puis le volume et la plus longue sortie EN DURÉE, comme au questionnaire du plan (lib/plan.ts : même saisie, même lecture).
  semaine: {
    titre: 'Ta semaine',
    seances: 'Séances par semaine',
    seancesChoix: [
      { cle: '1', titre: '1' }, { cle: '2', titre: '2' }, { cle: '3', titre: '3' }, { cle: '4', titre: '4' }, { cle: '5_plus', titre: '5 ou plus' },
    ] as Choix[],
    volume: textesPlan.charge.volume,
    volumeAide: 'En durée, par exemple 4 h ou 4 h 30.',
    volumeIllisible: 'Écris ton volume par semaine en durée, par exemple 4 h ou 4 h 30.',
    longue: textesPlan.charge.sortieLongue,
    longueAide: 'En durée aussi, par exemple 1 h 30 ou 90 min.',
    longueTropLongue: 'Ta plus longue sortie récente dépasse ton volume hebdomadaire total : vérifie les deux durées.',
    longueIllisible: 'Écris ta plus longue sortie en durée, par exemple 1 h 30 ou 90 min.',
  },
  // Retirées de la demande le 02/12/2026 (le coach) : jours, temps d'une séance, jour de la sortie longue. Le questionnaire du dimanche dans Nolio les redemande et sa réponse prime.
  // Les titres restent pour LIRE une demande d'avant (affichage du coach).
  dispos: {
    tempsChoix: [
      { cle: 'moins_45', titre: 'Moins de 45 min' }, { cle: '45_60', titre: '45 min à 1 h' }, { cle: '60_90', titre: '1 h à 1 h 30' }, { cle: 'plus_90', titre: 'Plus de 1 h 30' },
    ] as Choix[],
    jourSlIndifferent: 'Peu importe',
  },
  // Retirés de la demande le 02/12/2026 (le coach : elle ne sert qu'à préparer l'appel, l'athlète les renseigne ensuite dans sa carte d'identité) : le terrain (côte, tapis),
  // les deux critères et les points forts et faibles en trail, le D−, le chrono visé et les glucides. Leurs textes restent : la carte d'identité, l'affichage d'une ancienne demande.
  terrain: {
    titre: 'Ton terrain',
    pres: 'Ce que tu as à portée',
    // Seul le tapis reste une case (02/12/2026 : le D+ près de chez soi, la montagne, route, chemins et escaliers sont retirés de la demande) ; la côte se dit en
    // minutes (décision du coach, entrée 188). Les anciennes réponses gardent leurs titres (`avant`, plus bas).
    presChoix: [{ cle: 'tapis', titre: 'Tapis de course avec pente' }] as Choix[],
    cote: TEXTES_COTE,
  },
  objectif: {
    titre: 'Tes objectifs',
    quelle: 'Ton objectif à court terme : ta course',
    deLApp: 'Une de mes courses de l’app',
    autre: 'Une autre course',
    aucune: 'Pas encore de course',
    nom: 'Nom de la course', date: 'Date', distance: 'Distance, en km', dplus: 'D+, en m', dmoins: 'D−, en m',
    chrono: 'Chrono visé',
    chronoAide: 'Un ordre de grandeur suffit, par exemple 6 h 30.',
    chronoIllisible: 'Écris ton chrono visé en durée, par exemple 6 h 30 ou 6:30.',
    facultatif: 'Facultatif',
    glucides: 'Glucides par heure en course',
    glucidesAide: 'En grammes par heure, par exemple 60. Si tu le sais.',
    glucidesIllisible: 'Écris tes glucides par heure en grammes, avec des chiffres, par exemple 60.',
  },
  // Ton entraînement (retiré de la demande le 02/12/2026, gardé pour la carte d'identité) : les deux critères et les quatre points forts et faibles reprennent mot pour mot ceux du plan (lib/criteres.ts) et de l'app (lib/app/pointsTrail.ts).
  entrainement: {
    titre: 'Ton entraînement',
    criteres: CRITERES.map((q) => ({ champ: q.champ, question: q.question })),
    trail: TEXTES_TRAIL.ton,
  },
  // Les sections de la demande, dans l'ordre (02/12/2026) : 01 Qui tu es, 02 Ton expérience, 03 Ta semaine, 04 Tes objectifs, 05 Ce que tu attends du coaching,
  // 06 Ta santé, 07 Pour l'appel (la montre et Nolio ne sont plus demandés depuis le 02/12/2026 ; les textes restent pour lire une ancienne demande).
  sections: { qui: 'Qui tu es', experience: 'Ton expérience', attentes: 'Ce que tu attends du coaching' },
  // Avant l'appel : pour qu'on prépare notre appel ; rien de tout cela ne part au moteur.
  avantAppel: {
    titre: 'Avant l’appel',
    intro: 'Ces réponses sont pour nous : on les lit avant de t’appeler.',
    naissance: 'Année de naissance',
    ville: 'Ville',
    accord: 'Je suis majeur (ou j’ai l’accord de mon représentant légal).',
    accordManque: 'Le coaching s’adresse aux personnes majeures : confirme que tu es majeur, ou que ton représentant légal est d’accord.',
    depuis: 'Depuis combien de temps tu cours ?',
    depuisChoix: [
      { cle: 'moins_1', titre: 'Moins d’un an' }, { cle: '1_3', titre: '1 à 3 ans' },
      { cle: '3_5', titre: '3 à 5 ans' }, { cle: 'plus_5', titre: 'Plus de 5 ans' },
    ] as Choix[],
    experience: 'Ton expérience en trail',
    marquantes: 'Tes courses les plus marquantes',
    marquantesAide: 'Distance, D+, temps : par exemple « Trail de 42 km, 1 800 m D+, 5 h 40 ».',
    court: 'Ton objectif à court terme',
    courtAide: 'Par exemple une course, avec sa date si tu la connais. 300 signes au plus.',
    moyen: 'Ton objectif à moyen terme',
    long: 'Ton objectif à long terme',
    termeAide: 'Quelques mots, 300 signes au plus. Facultatif.',
    attentes: 'Ce que tu attends d’un coach',
    attentesAide: 'En quelques mots, si tu veux.',
    // La carte d'identité du coach (components/app/CarteIdentite.tsx) : le bloc et ses lignes.
    carte: {
      titre: 'Avant l’appel',
      depuis: 'Court depuis', experience: 'Expérience en trail', marquantes: 'Courses marquantes', court: 'Objectif à court terme', moyen: 'Objectif à moyen terme', long: 'Objectif à long terme',
      attentes: 'Ce qui est attendu d’un coach', naissance: 'Année de naissance', ville: 'Ville',
      modifier: 'Enregistrer', enregistre: 'Enregistré.', illisible: 'Écris une année de naissance en quatre chiffres, par exemple 1988.',
    },
  },
  // La carte d'identité : ce que la demande ajoute au dossier, et ce qui manque.
  carte: {
    volume: 'Volume par semaine, déclaré',
    sortieLongue: 'Plus longue sortie, déclarée',
    volumeManque: 'Volume par semaine',
    sortieLongueManque: 'Plus longue sortie',
  },
  montre: {
    titre: 'Ta montre',
    type: 'Ta montre',
    typeChoix: [
      { cle: 'gps_fc', titre: 'GPS avec FC' }, { cle: 'gps', titre: 'GPS sans FC' }, { cle: 'aucune', titre: 'Pas de montre' },
    ] as Choix[],
    nolio: 'Un compte Nolio',
    nolioChoix: [{ cle: 'oui', titre: 'Oui' }, { cle: 'non', titre: 'Non' }, { cle: 'sais_pas', titre: 'Je ne sais pas' }] as Choix[],
  },
  facultatif: 'Facultatif',
  sante: {
    titre: 'Ta santé',
    facultatif: 'Facultatif',
    label: 'Une douleur ou une blessure des 12 derniers mois, ou un suivi médical qui compte pour l’entraînement',
    consentement: 'J’accepte que City to Summit garde ces informations de santé pour préparer notre appel et mon coaching. Sans suite, elles sont effacées 3 mois après ma demande.',
    sansCase: 'Sans cette case, rien sur ta santé n’est envoyé ni gardé : tu peux en parler au téléphone.',
  },
  appel: {
    titre: 'Pour l’appel',
    nom: 'Prénom et nom',
    telephone: 'Ton téléphone',
    moments: 'Les moments où tu peux répondre',
    momentsAide: 'Au moins un.',
  },
  // Les réponses d'AVANT le 02/12/2026 (la demande d'alors posait d'autres questions) : lues et montrées au coach, plus posées.
  avant: {
    terrainChoix: [{ cle: 'route', titre: 'Route ou plat' }, { cle: 'chemins', titre: 'Chemins' }, { cle: 'escaliers', titre: 'Escaliers' }] as Choix[],
    montagneChoix: [
      { cle: 'jamais', titre: 'Jamais' }, { cle: 'quelques_we', titre: 'Quelques week-ends par an' }, { cle: 'souvent', titre: 'Souvent' },
    ] as Choix[],
    viseChoix: [
      { cle: 'finir', titre: 'Finir' }, { cle: 'chrono', titre: 'Un chrono' }, { cle: 'progresser', titre: 'Progresser' }, { cle: 'autre', titre: 'Autre' },
    ] as Choix[],
  },
  envoyer: 'Envoyer ma demande',
  metAJour: 'Mettre ma demande à jour',
  apres: 'C’est envoyé. On t’appelle dans la semaine, à l’un des moments que tu as choisis.',
  apresSuite: 'En attendant, continue à courir comme d’habitude : ton profil, tes courses et la bibliothèque restent là.',
  deja: 'Ta demande est déjà envoyée. Tu peux la mettre à jour : elle remplace la précédente.',
  ensuite: 'Un appel, pour voir si on peut travailler ensemble. Aucun engagement.',
  effacement: 'Une demande sans suite est effacée au bout de 3 mois. Tu peux aussi l’effacer toi-même, à tout moment, depuis ton compte.',
  compte: {
    titre: 'Ta demande de coaching',
    envoyeeLe: (date: string) => `Envoyée le ${date}.`,
    effacer: 'Effacer ma demande',
    efface: 'Ta demande est effacée.',
  },
};

// ─── Les jours et les moments d'appel ─────────────────────────────────────────────────────────────────────────────────
export const JOURS = [
  { cle: 'lun', titre: 'Lundi', court: 'L' }, { cle: 'mar', titre: 'Mardi', court: 'M' }, { cle: 'mer', titre: 'Mercredi', court: 'M' },
  { cle: 'jeu', titre: 'Jeudi', court: 'J' }, { cle: 'ven', titre: 'Vendredi', court: 'V' }, { cle: 'sam', titre: 'Samedi', court: 'S' },
  { cle: 'dim', titre: 'Dimanche', court: 'D' },
] as const;
export const PLAGES = [{ cle: 'matin', titre: 'Matin' }, { cle: 'midi', titre: 'Midi' }, { cle: 'soir', titre: 'Soir' }] as const;
export const CLES_MOMENTS: string[] = JOURS.flatMap((j) => PLAGES.map((p) => `${j.cle}_${p.cle}`));

// « lun_matin » en « lundi matin ».
export function momentEnClair(cle: string): string {
  const [j, p] = cle.split('_');
  const jour = JOURS.find((x) => x.cle === j)?.titre.toLowerCase();
  const plage = PLAGES.find((x) => x.cle === p)?.titre.toLowerCase();
  return jour && plage ? `${jour} ${plage}` : cle;
}
// Les moments de la semaine, rangés dans l'ordre du lundi au dimanche : « lundi matin, mercredi soir ».
export const momentsEnClair = (moments: string[]) => CLES_MOMENTS.filter((m) => moments.includes(m)).map(momentEnClair).join(', ');

// ─── Ce que garde la demande ──────────────────────────────────────────────────────────────────────────────────────────
// Le chrono visé (`temps_cible`, tel que saisi : « 6 h 30 ») et le D− (`dmoins_m`) : D'AVANT le 02/12/2026 (plus posés), lus d'une ancienne demande ;
// absents, ils n'ont pas de clé.
type Facultatifs = { temps_cible?: string; dmoins_m?: number };
export type ObjectifDemande =
  | { kind: 'aucune' }
  | ({ kind: 'app'; course_id: string; nom: string; date: string | null; distance_km: number | null; dplus_m: number | null } & Facultatifs)
  | ({ kind: 'libre'; nom: string; date: string | null; distance_km: number | null; dplus_m: number | null } & Facultatifs);

// Ce que la demande garde. Les réponses d'avant le 02/12/2026 (heures, longue, dplus_pres, montagne, vise, vise_autre, mot) restent lisibles : elles ne
// sont plus posées, et une demande d'avant n'a pas les nouvelles (volume, sortie longue, critères, points trail, glucides, objectifs moyen et long).
export type ReponsesCoaching = {
  nom: string; naissance: number; ville: string;
  // Donné à 18 ans ou moins (année de naissance).
  accord_representant?: boolean;
  course_depuis: string; experience_trail: Experience | null; courses_marquantes: string;
  // Depuis le 02/12/2026 : trois objectifs en texte libre (le court terme est obligatoire). Une demande d'avant n'a pas `objectif_court`.
  objectif_court?: string; objectif_moyen: string; objectif_long: string;
  seances: string;
  // Le volume par semaine et la plus longue sortie, EN DURÉE, tels que saisis (« 4h30 ») : les mêmes clés et la même lecture que le questionnaire du plan.
  volume_hebdo_actuel: string; sortie_longue_actuelle: string;
  // Les deux critères (même texte et mêmes valeurs qu'au plan) et les quatre points forts et faibles en trail (ceux qui sont donnés).
  // D'AVANT le 02/12/2026 (la demande refondue ne les pose plus : l'athlète les renseigne dans sa carte d'identité) : lus, jamais exigés.
  critere_intensite?: ReponseCritere; critere_denivele?: ReponseCritere;
  // Le tapis (une demande d'avant garde aussi route, chemins, escaliers).
  terrain?: string[];
  // La plus longue côte, en minutes.
  cote_min?: string;
  // Les glucides par heure, en grammes.
  glucides_cible?: string;
  // D'AVANT le 02/12/2026 (la course structurée) : lu, jamais écrit par une nouvelle demande.
  objectif?: ObjectifDemande;
  // D'AVANT le 02/12/2026 (plus posées) : lues, jamais exigées.
  jours?: string[]; temps_seance?: string; jour_sl?: string;
  attentes: string;
  // D'AVANT le 02/12/2026.
  montre?: string; nolio?: string; heures?: number; longue?: string; dplus_pres?: string; montagne?: string; vise?: string; vise_autre?: string; mot?: string;
} & Partial<ValeursTrail>;

export type DemandeLue = {
  reponses: ReponsesCoaching;
  // La santé : texte ET date du consentement, ou ni l'un ni l'autre.
  sante: string | null; consentementSante: boolean;
  moments: string[]; telephone: string;
};

const cles = (choix: Choix[]) => choix.map((c) => c.cle);
const Q = QUESTIONS_COACHING;
const dans = (choix: Choix[], v: unknown): v is string => typeof v === 'string' && cles(choix).includes(v);
const texte = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');
// Un texte long garde ses retours à la ligne.
const paragraphes = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\r/g, '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, max) : '');
const nombre = (v: unknown): number | null => {
  const n = Number(String(v ?? '').trim().replace(/\s/g, '').replace(',', '.'));
  return String(v ?? '').trim() !== '' && Number.isFinite(n) ? n : null;
};

// Un numéro de téléphone : des chiffres, un « + » devant au besoin, 9 à 15 chiffres ; les espaces, points et tirets se perdent.
export function lireTelephone(v: unknown): string | null {
  const brut = typeof v === 'string' ? v.trim() : '';
  if (!/^\+?[\d\s.\-()]+$/.test(brut)) return null;
  const chiffres = brut.replace(/\D/g, '');
  if (chiffres.length < 9 || chiffres.length > 15) return null;
  return `${brut.startsWith('+') ? '+' : ''}${chiffres}`;
}
// Un numéro à l'écran : « 06 12 34 56 78 » pour un numéro français, tel quel sinon.
export function telephoneEnClair(t: string): string {
  const m = /^(?:0|\+33)(\d)(\d{8})$/.exec(t);
  return m ? `0${m[1]} ${m[2].replace(/(\d{2})(?=\d)/g, '$1 ').trim()}` : t;
}

const dateIso = (v: unknown): string | null => {
  const t = typeof v === 'string' ? v.trim() : '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(t)) return null;
  const d = new Date(`${t}T12:00:00Z`);
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== t ? null : t;
};

// Ce que le navigateur envoie, lu et contrôlé. experienceConnue : l'expérience du profil gratuit (alors non redemandée) ;
export function lireDemande(
  brut: unknown,
  options: { experienceConnue: Experience | null; anneeCourante: number },
): { ok: true; demande: DemandeLue } | { ok: false; message: string } {
  const o = (brut && typeof brut === 'object' ? brut : {}) as Record<string, any>;
  const manque = (quoi: string) => ({ ok: false as const, message: `Il manque ${quoi}.` });
  const nom = texte(o.nom, 100);
  if (nom.length < 2) return manque('ton prénom et ton nom');
  const naissance = nombre(o.naissance);
  if (naissance === null || !Number.isInteger(naissance) || naissance < 1930 || naissance > options.anneeCourante - 15)
    return { ok: false, message: 'Écris ton année de naissance en quatre chiffres, par exemple 1988.' };
  const ville = texte(o.ville, 80);
  if (!ville) return manque('ta ville');
  // La règle des conditions de vente : majeur, ou avec l'accord du représentant légal. L'année seule : 18 ans dans l'année se demande aussi.
  const jeune = options.anneeCourante - naissance <= 18;
  if (jeune && o.accord_parental !== true) return { ok: false, message: Q.avantAppel.accordManque };
  if (!dans(Q.avantAppel.depuisChoix, o.course_depuis)) return manque('depuis combien de temps tu cours');
  // Le niveau déclaré (Débutant, Intermédiaire, Confirmé) n'est plus demandé (le coach, 06/12/2026 : la demande reste générale, le précis vit dans « Ton profil de
  // traileur ») ; une demande d'avant qui le porte se lit encore.
  const experience: Experience | null = options.experienceConnue ?? (estExperience(o.experience_trail) ? o.experience_trail : null);
  if (!dans(Q.semaine.seancesChoix, o.seances)) return manque('ton nombre de séances par semaine');
  // Le volume et la plus longue sortie, en durée : la même lecture que le questionnaire du plan (lireTemps) ; sous 45 min, aucun refus ni avertissement (02/12, le coach).
  const volume = texte(o.volume_hebdo_actuel, 20);
  const hVolume = lireTemps(volume);
  if (hVolume === null || !(hVolume > 0) || hVolume > 40) return { ok: false, message: Q.semaine.volumeIllisible };
  const sortie = texte(o.sortie_longue_actuelle, 20);
  const hSortie = lireTemps(sortie);
  if (hSortie === null || !(hSortie > 0) || hSortie > 24) return { ok: false, message: Q.semaine.longueIllisible };
  // La règle du moteur, avec ses mots.
  if (hSortie > hVolume + 1e-9) return { ok: false, message: Q.semaine.longueTropLongue };
  // Les trois objectifs, en texte libre : le court terme est obligatoire (la prochaine course ou le prochain cap).
  const objectifCourt = paragraphes(o.objectif_court, 300);
  if (!objectifCourt) return manque('ton objectif à court terme');


  const telephone = lireTelephone(o.telephone);
  if (!telephone) return { ok: false, message: 'Écris ton numéro de téléphone avec ses 10 chiffres, par exemple 06 12 34 56 78.' };
  const moments = CLES_MOMENTS.filter((m) => Array.isArray(o.moments) && o.moments.includes(m));
  if (!moments.length) return manque('au moins un moment où t’appeler');

  // La santé : sans la case, ni le texte ni la date ne partent ; avec la case et un texte, les deux.
  const sante = o.consentement_sante === true ? paragraphes(o.sante, 1500) : '';

  return {
    ok: true,
    demande: {
      reponses: {
        ...(jeune ? { accord_representant: true } : {}),
        nom, naissance, ville, course_depuis: o.course_depuis, experience_trail: options.experienceConnue ? null : experience,
        courses_marquantes: paragraphes(o.courses_marquantes, 400),
        objectif_court: objectifCourt, objectif_moyen: paragraphes(o.objectif_moyen, 300), objectif_long: paragraphes(o.objectif_long, 300),
        seances: o.seances, volume_hebdo_actuel: volume, sortie_longue_actuelle: sortie,
        attentes: paragraphes(o.attentes, 800),
      },
      sante: sante || null, consentementSante: Boolean(sante), moments, telephone,
    },
  };
}

// ─── Le titre d'une réponse, pour le coach ────────────────────────────────────────────────────────────────────────────
// Les choix d'avant le 23/11/2026, qu'une demande déjà envoyée garde : lus, plus posés.
// Le tapis : avant cette date (jour d'envoi de la demande), l'option se disait « Tapis de course », sans « avec pente » ; une demande d'avant
// garde son ancien libellé en lecture, et son tapis n'est pas repris dans le dossier (lib/app/demandePreremplie.ts).
export const TAPIS_AVEC_PENTE_DEPUIS = '2026-12-02';
const TITRES_D_AVANT: Record<string, string> = { montees_longues: 'Montées de plus de 10 minutes', cotes_courtes: 'Côtes courtes' };
const titreDe = (choix: Choix[], cle: string) => choix.find((c) => c.cle === cle)?.titre ?? Q.avant.terrainChoix.find((c) => c.cle === cle)?.titre ?? TITRES_D_AVANT[cle] ?? cle;
export const enClair = {
  depuis: (c: string) => titreDe(Q.avantAppel.depuisChoix, c),
  seances: (c: string) => titreDe(Q.semaine.seancesChoix, c),
  terrain: (c: string, envoyeeLe?: string) => (c === 'tapis' && envoyeeLe && envoyeeLe.slice(0, 10) < TAPIS_AVEC_PENTE_DEPUIS ? 'Tapis de course' : titreDe(Q.terrain.presChoix, c)),
  montagne: (c: string) => titreDe(Q.avant.montagneChoix, c),
  // « 12 min » ; null si la demande ne la donne pas.
  cote: (c: unknown) => coteEnClair(c),
  vise: (c: string) => titreDe(Q.avant.viseChoix, c),
  tempsSeance: (c: string) => titreDe(Q.dispos.tempsChoix, c),
  montre: (c: string) => titreDe(Q.montre.typeChoix, c),
  nolio: (c: string) => titreDe(Q.montre.nolioChoix, c),
  jour: (c: string) => (c === 'peu_importe' ? Q.dispos.jourSlIndifferent : JOURS.find((j) => j.cle === c)?.titre ?? c),
  experience: (c: Experience | null) => EXPERIENCES.find((e) => e.cle === c)?.titre ?? null,
};

// Une course en une ligne : « Trail de la Côte sauvage · 14 mars 2027 · 18 km · 540 m D+ ».
export function objectifEnClair(ob: ObjectifDemande): string {
  if (ob.kind === 'aucune') return 'Pas encore de course';
  const date = ob.date ? new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' })
    .format(new Date(`${ob.date}T12:00:00Z`)).replace(/^1 /, '1er ') : null;
  const km = ob.distance_km != null ? `${ob.distance_km.toLocaleString('fr-FR')} km` : null;
  const dp = ob.dplus_m != null ? `${ob.dplus_m.toLocaleString('fr-FR')} m D+` : null;
  return [ob.nom, date, km, dp].filter(Boolean).join(' · ');
}

// L'objectif à court terme d'une demande, en une ligne : le texte d'une nouvelle demande, la course d'une ancienne ; null sans rien.
export const objectifCourtEnClair = (r: Partial<ReponsesCoaching>): string | null => r.objectif_court || (r.objectif ? objectifEnClair(r.objectif) : null);

// Le profil d'une demande sans objectif lu : les réponses d'un objet quelconque de la base, relues (la forme d'une ligne ancienne).
export function reponsesSures(brut: unknown): Partial<ReponsesCoaching> {
  return (brut && typeof brut === 'object' ? brut : {}) as Partial<ReponsesCoaching>;
}

// ─── L'effacement à 3 mois ────────────────────────────────────────────────────────────────────────────────────────────
// Une demande non acceptée s'efface 3 mois après son envoi (le passage quotidien). La borne : tout ce qui a été envoyé avant.
export const MOIS_DE_GARDE = 3;
// Décaler de n mois, le jour du mois gardé (le 31 mai moins 3 mois : le 28 février, pas le 3 mars).
function decaler(d: Date, mois: number): Date {
  const x = new Date(d.getTime());
  const jour = x.getUTCDate();
  x.setUTCDate(1);
  x.setUTCMonth(x.getUTCMonth() + mois);
  const dernier = new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth() + 1, 0)).getUTCDate();
  x.setUTCDate(Math.min(jour, dernier));
  return x;
}
export const bornePourEffacer = (maintenant: Date): string => decaler(maintenant, -MOIS_DE_GARDE).toISOString();
// La date où une demande envoyée s'efface, pour le dire à la personne.
export const effaceeLe = (envoyeeLe: string): string => decaler(new Date(envoyeeLe), MOIS_DE_GARDE).toISOString();
