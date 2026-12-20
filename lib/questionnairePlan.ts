/**
 * LE QUESTIONNAIRE D'ACHAT EN NEUF ÉCRANS (maquette validée le 13/12, décisions 522 à 527 ; renfo 631 ; refus 690) : les
 * textes, les bornes, ce qui manque à chaque écran et ce qui part au moteur (POST /v1/plan-vendu). Pur : sans réseau, sans
 * navigateur, partagé par l'écran et ses tests. Le moteur reste l'arbitre : ces contrôles redisent les siens (moteur/plan_vendu.py)
 * pour ramener à la bonne question avant l'appel. La santé et la case du format ne partent jamais.
 */
import { lireCoteSaisie } from '@/lib/cote';

export const JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'] as const;
export const JOURS_COURTS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
export const CRANS = ['jamais', 'parfois', 'regulier'] as const;
export type Cran = (typeof CRANS)[number];
export const NOMS_CRANS = ['Jamais', 'De temps en temps', 'Régulièrement'];
export const NOMS_RENFO = ['jamais', 'de temps en temps', 'régulièrement'];
// Les clés du moteur (/v1/config, terrain_de_jeu) ; les libellés sont ceux de la maquette.
export const TERRAINS = [
  { cle: 'plat', libelle: 'Plat (ville, plaine)' },
  { cle: 'vallonne', libelle: 'Vallonné' },
  { cle: 'montagne', libelle: 'Montagne' },
] as const;
export const NB_ETAPES = 9;
export const ETAPE_RECAP = 10;

export const ECRANS: { titre: string; sous: string }[] = [
  { titre: 'On construit ta prépa ?', sous: 'Neuf étapes, cinq minutes. Ta course, ton point de départ, ton terrain, tes jours : chaque réponse sert à construire ton plan sur mesure.' },
  { titre: 'Faisons connaissance', sous: 'Pour t’envoyer ton plan, et t’appeler par ton prénom.' },
  { titre: 'c’est quoi le projet ?', sous: 'Parle-nous de ta course.' },
  { titre: 'Un mot sur ta santé', sous: 'Deux questions rapides, pour partir du bon pied.' },
  { titre: 'Ta formule', sous: 'Dès qu’on connaît ta course, on sait quelles formules lui vont.' },
  { titre: 'D’où tu pars', sous: 'Choisis le profil qui te ressemble le plus : il règle les deux curseurs. Tu peux les déplacer ensuite.' },
  { titre: 'Ta sortie longue de départ', sous: 'Ton plan démarre de ce que tu cours aujourd’hui.' },
  { titre: 'Ta semaine type', sous: 'Dis-nous quand tu peux courir. Ton plan s’y tient jusqu’au jour J.' },
  { titre: 'Ton terrain de jeu', sous: 'Pas besoin d’habiter à la montagne : on fait avec ce que tu as autour de toi.' },
  { titre: 'Dernière ligne droite', sous: 'Encore une chose et on écrit ta prépa.' },
  { titre: 'Ta prépa, en un coup d’œil', sous: 'Vérifie, et c’est parti. Tes séances arrivent dans ton Nolio.' },
];

export const PROFILS: { nom: string; texte: string; intensite: Cran; mecanique: Cran }[] = [
  { nom: 'Je découvre', texte: 'Tu cours surtout en footing. Le fractionné et les côtes ? On va faire les présentations.', intensite: 'jamais', mecanique: 'jamais' },
  { nom: 'Je viens de la route', texte: 'Le fractionné et le seuil, tu connais par cœur. Le dénivelé, c’est nouveau pour tes jambes.', intensite: 'regulier', mecanique: 'jamais' },
  { nom: 'Je cours aux sensations', texte: 'Des chemins, des côtes, des trails : tes jambes ont l’habitude. Le fractionné ? Ta montre n’en a jamais vu.', intensite: 'jamais', mecanique: 'regulier' },
  { nom: 'J’y prends goût', texte: 'Un peu de fractionné, quelques côtes, quand l’envie te prend.', intensite: 'parfois', mecanique: 'parfois' },
  { nom: 'Ça traîne pas sur les sentiers', texte: 'Du fractionné ou du seuil presque chaque semaine, du dénivelé régulièrement : le trail, c’est ta routine.', intensite: 'regulier', mecanique: 'regulier' },
];
export const profilDe = (intensite: string, mecanique: string): number | null => {
  const i = PROFILS.findIndex((p) => p.intensite === intensite && p.mecanique === mecanique);
  return i < 0 ? null : i;
};

