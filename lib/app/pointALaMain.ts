/**
 * LE COACHÉ PROGRAMMÉ À LA MAIN REÇOIT LUI AUSSI SON POINT DU DIMANCHE (demande du coach du 26/11/2026 : « comme mes athlètes route, j'aimerais qu'ils reçoivent quand même leur Hooper et leur questionnaire de fin
 * de semaine du dimanche ; je m'appuie dessus pour leur programmation »), sous la 9.x. Le même « Ton point du dimanche » (version normale, sans question de séances clés : rien n'est écrit pour lui), posé le dimanche
 * matin pour midi, et le même rappel de 19 h s'il n'a pas répondu. Le moteur n'écrit toujours rien pour lui, et le rappel d'une séance non remontée ne le concerne pas. Le Hooper, lui, était déjà posé
 * (lib/app/dimanchesCoaches.ts). Ses réponses se lisent dans Nolio (lib/app/lectureDuPoint.ts), sans être gardées ; ses signaux du soir (fatigue, sensations,
 * effort) se gardent comme ceux des autres, avec son accord. La base ne garde que le questionnaire posé et le jour du rappel (athletes_coaches.questionnaires). Côté serveur.
 */
import { enAttenteDeProfil, estAncien } from './anciens';
import { destinataire } from './coaching';
import { HEURE_D_ENVOI, questionnaireDeFinDeSemaine, questionnaireDuDimanche } from './dimancheV9';
import type { Compte } from './ecriture';
import type { DimanchesCoache } from './hooperDuDimanche';
import { reponsesAuPoint } from './lectureDuPoint';
import { appelNolio, refusNolio } from './nolio';
import { coachesEnPause } from './pauseCoaches';
import { ajouterJours } from './plan';
import { texteDuRappelV9 } from './rappelDimancheV9';
import { relireEtGarder, seuilsSuivi } from './suivi';
import { clientService } from './supabase';

type Fiche = { id: string; coach_id: string; nolio_athlete_id: string; compte_id?: string | null; questionnaires?: DimanchesCoache | null };

// Ceux que le coach programme à la main : reliés à Nolio, en coaching, ni anciens ni fiche créée d'elle-même dont le profil attend (la règle du Hooper).
type Reglages = { programmation?: unknown; mode?: unknown; ancien_le?: unknown; en_attente_profil?: unknown; nolio_athlete_id?: unknown };
const coacheRelie = (f: Reglages): boolean => f.mode !== 'plan' && !estAncien(f) && /^usr_/.test(String(f.nolio_athlete_id ?? ''));
export const estALaMain = (f: Reglages): boolean => f.programmation === 'main' && coacheRelie(f) && !enAttenteDeProfil(f);
// Pour le point et son rappel, la fiche dont le profil attend en est aussi (le coach, 30/11/2026, « A » ; elle remplace là la décision du 12/11, le Hooper et ses signaux ne changent pas).
export const aSonPointALaMain = (f: Reglages): boolean => f.programmation === 'main' && coacheRelie(f);
// LE FILET (le coach, 30/11/2026 : des coachés n'ont rien reçu le 29/11 ; doctrine A1 : chaque athlète, chaque dimanche) : tout coaché en automatique que son plan n'a pas servi (objectif pas lancé ou sans objectif,
// saison pas encore créée, semaine d'avant non écrite, course trop loin, passage en échec ou à court de temps). Le même point que celui d'un coaché à la main.
export const estPourLeFilet = (f: Reglages): boolean => f.programmation !== 'main' && coacheRelie(f);

async function lesFiches(garde: (f: Reglages) => boolean = estALaMain): Promise<Fiche[]> {
  const { data, error } = await clientService().from('athletes_coaches').select('*').not('nolio_athlete_id', 'is', null);
  if (error) throw new Error(`fiches à la main : ${error.message}`);
  const vus = new Set<string>();
  return ((data ?? []) as (Fiche & Record<string, unknown>)[]).filter((f) => {
    if (!garde(f) || vus.has(f.nolio_athlete_id)) return false;
    vus.add(f.nolio_athlete_id);
    return true;
  });
}

