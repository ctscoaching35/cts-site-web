/**
 * LA DEMANDE DE COACHING (app gratuite, lot A2, décisions du coach du 16/11/2026) : les questions de départ, leur lecture
 * et leur contrôle. Pur : le même contrôle tourne sur le serveur (jamais cru sur parole) et sert les tests, sans réseau ni
 * base. Tout ce que lit la personne est dans QUESTIONS_COACHING (UN SEUL BLOC, à faire valider par le coach).
 */
import { coteEnClair, lireCote, TEXTES_COTE } from '../cote';
import { CRITERES, estReponseCritere, type ReponseCritere } from '../criteres';
import { lireTemps, textes as textesPlan } from '../plan';
import { pointsSaisis, TEXTES_TRAIL, type ValeursTrail } from './pointsTrail';
import { estExperience, EXPERIENCES, type Experience } from './profilGratuit';

// ─── Les textes à valider, en un bloc ─────────────────────────────────────────────────────────────────────────────────
// Les questions du coach (16/11/2026), leurs intitulés et leurs choix : VALIDÉS en bloc par le coach le 16/11/2026, voix « je »
// (les demandes ne vont qu'à Romain) ; retouches à l'usage.
type Choix = { cle: string; titre: string };
export const QUESTIONS_COACHING = {
  titre: 'Demander le coaching',
  intro: 'Quelques questions pour que je comprenne où tu en es, puis je t’appelle pour voir si on peut travailler ensemble. Aucun paiement ici. Cinq minutes au plus.',
  dejaConnu: 'Repris de ton compte : tes tests, ton expérience et tes courses sont joints à ta demande, tu ne les redonnes pas.',
  // Ta semaine : le nombre de séances, puis le volume et la plus longue sortie EN DURÉE, comme au questionnaire du plan (lib/plan.ts : même saisie, même lecture).
  semaine: {
    titre: 'Ta semaine aujourd’hui',
    seances: 'Séances par semaine',
    seancesChoix: [
      { cle: '1', titre: '1' }, { cle: '2', titre: '2' }, { cle: '3', titre: '3' }, { cle: '4', titre: '4' }, { cle: '5_plus', titre: '5 ou plus' },
    ] as Choix[],
    volume: textesPlan.charge.volume,
    volumeAide: 'En durée, par exemple 4 h ou 4 h 30.',
    volumeIllisible: 'Écris ton volume par semaine en durée, par exemple 4 h ou 4 h 30.',
    longue: textesPlan.charge.sortieLongue,
    longueAide: 'En durée aussi, par exemple 1 h 30 ou 90 min. Au moins 45 minutes.',
    longueIllisible: 'Écris ta plus longue sortie en durée, par exemple 1 h 30 ou 90 min.',
    longueCourte: 'Sous 45 minutes, ce n’est pas encore une sortie longue : écris ta plus longue sortie de ces dernières semaines.',
  },
  dispos: {
    titre: 'Tes disponibilités',
    jours: 'Les jours où tu peux t’entraîner',
    tempsSeance: 'Le temps d’une séance en semaine',
    tempsChoix: [
      { cle: 'moins_45', titre: 'Moins de 45 min' }, { cle: '45_60', titre: '45 min à 1 h' }, { cle: '60_90', titre: '1 h à 1 h 30' }, { cle: 'plus_90', titre: 'Plus de 1 h 30' },
    ] as Choix[],
    jourSl: 'Le jour possible pour la sortie longue',
    jourSlIndifferent: 'Peu importe',
  },
  terrain: {
    titre: 'Ton terrain',
    pres: 'Ce que tu as à portée',
    // Seul le tapis reste une case (02/12/2026 : le D+ près de chez soi, la montagne, route, chemins et escaliers sont retirés de la demande) ; la côte se dit en
    // minutes (décision du coach, entrée 188). Les anciennes réponses gardent leurs titres (`avant`, plus bas).
    presChoix: [{ cle: 'tapis', titre: 'Tapis de course avec pente' }] as Choix[],
    cote: TEXTES_COTE,
  },
  objectif: {
    titre: 'Ton objectif',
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
  // Ton entraînement : les deux critères et les quatre points forts et faibles reprennent mot pour mot ceux du plan (lib/criteres.ts) et de l'app (lib/app/pointsTrail.ts).
  entrainement: {
    titre: 'Ton entraînement',
    criteres: CRITERES.map((q) => ({ champ: q.champ, question: q.question })),
    trail: TEXTES_TRAIL.ton,
  },
  // Avant l'appel : pour que je prépare notre appel ; rien de tout cela ne part au moteur.
  avantAppel: {
    titre: 'Avant l’appel',
    intro: 'Ces réponses sont pour moi : je les lis avant de t’appeler.',
    naissance: 'Année de naissance',
    ville: 'Ville',
    depuis: 'Depuis combien de temps tu cours ?',
    depuisChoix: [
      { cle: 'moins_1', titre: 'Moins d’un an' }, { cle: '1_3', titre: '1 à 3 ans' },
      { cle: '3_5', titre: '3 à 5 ans' }, { cle: 'plus_5', titre: 'Plus de 5 ans' },
    ] as Choix[],
    experience: 'Ton expérience en trail',
    marquantes: 'Tes courses les plus marquantes',
    marquantesAide: 'Distance, D+, temps : par exemple « Trail de 42 km, 1 800 m D+, 5 h 40 ».',
    moyen: 'Ton objectif à moyen terme',
    long: 'Ton objectif à long terme',
    termeAide: 'Quelques mots, 300 signes au plus. Facultatif.',
    attentes: 'Ce que tu attends d’un coach',
    attentesAide: 'En quelques mots, si tu veux.',
    // La carte d'identité du coach (components/app/CarteIdentite.tsx) : le bloc et ses lignes.
    carte: {
      titre: 'Avant l’appel',
      depuis: 'Court depuis', experience: 'Expérience en trail', marquantes: 'Courses marquantes', moyen: 'Objectif à moyen terme', long: 'Objectif à long terme',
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
    titre: 'Pour t’appeler',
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
  apres: 'C’est envoyé. Je t’appelle dans la semaine, à l’un des moments que tu as choisis.',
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
const CLES_JOURS = JOURS.map((j) => j.cle) as readonly string[];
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
// Le chrono visé (`temps_cible`, tel que saisi : « 6 h 30 ») et le D− (`dmoins_m`) sont facultatifs, sur une course de l'app comme sur une autre course ;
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
  course_depuis: string; experience_trail: Experience | null; courses_marquantes: string;
  objectif_moyen: string; objectif_long: string;
  seances: string;
  // Le volume par semaine et la plus longue sortie, EN DURÉE, tels que saisis (« 4h30 ») : les mêmes clés et la même lecture que le questionnaire du plan.
  volume_hebdo_actuel: string; sortie_longue_actuelle: string;
  // Les deux critères (même texte et mêmes valeurs qu'au plan) et les quatre points forts et faibles en trail (ceux qui sont donnés).
  critere_intensite: ReponseCritere; critere_denivele: ReponseCritere;
  // Le tapis seul ; une demande d'avant garde aussi route, chemins, escaliers.
  terrain: string[];
  // La plus longue côte, en minutes (un nombre d'au moins 1) ; vide si elle n'est pas donnée (une demande d'avant le 23/11/2026).
  cote_min: string;
  // Les glucides par heure, en grammes (facultatif) ; absent sinon.
  glucides_cible?: string;
  objectif: ObjectifDemande;
  jours: string[]; temps_seance: string; jour_sl: string;
  montre: string; nolio: string;
  attentes: string;
  // D'AVANT le 02/12/2026.
  heures?: number; longue?: string; dplus_pres?: string; montagne?: string; vise?: string; vise_autre?: string; mot?: string;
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

// Le plancher de la plus longue sortie : 45 min, comme au questionnaire du plan (lib/plan.ts, alerteSortieLongue ; CONTRAT_API_CTS.md §4).
export const PLANCHER_SORTIE_LONGUE_H = 0.75;

// Ce que le navigateur envoie, lu et contrôlé. experienceConnue : l'expérience du profil gratuit (alors non redemandée) ;
// courseDuCompte : la course de l'app choisie, relue en base (le serveur ne croit pas le nom ni la date envoyés) ou null.
export function lireDemande(
  brut: unknown,
  options: { experienceConnue: Experience | null; anneeCourante: number; coursesDuCompte: { id: string; nom: string; date: string | null; distance_km: number | null; dplus_m: number | null }[] },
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
  if (!dans(Q.avantAppel.depuisChoix, o.course_depuis)) return manque('depuis combien de temps tu cours');
  let experience: Experience | null = options.experienceConnue;
  if (!experience) {
    if (!estExperience(o.experience_trail)) return manque('ton expérience en trail');
    experience = o.experience_trail;
  }
  if (!dans(Q.semaine.seancesChoix, o.seances)) return manque('ton nombre de séances par semaine');
  // Le volume et la plus longue sortie, en durée : la même lecture que le questionnaire du plan (lireTemps) et son plancher de 45 min.
  const volume = texte(o.volume_hebdo_actuel, 20);
  const hVolume = lireTemps(volume);
  if (hVolume === null || !(hVolume > 0) || hVolume > 40) return { ok: false, message: Q.semaine.volumeIllisible };
  const sortie = texte(o.sortie_longue_actuelle, 20);
  const hSortie = lireTemps(sortie);
  if (hSortie === null || !(hSortie > 0) || hSortie > 24) return { ok: false, message: Q.semaine.longueIllisible };
  if (hSortie < PLANCHER_SORTIE_LONGUE_H - 1e-9) return { ok: false, message: Q.semaine.longueCourte };
  // Les deux critères sont obligatoires, comme au plan.
  if (!estReponseCritere(o.critere_intensite)) return manque('ta réponse sur le fractionné ou le seuil');
  if (!estReponseCritere(o.critere_denivele)) return manque('ta réponse sur le dénivelé');
  const points = pointsSaisis((champ) => o[champ]);
  const terrain = (Array.isArray(o.terrain) ? o.terrain : []).filter((x: unknown): x is string => dans(Q.terrain.presChoix, x));
  // Les glucides par heure : facultatifs, en grammes.
  const glDonne = o.glucides_cible != null && String(o.glucides_cible).trim() !== '';
  const gl = glDonne ? nombre(o.glucides_cible) : null;
  if (glDonne && (gl === null || gl <= 0 || gl > 150)) return { ok: false, message: Q.objectif.glucidesIllisible };
  // La côte : facultative, mais lue ou refusée (« douze » n'est pas deviné).
  const coteDonnee = o.cote_min != null && String(o.cote_min).trim() !== '';
  const cote = coteDonnee ? lireCote(o.cote_min) : '';
  if (cote === null) return { ok: false, message: TEXTES_COTE.illisible };

  // L'objectif : une course de l'app (relue en base), une autre course, ou pas encore de course.
  let objectif: ObjectifDemande;
  const ob = (o.objectif && typeof o.objectif === 'object' ? o.objectif : {}) as Record<string, any>;
  // Le chrono visé et le D−, facultatifs, pour une course de l'app comme pour une autre.
  const tcBrut = texte(ob.temps_cible, 20);
  const hTc = tcBrut ? lireTemps(tcBrut) : null;
  if (tcBrut && (hTc === null || !(hTc > 0))) return { ok: false, message: Q.objectif.chronoIllisible };
  const dmBrut = ob.dmoins_m === '' || ob.dmoins_m == null ? null : nombre(ob.dmoins_m);
  if (ob.dmoins_m !== '' && ob.dmoins_m != null && (dmBrut === null || dmBrut < 0 || dmBrut > 50000))
    return { ok: false, message: 'Écris le D− de ta course en mètres, avec des chiffres.' };
  const facultatifs: Facultatifs = { ...(tcBrut ? { temps_cible: tcBrut } : {}), ...(dmBrut !== null ? { dmoins_m: Math.round(dmBrut) } : {}) };
  if (ob.kind === 'app') {
    const c = options.coursesDuCompte.find((x) => x.id === ob.course_id);
    if (!c) return { ok: false, message: 'Cette course n’est pas dans ton compte : choisis-en une autre.' };
    objectif = { kind: 'app', course_id: c.id, nom: c.nom, date: c.date, distance_km: c.distance_km, dplus_m: c.dplus_m, ...facultatifs };
  } else if (ob.kind === 'libre') {
    const nomCourse = texte(ob.nom, 120);
    if (!nomCourse) return manque('le nom de ta course');
    const date = ob.date ? dateIso(ob.date) : null;
    if (ob.date && !date) return { ok: false, message: 'Choisis la date de ta course dans le calendrier.' };
    const km = ob.distance_km === '' || ob.distance_km == null ? null : nombre(ob.distance_km);
    const dp = ob.dplus_m === '' || ob.dplus_m == null ? null : nombre(ob.dplus_m);
    if ((km !== null && (km <= 0 || km > 1000)) || (dp !== null && (dp < 0 || dp > 50000)))
      return { ok: false, message: 'Écris la distance de ta course en km et son D+ en mètres, avec des chiffres.' };
    objectif = { kind: 'libre', nom: nomCourse, date, distance_km: km, dplus_m: dp === null ? null : Math.round(dp), ...facultatifs };
  } else if (ob.kind === 'aucune') objectif = { kind: 'aucune' };
  else return manque('ton objectif (ou « pas encore de course »)');

  const jours = CLES_JOURS.filter((j) => Array.isArray(o.jours) && o.jours.includes(j));
  if (!jours.length) return manque('les jours où tu peux t’entraîner');
  if (!dans(Q.dispos.tempsChoix, o.temps_seance)) return manque('le temps d’une séance en semaine');
  const jourSl = o.jour_sl === 'peu_importe' || (typeof o.jour_sl === 'string' && CLES_JOURS.includes(o.jour_sl)) ? String(o.jour_sl) : 'peu_importe';
  if (!dans(Q.montre.typeChoix, o.montre)) return manque('ta montre');
  if (!dans(Q.montre.nolioChoix, o.nolio)) return manque('ta réponse sur Nolio');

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
        nom, naissance, ville, course_depuis: o.course_depuis, experience_trail: options.experienceConnue ? null : experience,
        courses_marquantes: paragraphes(o.courses_marquantes, 400),
        objectif_moyen: paragraphes(o.objectif_moyen, 300), objectif_long: paragraphes(o.objectif_long, 300),
        seances: o.seances, volume_hebdo_actuel: volume, sortie_longue_actuelle: sortie,
        critere_intensite: o.critere_intensite, critere_denivele: o.critere_denivele,
        terrain, cote_min: String(cote), ...(gl !== null ? { glucides_cible: String(Math.round(gl)) } : {}),
        objectif, ...points,
        jours, temps_seance: o.temps_seance, jour_sl: jourSl, montre: o.montre, nolio: o.nolio,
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