const QUI: Record<Cran, string> = { jamais: 'quelqu’un qui n’en fait jamais', parfois: 'quelqu’un qui en fait de temps en temps', regulier: 'quelqu’un qui en fait régulièrement' };
export const ditIntensite = (v: Cran) => `Tes séances de fractionné et de seuil démarrent à un niveau, et montent jusqu’à un plafond, faits pour ${QUI[v]}.${v === 'jamais' ? ' Le choix de tes séances en tient compte aussi.' : ''}`;
export const ditMecanique = (v: Cran) => `Tes côtes, tes descentes et les sauts de ton renfo sont dosés pour ${QUI[v]}. Les allers-retours en côte en fin de sortie longue aussi.`;

export type Etat = {
  prenom: string; email: string; nolioEmail: string | null;
  courseNom: string; date: string; km: string; dplus: string; dmoins: string;
  honneur: string; refKm: string; refDplus: string; refHeures: string; refMinutes: string; heures: string; minutes: string;
  blessure: '' | 'oui' | 'non'; coeur: '' | 'oui' | 'non'; medecin: boolean;
  mois: number | null;
  intensite: Cran | ''; mecanique: Cran | ''; renfo: Cran | '';
  // La position choisie (0 à 3) ne vaut que pour la course et la formule qui l'ont proposée (cleDesPositions).
  sl: number | null; slCle: string;
  jours: string[]; seances: number | null; jourSl: string;
  terrain: string; cote: string; tapis: '' | 'oui' | 'non';
  gpx: Record<string, unknown> | null; gpxNom: string;
};

export const ETAT_VIDE: Etat = {
  prenom: '', email: '', nolioEmail: null, courseNom: '', date: '', km: '', dplus: '', dmoins: '', honneur: '', refKm: '', refDplus: '', refHeures: '', refMinutes: '',
  heures: '', minutes: '', blessure: '', coeur: '', medecin: false, mois: null, intensite: '', mecanique: '', renfo: '', sl: null, slCle: '',
  jours: [], seances: null, jourSl: '', terrain: '', cote: '', tapis: '', gpx: null, gpxNom: '',
};

/** Ce qui reste sur l'appareil entre deux visites : ni la santé, ni la case sur l'honneur (440). */
export function brouillonDe(e: Etat): Partial<Etat> {
  const { blessure, coeur, medecin, honneur, ...reste } = e;
  void blessure; void coeur; void medecin; void honneur;
  return reste;
}
export function etatDuBrouillon(brut: unknown): Etat {
  if (!brut || typeof brut !== 'object' || Array.isArray(brut)) return ETAT_VIDE;
  const b = brut as Record<string, unknown>;
  const e: Record<string, unknown> = { ...ETAT_VIDE };
  for (const cle of Object.keys(brouillonDe(ETAT_VIDE))) {
    const v = b[cle];
    const vide = (ETAT_VIDE as Record<string, unknown>)[cle];
    if (v === undefined || v === null) continue;
    if (cle === 'jours') { if (Array.isArray(v)) e[cle] = JOURS.filter((j) => v.includes(j)); continue; }
    if (vide === null ? (cle === 'gpx' ? typeof v === 'object' : cle === 'nolioEmail' ? typeof v === 'string' : typeof v === 'number') : typeof v === typeof vide) e[cle] = v;
  }
  return e as Etat;
}

export function nombre(brut: string): number | null {
  const s = brut.trim().replace(',', '.');
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}
const nombreFr = (v: number) => v.toLocaleString('fr-FR', { maximumFractionDigits: 1 });

