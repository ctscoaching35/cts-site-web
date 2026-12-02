/**
 * LE DOSSIER UNIQUE DE L'ATHLÈTE, étape 6 (décision du coach du 02/12/2026) : quand le coach accepte une demande de coaching, ce que la
 * personne a déjà répondu est repris dans le profil du dossier (tracé « demande »), au lieu de tout ressaisir ; et le formulaire
 * d'objectif de sa page s'ouvre rempli de sa course. Fonctions pures (aucune base) : l'action et la page les appellent.
 *
 * Repris : les jours où il peut s'entraîner, le jour de sortie longue, le nombre de séances, la côte en minutes, le tapis. Les formats
 * sont ceux du formulaire du profil (lireProfil) : jours en noms entiers (« lundi »), séances en texte (« 3 »), côte en minutes (« 12 »).
 * Jamais repris : la santé, le téléphone, les moments d'appel, la montre, Nolio, ce qu'il attend, le mot, la naissance, la ville, le niveau.
 */
import { lireCote, terrainDeLaCote } from '../cote';
import { JOURS, TAPIS_AVEC_PENTE_DEPUIS, type ObjectifDemande, type ReponsesCoaching } from './coachingRegles';


type Profil = Record<string, string | string[]>;
const NOM_DU_JOUR: Record<string, string> = { lun: 'lundi', mar: 'mardi', mer: 'mercredi', jeu: 'jeudi', ven: 'vendredi', sam: 'samedi', dim: 'dimanche' };

// Le profil du dossier, complété de ce que dit la demande ; `ancien` (le profil déjà dans le dossier) garde toutes ses clés, les clés
// reprises l'emportent seulement sur les siennes. null si la demande n'apporte rien.
export function profilDepuisLaDemande(r: Partial<ReponsesCoaching>, envoyeeLe: string, ancien?: Profil | null): Profil | null {
  const repris: Profil = {};
  const jours = JOURS.map((j) => j.cle).filter((j) => Array.isArray(r.jours) && r.jours.includes(j)).map((j) => NOM_DU_JOUR[j]);
  if (jours.length) repris.jours_disponibles = jours;
  // « Peu importe » : pas de valeur. Un jour hors de ses jours disponibles n'est pas repris (le formulaire du profil le refuserait).
  const sl = typeof r.jour_sl === 'string' ? NOM_DU_JOUR[r.jour_sl] : undefined;
  if (sl && jours.includes(sl)) repris.jour_sl = sl;
  const freq = r.seances === '5_plus' ? 5 : Number(r.seances);
  if (Number.isInteger(freq) && freq >= 1 && freq <= 7 && freq <= jours.length) repris.freq_hebdo = String(freq);
  const cote = r.cote_min != null && String(r.cote_min).trim() !== '' ? lireCote(r.cote_min) : null;
  const terrain = terrainDeLaCote(cote);
  if (cote !== null && terrain) { repris.cote_min = String(cote); repris.terrain = terrain; }
  if (envoyeeLe.slice(0, 10) >= TAPIS_AVEC_PENTE_DEPUIS && Array.isArray(r.terrain)) repris.tapis = r.terrain.includes('tapis') ? 'oui' : 'non';
  return Object.keys(repris).length ? { ...(ancien ?? {}), ...repris } : null;
}

// Les champs du formulaire d'objectif (questionnaire coach) préremplis de la course de la demande ; null sans course (« pas encore de course »).
// Le chrono visé n'est pas donné par la demande : il reste vide.
export function courseDeLaDemande(o: ObjectifDemande | undefined | null): Record<string, string> | null {
  if (!o || (o.kind !== 'app' && o.kind !== 'libre') || !o.nom) return null;
  return {
    course_nom: o.nom,
    ...(o.date ? { date_course: o.date } : {}),
    ...(o.distance_km ? { distance_km: String(o.distance_km) } : {}),
    ...(o.dplus_m ? { dplus_m: String(o.dplus_m) } : {}),
  };
}
