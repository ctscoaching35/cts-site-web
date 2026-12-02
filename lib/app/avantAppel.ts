/**
 * « AVANT L'APPEL » (demande de coaching refondue, décision du coach du 02/12/2026) : ce que la personne dit de son parcours pour que le coach
 * prépare l'appel. Rangé dans UNE clé du profil du dossier, `profil.avant_appel` (un objet de textes), JAMAIS envoyé au moteur (lib/app/profilEntrainement.ts : absent de CLES).
 * Pur : aucun réseau, aucune base. La demande l'y met à l'acceptation (lib/app/demandePreremplie.ts) ; le coach le relit et le modifie sur la carte d'identité.
 *
 * Gardées aussi par le dossier, jamais envoyées au moteur (étape 5, plus tard) : le volume et la plus longue sortie déclarés, les glucides par heure.
 */
import { QUESTIONS_COACHING as Q, type ReponsesCoaching } from './coachingRegles';
import { estExperience } from './profilGratuit';

export const CHAMPS_AVANT_APPEL = ['depuis', 'experience_trail', 'courses_marquantes', 'objectif_court', 'objectif_moyen', 'objectif_long', 'attentes', 'naissance', 'ville'] as const;
export type ChampAvantAppel = (typeof CHAMPS_AVANT_APPEL)[number];
export type AvantAppel = Partial<Record<ChampAvantAppel, string>>;

// Les clés du profil que ni le formulaire du coach (enregistrerProfil) ni celui de l'athlète (modifierMonProfil) ne posent en entier : elles
// traversent un enregistrement sans se perdre (lib/app/profilEntrainement.ts, lireProfil). Aucune n'est envoyée au moteur.
export const CLES_GARDEES = ['volume_hebdo_actuel', 'sortie_longue_actuelle', 'glucides_cible', 'avant_appel'] as const;

const MAX: Record<ChampAvantAppel, number> = { depuis: 20, experience_trail: 30, courses_marquantes: 400, objectif_court: 300, objectif_moyen: 300, objectif_long: 300, attentes: 800, naissance: 4, ville: 80 };
const net = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\r/g, '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, max) : '');

// Ce que la demande met dans `avant_appel` : seulement les réponses données (une valeur vide n'a pas de clé). La naissance se garde en texte.
export function avantAppelDeLaDemande(r: Partial<ReponsesCoaching>): AvantAppel | null {
  const brut: Record<ChampAvantAppel, unknown> = {
    depuis: r.course_depuis, experience_trail: r.experience_trail, courses_marquantes: r.courses_marquantes, objectif_court: r.objectif_court, objectif_moyen: r.objectif_moyen,
    objectif_long: r.objectif_long, attentes: r.attentes, naissance: r.naissance != null ? String(r.naissance) : '', ville: r.ville,
  };
  const out: AvantAppel = {};
  for (const c of CHAMPS_AVANT_APPEL) {
    const v = net(brut[c], MAX[c]);
    if (v) out[c] = v;
  }
  return Object.keys(out).length ? out : null;
}

// Un `avant_appel` lu dans un profil : un objet de textes connus, sinon rien.
export function lireAvantAppel(brut: unknown): AvantAppel {
  if (!brut || typeof brut !== 'object' || Array.isArray(brut)) return {};
  const o = brut as Record<string, unknown>;
  const out: AvantAppel = {};
  for (const c of CHAMPS_AVANT_APPEL) {
    const v = net(o[c], MAX[c]);
    if (v) out[c] = v;
  }
  return out;
}

// Le formulaire de la carte : les neuf champs, contrôlés ; vides permis (le coach complète à son rythme).
export function lireFormAvantAppel(form: { get(nom: string): unknown }, anneeCourante: number): { avant: AvantAppel } | { erreur: string } {
  // Seuls les champs posés comptent ; un champ posé vide s'efface (valeur « »).
  const out: AvantAppel = {};
  for (const c of CHAMPS_AVANT_APPEL) if (form.get(c) !== null && form.get(c) !== undefined) out[c] = net(form.get(c), MAX[c]);
  if (out.depuis && !Q.avantAppel.depuisChoix.some((x) => x.cle === out.depuis)) out.depuis = '';
  if (out.experience_trail && !estExperience(out.experience_trail)) out.experience_trail = '';
  if (out.naissance) {
    const n = Number(out.naissance);
    if (!Number.isInteger(n) || n < 1930 || n > anneeCourante - 15) return { erreur: Q.avantAppel.carte.illisible };
  }
  return { avant: out };
}

// Le profil entier, avec `avant_appel` fusionné : un champ posé remplace celui d'avant (vide : il s'efface), un champ non posé reste ; les autres clés du profil restent.
export function profilAvecAvantAppel<P extends Record<string, unknown>>(profil: P | null | undefined, avant: AvantAppel): P & { avant_appel?: AvantAppel } {
  const ancien = lireAvantAppel(profil?.avant_appel);
  const fusion: AvantAppel = { ...ancien };
  for (const c of CHAMPS_AVANT_APPEL) {
    if (avant[c] === undefined) continue;
    if (avant[c]) fusion[c] = avant[c];
    else delete fusion[c];
  }
  const sans = { ...(profil ?? {}) } as Record<string, unknown>;
  delete sans.avant_appel;
  return { ...sans, ...(Object.keys(fusion).length ? { avant_appel: fusion } : {}) } as P & { avant_appel?: AvantAppel };
}