/** La durée saisie en heures ; null tant que rien n'est écrit ou si les minutes débordent. */
export function dureeH(heures: string, minutes: string): number | null {
  if (!heures.trim() && !minutes.trim()) return null;
  const h = nombre(heures) ?? (heures.trim() ? null : 0);
  const m = nombre(minutes) ?? (minutes.trim() ? null : 0);
  if (h === null || m === null || h < 0 || m < 0 || m > 59 || !Number.isInteger(h) || !Number.isInteger(m)) return null;
  return h + m / 60;
}
export const hm = (h: number) => {
  const t = Math.round(h * 60);
  return `${Math.floor(t / 60)} h ${String(t % 60).padStart(2, '0')}`;
};
/** Des minutes en « 45 min », « 1 h 05 », « 2 h ». */
export const duMin = (x: number) => (x < 60 ? `${x} min` : x % 60 ? `${Math.floor(x / 60)} h ${String(x % 60).padStart(2, '0')}` : `${x / 60} h`);

export const kmEffort = (km: string, dplus: string): number | null => {
  const k = nombre(km);
  const d = dplus.trim() ? nombre(dplus) : 0;
  return k !== null && k > 0 && d !== null && d >= 0 ? k + d / 100 : null;
};

export type Format = { code: 'TC' | 'TM' | 'TL' | 'UT'; nom: string; min: number; avant: string | null };
export function formatDe(km: string): Format | null {
  const k = nombre(km);
  if (k === null || k <= 0) return null;
  if (k < 30) return { code: 'TC', nom: 'trail court', min: 3, avant: null };
  if (k < 60) return { code: 'TM', nom: 'trail marathon', min: 3, avant: 'un trail court' };
  if (k < 100) return { code: 'TL', nom: 'trail long', min: 4, avant: 'un trail marathon' };
  return { code: 'UT', nom: 'ultra', min: 4, avant: 'un trail long' };
}
export const SEANCES_MAX = 6;

export const formulesDe = (h: number): number[] => (h < 2 ? [3, 4] : h < 4 ? [3, 4, 6] : h <= 10 ? [4, 6] : [6]);

const JOUR_MS = 86_400_000;
const enUtc = (iso: string) => (/^\d{4}-\d{2}-\d{2}$/.test(iso) ? Date.parse(`${iso}T00:00:00Z`) : NaN);
const lundiDe = (t: number) => t - ((new Date(t).getUTCDay() + 6) % 7) * JOUR_MS;
export const dateFr = (t: number) => {
  const d = new Date(t);
  return `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${d.getUTCFullYear()}`;
};

/** La semaine 1 d'une formule, à rebours depuis la course (442) ; entamée : elle aurait dû commencer (466). */
export function debutFormule(date: string, mois: number, aujourdhui: string): { debut: number; semaines: number; entamee: boolean } | null {
  const course = enUtc(date);
  const jour = enUtc(aujourdhui);
  if (Number.isNaN(course) || Number.isNaN(jour)) return null;
  const semaines = mois === 3 ? 12 : mois === 4 ? 16 : 24;
  const debut = lundiDe(course) - (semaines - 1) * 7 * JOUR_MS;
  const entree = lundiDe(jour) === jour ? jour : lundiDe(jour) + 7 * JOUR_MS;
  return { debut, semaines, entamee: entree > debut };
}

/** 443 : la semaine 1 à plus de 7 jours, le plan ne s'écrit pas à l'achat mais la semaine d'avant. */
export const ecritPlusTard = (debut: number, aujourdhui: string): boolean => debut - enUtc(aujourdhui) > 7 * JOUR_MS;