const aSonAccord = async (f: Fiche): Promise<boolean> => {
  const { data } = await clientService().from('nolio_accords').select('accord_le').eq('coach_id', f.coach_id).eq('nolio_athlete_id', f.nolio_athlete_id).maybeSingle();
  return Boolean(data);
};
const garder = async (f: Fiche, plus: Partial<DimanchesCoache>) => {
  const { data } = await clientService().from('athletes_coaches').select('questionnaires').eq('id', f.id).maybeSingle();
  const { error } = await clientService().from('athletes_coaches').update({ questionnaires: { ...((data?.questionnaires ?? {}) as DimanchesCoache), ...plus } }).eq('id', f.id);
  if (error) throw new Error(`fiche : ${error.message}`);
};

async function pourChacun(budgetMs: number, quoi: string, faire: (f: Fiche) => Promise<string | null>, garde: (f: Reglages) => boolean = estALaMain, qui = 'à la main'): Promise<Compte[]> {
  const debut = Date.now();
  const comptes: Compte[] = [];
  let fiches: Fiche[];
  try {
    fiches = await lesFiches(garde);
  } catch (e) {
    return [{ plan: '', quoi, erreur: e instanceof Error ? e.message : String(e), coache: true }];
  }
  for (const f of fiches) {
    if (Date.now() - debut > budgetMs) {
      comptes.push({ plan: '', quoi: `${quoi} : temps épuisé`, coache: true });
      break;
    }
    try {
      const fait = await faire(f);
      if (fait) comptes.push({ plan: '', quoi: `${qui} : ${fait}`, coache: true });
    } catch (e) {
      comptes.push({ plan: '', quoi, erreur: e instanceof Error ? e.message : String(e), coache: true });
    }
  }
  return comptes;
}

// Le dimanche matin : « Ton point du dimanche », posé une fois, pour midi.
const poserSonPoint = async (f: Fiche, jour: string): Promise<string | null> => {
  if (f.questionnaires?.point?.jour === jour) return null;
  const d = await destinataire(f.nolio_athlete_id);
  const quiz = coachesEnPause() ? questionnaireDeFinDeSemaine() : questionnaireDuDimanche({ version: 'normale', coache: true, accord: await aSonAccord(f), aLaMain: true });
  const r = await appelNolio('POST', 'planned/quizzes/', { ...quiz, date_start: jour, hour_start: HEURE_D_ENVOI, ...(d.moi ? {} : { athletes: [d.usr] }) });
  if (r.statut !== 201 && r.statut !== 200) throw new Error(refusNolio(r, 'le questionnaire du dimanche'));
  await garder(f, { point: { jour, nolio_id: String(r.corps?.id ?? '') || null } });
  return 'point du dimanche posé';
};
export const poserLesPointsALaMain = (jour: string, budgetMs = 60_000): Promise<Compte[]> => pourChacun(budgetMs, 'point du dimanche à la main non posé', (f) => poserSonPoint(f, jour), aSonPointALaMain);
// Coaching en pause : le même point à TOUS les coachés reliés, quel que soit leur réglage (aucun ne passe plus par le questionnaire du moteur).
export const poserLesPointsDeFinDeSemaine = (jour: string, budgetMs = 60_000): Promise<Compte[]> =>
  pourChacun(budgetMs, 'point de fin de semaine non posé', (f) => poserSonPoint(f, jour), coacheRelie, 'en pause');
// servis : les athlètes que le passage de leur plan a servis (identifiants Nolio).
export const poserLesPointsDuFilet = (jour: string, servis: Set<string>, budgetMs = 60_000): Promise<Compte[]> =>
  pourChacun(budgetMs, 'point du dimanche (filet) non posé', async (f) => (servis.has(f.nolio_athlete_id) ? null : poserSonPoint(f, jour)), estPourLeFilet, 'filet');

