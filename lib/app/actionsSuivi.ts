'use server';
/**
 * L'accord d'un athlète pour le suivi (CTS_NOLIO_CADRAGE.md, T3) : le coach coche « Accord reçu » quand l'athlète a
 * répondu oui dans la messagerie Nolio (sa réponse fait preuve) ; « Retirer l'accord » efface la ligne et l'app ne lit
 * plus ses données. Les deux sur sa fiche (« Son entrée », « Réglages ») depuis la suppression du Suivi des 7 jours
 * (décision coach du 04/11/2026). Le même accord couvre ses repères (FC aux seuils, allures) sur sa fiche (E3, décision coach du
 * 15/10/2026) : le retirer les efface. Chaque geste revérifie le coach.
 */
import { revalidatePath } from 'next/cache';
import { coachConnecte, moiNolio } from './nolio';
import { effacerSignaux } from './signauxGardes';
import { aujourdhuiParis, relireEtGarder, seuilsSuivi } from './suivi';
import { clientService } from './supabase';
import { modifierLesChamps } from './dossier';

const USR = /^usr_[A-Za-z0-9]+$/;

export async function accordRecu(usr: string, nom: string): Promise<void> {
  const coach = await coachConnecte();
  if (!coach || !USR.test(usr)) return;
  await clientService().from('nolio_accords').upsert({ coach_id: coach.compteId, nolio_athlete_id: usr, nom: nom.slice(0, 120) });
  revalidatePath('/app/coach', 'layout');
}

export async function retirerAccord(usr: string): Promise<void> {
  const coach = await coachConnecte();
  if (!coach || !USR.test(usr)) return;
  await clientService().from('nolio_accords').delete().eq('coach_id', coach.compteId).eq('nolio_athlete_id', usr);
  // Ses badges partent avec l'accord (BG1 à BG3, décisions coach du 20/10/2026).
  await clientService().from('badges').delete().eq('nolio_athlete_id', usr);
  // Les repères du dossier s'effacent par la fonction SQL (tracés « coach ») : un appel par champ et par fiche.
  const { data: fiches } = await clientService().from('athletes_coaches').select('id').eq('coach_id', coach.compteId).eq('nolio_athlete_id', usr);
  for (const f of fiches ?? []) {
    const { error } = await modifierLesChamps(clientService(), String(f.id), { fc_seuil1: null, vc_ms: null, v_seuil1_ms: null, fc_seuil2: null }, 'coach', coach.compteId);
    if (error) console.error(`Repères de ${f.id} non effacés :`, error.message);
  }
  // Les chiffres gardés de ses semaines écrites (charge faite, Hooper : moteur 8.327) s'effacent aussi (T5).
  const { data: objectifs } = fiches?.length
    ? await clientService().from('coaching').select('plan_id').in('athlete_id', fiches.map((f) => f.id))
    : { data: [] };
  if (objectifs?.length) {
    await clientService().from('semaines_ecrites').update({ realise: null }).in('plan_id', objectifs.map((o) => o.plan_id));
    // Ce que la revue du dimanche avait gardé de ce qu'il a lu (Q4, 08/11/2026) ; sans la migration, rien à effacer.
    await clientService().from('semaines_ecrites').update({ revue: null }).in('plan_id', objectifs.map((o) => o.plan_id));
  }
  // Et les résumés des semaines que le moteur n'a pas écrites (décision coach du 20/10/2026).
  if (fiches?.length) await clientService().from('semaines_athlete').delete().in('athlete_id', fiches.map((f) => f.id));
  // Et ses signaux gardés (EC2).
  await effacerSignaux(coach.compteId, usr);
  revalidatePath('/app/coach', 'layout');
}

// « Relire maintenant » (EC2) : ses signaux de la semaine, lus dans Nolio à la demande et gardés ; avec son accord
// seulement.
export async function relireMaintenant(usr: string): Promise<void> {
  const coach = await coachConnecte();
  if (!coach || !USR.test(usr)) return;
  const { data: accord } = await clientService().from('nolio_accords').select('nolio_athlete_id').eq('coach_id', coach.compteId)
    .eq('nolio_athlete_id', usr).maybeSingle();
  if (!accord) return;
  const moi = await moiNolio().catch(() => null);
  await relireEtGarder(coach.compteId, usr, moi?.id === usr, await seuilsSuivi(), aujourdhuiParis())
    .catch((e) => console.error(`Relire ${usr} :`, e instanceof Error ? e.message : e));
  revalidatePath('/app/coach');
}