// L'aide du chrono (450 à 452, CTS_CHRONO_RECHERCHE.md) : au site seulement.
const vitesseMedianeTrail = (ke: number) => (ke <= 120 ? 18.94 * ke ** -0.162 : ke <= 190 ? 8.9 * (ke / 60) ** -0.07 : 8.2 * (ke / 190) ** -0.58);
const QUANTILES = [1.645, 0.755, -0.063, -1.036]; // P5, P22,5, P52,5, P85 de la loi normale
export const NIVEAUX_CHRONO = ['Devant, avec les cadors', 'Dans le bon wagon', 'À mon rythme', 'Je profite du paysage'];
export function quatreChronos(ke: number): number[] {
  const sigma = ke < 40 ? 0.17 : 0.18;
  return QUANTILES.map((z) => ke / (vitesseMedianeTrail(ke) * Math.exp(sigma * z)));
}
/** Le chrono proposé depuis une course récente de taille proche (au plus le double en km-effort, sans nuit de plus) ; sinon null. */
export function chronoDepuisReference(e: Etat): number | null {
  const ke = kmEffort(e.km, e.dplus);
  const keRef = kmEffort(e.refKm, e.refDplus);
  const tRef = dureeH(e.refHeures, e.refMinutes);
  if (ke === null || keRef === null || !tRef || ke / keRef > 2 || keRef / ke > 2) return null;
  const t = tRef * (ke / keRef) ** 1.2;
  return t > 30 && tRef < 24 ? null : t;
}
export function aideDuChrono(e: Etat): string {
  const base = 'Une estimation suffit, personne ne te chronomètre ici. ';
  const propose = chronoDepuisReference(e);
  if (propose !== null) return `${base}Avec ta course d’avant, on te propose ${hm(Math.round(propose * 60) / 60)}.`;
  const ke = kmEffort(e.km, e.dplus);
  const t = ke ? quatreChronos(ke).map((x) => hm(x)) : null;
  return `${base}Sans elle, on te montre où finissent les coureurs sur une course comme la tienne : « ${NIVEAUX_CHRONO.join(' », « ').replace(/, « ([^«]*)$/, ' ou « $1')} ».${t ? ` Ici : ${t[0]}, ${t[1]}, ${t[2]} ou ${t[3]}.` : ''}`;
}

export function refusVitesse(e: Etat): string | null {
  const ke = kmEffort(e.km, e.dplus);
  const t = dureeH(e.heures, e.minutes);
  if (ke === null || !t) return null;
  const v = ke / t;
  return v < 3 || v > 20
    ? `Ton chrono (${hm(t)}) ne colle pas à ta course (${nombreFr(nombre(e.km)!)} km, ${nombreFr(nombre(e.dplus) ?? 0)} m de D+) : vérifie la distance, le D+ et ton chrono.`
    : null;
}

const manquante = (question: string) => `Il manque ta réponse à « ${question} » : réponds-y pour que ton plan s’écrive.`;
const horsBornes = (question: string, brut: string, bornes: string) => `Ta réponse à « ${question} » (${brut}) n’est pas lisible ou sort de ce que le plan sait écrire (${bornes}) : corrige-la pour que ton plan s’écrive.`;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const EMAIL_INVALIDE = 'L’adresse e-mail n’est pas valide : c’est là que part ton plan.';
export const BLESSURE_REFUS = 'Avec une douleur ou une blessure en cours, un plan sans suivi n’est pas adapté. Fais d’abord le point avec un professionnel de santé. Pour reprendre avec un suivi, nos coachs sont kinés du sport.';
export const COEUR_REFUS = 'Merci de nous le dire. Ces signes méritent l’avis d’un médecin avant toute préparation : un bilan, souvent avec un test d’effort, te dira si tu peux t’entraîner sans risque. Sans son feu vert, on ne peut pas te proposer de plan.';
export const COEUR_CASE = 'J’ai vu un médecin, et j’ai son accord pour m’entraîner et courir cette course.';
export const COEUR_ATTENTE = 'Reviens quand tu as son feu vert : ta prépa t’attendra.';
export const QUESTION_BLESSURE = 'Une blessure ou une douleur t’empêche de courir normalement en ce moment ?';
export const QUESTION_COEUR = 'À l’effort, as-tu déjà ressenti une douleur dans la poitrine, un malaise ou un essoufflement inhabituel, ou as-tu une maladie du cœur connue ?';
export const caseHonneur = (avant: string) => `Sur l’honneur : j’ai déjà couru ${avant}.`;
export const honneurNonCoche = (avant: string, format: string) => `Pas encore de ${avant.replace(/^un /, '')} au compteur ? C’est la marche à franchir avant un ${format}. Vise d’abord ${avant}, ou passe par le coaching individualisé pour y aller pas à pas.`;
export const PLAN_TROP_PROCHE = 'Ta course arrive trop vite pour un plan entier. Choisis une course plus lointaine.';
export const MOTEUR_MUET = 'On vérifie ton plan et notre serveur prend son temps. Réessaie dans quelques minutes : tes réponses restent là.';