// Le dimanche vers 19 h : le même rappel, à qui n'a pas répondu à son point posé ce matin ; un seul par dimanche (le jour se note avant l'envoi).
export const rappelerLesALaMain = (jour: string, heure: string, budgetMs = 60_000): Promise<Compte[]> => pourChacun(budgetMs, 'rappel à la main non programmé', async (f) => {
  const pose = f.questionnaires?.point;
  if (pose?.jour !== jour || f.questionnaires?.rappel === jour) return null;
  if ((await reponsesAuPoint(f.nolio_athlete_id, jour, jour, pose.nolio_id)).length) return null;
  const d = await destinataire(f.nolio_athlete_id);
  await garder(f, { rappel: jour });
  const r = await appelNolio('POST', 'planned/messages/', { description: texteDuRappelV9(true), date_start: jour, hour_start: heure, show_to_the_athlete: false, ...(d.moi ? {} : { athletes: [d.usr] }) });
  if (r.statut !== 201 && r.statut !== 200) {
    await garder(f, { rappel: null });
    throw new Error(refusNolio(r, 'le rappel du dimanche'));
  }
  return `rappel programmé à ${heure}`;
}, (f) => aSonPointALaMain(f) || (estPourLeFilet(f) && (f as Fiche).questionnaires?.point?.jour === jour));

// Chaque soir : ses signaux de la semaine, avec son accord seulement, gardés comme ceux des athlètes dont la semaine s'écrit (le passage du soir ne lit que ces derniers).
export async function signauxDesALaMain(budgetMs = 40_000, aujourdhui = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date())): Promise<Compte[]> {
  let seuils: Awaited<ReturnType<typeof seuilsSuivi>>;
  try {
    seuils = await seuilsSuivi();
  } catch (e) {
    return [{ plan: '', quoi: 'signaux à la main non lus', erreur: e instanceof Error ? e.message : String(e), coache: true }];
  }
  // Coaching en pause (14/12/2026) : aucune semaine ne s'écrit, plus personne n'est lu ailleurs ; tous les coachés reliés le sont donc ici, et leur dernière réponse au point se note.
  const pause = coachesEnPause();
  return pourChacun(budgetMs, 'signaux à la main non lus', async (f) => {
    if (f.compte_id) await import('./courseNolioAthlete').then((m) => m.rattraperDansNolio(f.compte_id!)).catch((e) => console.error('Courses non rattrapées :', e instanceof Error ? e.message : e));
    if (pause) await noterSaReponse(f, aujourdhui).catch((e) => console.error('Dernière réponse non notée :', e instanceof Error ? e.message : e));
    if (!(await aSonAccord(f))) return null;
    const d = await destinataire(f.nolio_athlete_id);
    await relireEtGarder(f.coach_id, f.nolio_athlete_id, d.moi, seuils, aujourdhui);
    return 'signaux lus';
  }, pause ? coacheRelie : estALaMain);
}

async function noterSaReponse(f: Fiche, aujourdhui: string): Promise<void> {
  const [derniere] = await reponsesAuPoint(f.nolio_athlete_id, ajouterJours(aujourdhui, -10), aujourdhui, f.questionnaires?.point?.nolio_id);
  if (derniere) await garder(f, { repondu: derniere.date_start.slice(0, 10) });
}

// À l'ouverture de sa page (14/12/2026) : des signaux d'un autre jour sont relus, avec son accord, pour ne pas annoncer un silence qui n'en est plus un.
export async function rafraichirSonSuivi(coachId: string, usr: string, aujourdhui = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date())): Promise<void> {
  if (!(await aSonAccord({ id: '', coach_id: coachId, nolio_athlete_id: usr }))) return;
  const { data } = await clientService().from('signaux_suivi').select('calcule_le').eq('coach_id', coachId).eq('nolio_athlete_id', usr).maybeSingle();
  const lu = data?.calcule_le ? new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date(String(data.calcule_le))) : null;
  if (lu === aujourdhui) return;
  const d = await destinataire(usr);
  await relireEtGarder(coachId, usr, d.moi, await seuilsSuivi(), aujourdhui);
}