/** La clé des quatre positions : la course et la formule ; null tant qu'elles ne sont pas complètes. */
export function cleDesPositions(e: Etat, mois = e.mois): string | null {
  const t = dureeH(e.heures, e.minutes);
  const km = nombre(e.km);
  const dplus = nombre(e.dplus);
  return e.date && km !== null && dplus !== null && t && mois ? [e.date, km, dplus, Math.round(t * 60), mois].join('|') : null;
}
const tempsCible = (e: Etat) => hm(dureeH(e.heures, e.minutes) ?? 0).replace(/ /g, '');
export function questionnaireDesPositions(e: Etat, mois: number): Record<string, unknown> {
  return { date_course: e.date, distance_km: nombre(e.km), dplus_m: nombre(e.dplus), temps_cible: tempsCible(e), duree_mois: mois };
}

/** Le questionnaire du moteur : rien d'autre (ni identité, ni santé, ni course de référence, ni case sur l'honneur). */
export function questionnaireDuMoteur(e: Etat): Record<string, unknown> {
  return {
    course_nom: e.courseNom.trim(), date_course: e.date, distance_km: nombre(e.km), dplus_m: nombre(e.dplus),
    ...(e.dmoins.trim() ? { dmoins_m: nombre(e.dmoins) } : {}), ...(e.gpx ? { gpx: e.gpx } : {}),
    temps_cible: tempsCible(e), criteres: { intensite: e.intensite, mecanique: e.mecanique, renfo: e.renfo }, sl_position: e.sl,
    cote_min: lireCoteSaisie(e.cote), terrain_sl: e.terrain, tapis: e.tapis,
    jours_disponibles: JOURS.filter((j) => e.jours.includes(j)), freq_hebdo: e.seances, jour_sl: e.jourSl, duree_mois: e.mois,
  };
}

/** Ce qui empêche de quitter un écran ; null : on continue. aujourdhui : AAAA-MM-JJ, à Paris. */
export function blocage(etape: number, e: Etat, aujourdhui: string): string | null {
  if (etape === 1) {
    if (!e.prenom.trim()) return manquante('ton prénom');
    if (!e.email.trim()) return manquante('ton e-mail');
    if (!EMAIL.test(e.email.trim())) return EMAIL_INVALIDE;
  }
  if (etape === 2) {
    if (!e.courseNom.trim()) return manquante('le nom de ta course');
    if (e.courseNom.trim().length > 120) return 'Le nom de ta course dépasse 120 signes : raccourcis-le.';
    if (!e.date) return manquante('la date de ta course');
    if (e.date < aujourdhui) return `Ta course est déjà passée (le ${dateFr(enUtc(e.date))}) : choisis la date d’une course à venir.`;
    for (const [brut, q, mini, maxi, bornes, facultatif] of [
      [e.km, 'la distance de ta course', 1, 500, 'de 1 à 500 km', false],
      [e.dplus, 'le dénivelé positif de ta course', 0, 30000, 'de 0 à 30 000 m', false],
      [e.dmoins, 'le dénivelé négatif de ta course', 0, 30000, 'de 0 à 30 000 m', true],
    ] as const) {
      if (!brut.trim()) { if (facultatif) continue; return manquante(q); }
      const n = nombre(brut);
      if (n === null || n < mini || n > maxi) return horsBornes(q, brut, bornes);
    }
    if (!e.heures.trim() && !e.minutes.trim()) return manquante('ton chrono visé');
    const t = dureeH(e.heures, e.minutes);
    if (t === null || t < 0.25 || t > 72) return horsBornes('ton chrono visé', `${e.heures || 0} h ${e.minutes || 0} min`, 'de 15 min à 72 h');
    const v = refusVitesse(e);
    if (v) return v;
    const f = formatDe(e.km)!;
    if (f.avant && e.honneur !== f.code) return honneurNonCoche(f.avant, f.nom);
  }
  if (etape === 3) {
    if (!e.blessure) return manquante('ta blessure ou ta douleur');
    if (e.blessure === 'oui') return BLESSURE_REFUS;
    if (!e.coeur) return manquante('ton cœur à l’effort');
    if (e.coeur === 'oui' && !e.medecin) return COEUR_ATTENTE;
  }
  if (etape === 4) {
    const t = dureeH(e.heures, e.minutes);
    const d = e.mois ? debutFormule(e.date, e.mois, aujourdhui) : null;
    if (!e.mois || !t || !formulesDe(t).includes(e.mois) || !d || d.entamee) return manquante('ta formule');
  }
  if (etape === 5) {
    if (!e.intensite) return manquante('tes séances de fractionné ou de seuil');
    if (!e.mecanique) return manquante('ton dénivelé à l’entraînement');
    if (!e.renfo) return manquante('ton renforcement');
  }
  if (etape === 6 && (e.sl === null || e.slCle !== cleDesPositions(e))) return manquante('ta sortie longue de départ');
  if (etape === 7) {
    const min = formatDe(e.km)?.min ?? 3;
    if (!e.jours.length) return manquante('tes jours pour courir');
    if (e.seances === null || e.seances < min || e.seances > Math.min(SEANCES_MAX, e.jours.length)) return manquante('ton nombre de séances par semaine');
    if (!e.jours.includes(e.jourSl)) return manquante('le jour de ta sortie longue');
  }
  if (etape === 8) {
    if (!e.terrain) return manquante('ton terrain de jeu');
    if (!e.cote.trim()) return manquante('la durée de ta plus longue côte');
    const c = lireCoteSaisie(e.cote);
    if (c === null || c > 120) return horsBornes('la durée de ta plus longue côte', e.cote, 'de 0 à 120 min');
    if (!e.tapis) return manquante('l’accès à un tapis');
  }
  if (etape === 9 && e.nolioEmail && e.nolioEmail.trim() && !EMAIL.test(e.nolioEmail.trim())) return EMAIL_INVALIDE;
  return null;
}

/** Le premier écran, avant `jusqua`, qui n'est pas en ordre ; null si tous le sont. */
export function premierEcranBloque(e: Etat, aujourdhui: string, jusqua = NB_ETAPES): number | null {
  for (let n = 1; n <= jusqua; n++) if (blocage(n, e, aujourdhui)) return n;
  return null;
}

const ECRAN_DU_CHAMP: Record<string, number> = {
  nom: 1, email: 1, course_nom: 2, date_course: 2, distance_km: 2, dplus_m: 2, dmoins_m: 2, gpx: 2, temps_cible: 2, duree_mois: 4,
  intensite: 5, mecanique: 5, renfo: 5, sl_position: 6, jours_disponibles: 7, freq_hebdo: 7, jour_sl: 7, cote_min: 8, terrain_sl: 8, tapis: 8,
};
/** La question d'un refus du moteur (`champ`) ; un champ inconnu : la course. */
export const ecranDuChamp = (champ: string): number => ECRAN_DU_CHAMP[champ] ?? 2;

// ─── La revérification avant le début (443, 444, 445) ──────────────────────

/** Ses réponses gardées à l'achat (celles que le moteur lit), remises dans le questionnaire ; la santé n'y est pas. */
export function etatDesReponses(r: Record<string, unknown>): Etat {
  const texte = (v: unknown) => (typeof v === 'number' || typeof v === 'string' ? String(v).replace('.', ',') : '');
  const [, h = '', m = ''] = /^(\d+)\s*h\s*(\d*)/.exec(String(r.temps_cible ?? '')) ?? [];
  const c = (r.criteres ?? {}) as { intensite?: Cran; mecanique?: Cran; renfo?: Cran };
  const e: Etat = {
    ...ETAT_VIDE, courseNom: String(r.course_nom ?? ''), date: String(r.date_course ?? ''), km: texte(r.distance_km), dplus: texte(r.dplus_m),
    dmoins: texte(r.dmoins_m), heures: h, minutes: m, mois: Number(r.duree_mois) || null,
    intensite: c.intensite ?? '', mecanique: c.mecanique ?? '', renfo: c.renfo ?? '',
    sl: typeof r.sl_position === 'number' ? r.sl_position : null, jours: JOURS.filter((j) => (r.jours_disponibles as string[] | undefined)?.includes(j)),
    seances: Number(r.freq_hebdo) || null, jourSl: String(r.jour_sl ?? ''), terrain: String(r.terrain_sl ?? ''), cote: texte(r.cote_min),
    tapis: r.tapis === 'oui' || r.tapis === 'non' ? r.tapis : '',
  };
  return { ...e, slCle: cleDesPositions(e) ?? '' };
}

// Les écrans qui se revérifient : « D'où tu pars » à « Ton terrain de jeu ».
export const ECRANS_REVUS = [5, 6, 7, 8] as const;
