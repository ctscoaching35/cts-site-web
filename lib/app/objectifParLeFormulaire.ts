/**
 * L'OBJECTIF D'UN COACHÉ PAR LE MÊME CHEMIN QUE LE QUESTIONNAIRE (coach, 25/12/2026 : « il doit retrouver ces objectifs dans son calendrier et ses fiches de course ») :
 * les réponses partent à POST /app/coach/athletes, appelé sur place, qui range l'objectif, le lien au coaché et sa fiche de course comme toujours. Rien dans Nolio,
 * et l'écriture semaine par semaine reste en pause. Seulement depuis un clic.
 */
import { NextRequest } from 'next/server';
import { API_URL, formatDepuisDistance, type ConfigPlan } from '@/lib/plan';
import { reponsesDe } from './coaching';
import type { SaisieDuCoach } from './planCoachingMoteur';
import { clientService } from './supabase';

async function formatDeLaCourse(distance: unknown): Promise<string> {
  const config = await fetch(`${API_URL}/v1/config`, { cache: 'no-store' }).then((r) => r.json()).catch(() => null) as ConfigPlan | null;
  return config ? formatDepuisDistance(String(distance ?? ''), config) : '';
}

export async function envoyerAuFormulaire({ intake, gpx, ...champs }: { intake: Record<string, unknown>; athlete_id?: string; plan_id?: string; gpx?: Blob | null }):
  Promise<{ page?: string; message?: string }> {
  const form = new FormData();
  // LE FORMAT SE DÉDUIT DE LA DISTANCE, ET PART TOUJOURS (27/12/2026) : le long questionnaire le pose à la saisie ; sans lui, le moteur ne trouve pas la durée « auto » et refuse
  // (« Une réponse du formulaire n'est pas reconnue »), vu depuis la carte d'une course.
  form.set('intake', JSON.stringify(intake.format ? intake : { ...intake, format: await formatDeLaCourse(intake.distance_km) }));
  for (const [cle, v] of Object.entries(champs)) if (v) form.set(cle, v);
  if (gpx) form.set('gpx', new File([gpx], 'trace.gpx', { type: 'application/gpx+xml' }));
  const { POST } = await import('@/app/app/coach/athletes/route');
  const reponse = await POST(new NextRequest('http://localhost/app/coach/athletes', { method: 'POST', body: form }));
  return await reponse.json();
}

const CORRIGEABLES = ['distance_km', 'dplus_m', 'dmoins_m', 'temps_cible'] as const;
const pareil = (a: unknown, b: unknown) => {
  const [x, y] = [a, b].map((v) => String(v ?? '').trim().replace(',', '.'));
  return x === y || (x !== '' && y !== '' && Number(x) === Number(y));
};

/** La distance, le dénivelé ou le chrono corrigés sur l'écran du plan : l'objectif et sa fiche de course suivent. null : rien à dire. */
export async function suivreLaCourseCorrigee(planId: string, ligne: { intake?: unknown; parametres?: unknown }, course: Partial<Record<typeof CORRIGEABLES[number], unknown>>,
  coach: { email: string }, saisie: SaisieDuCoach): Promise<string | null> {
  const service = clientService();
  const corrections = Object.fromEntries(CORRIGEABLES.map((k) => [k, saisie[k]] as const)
    .filter(([k, v]) => String(v ?? '').trim() !== '' && !pareil(v, course[k])).map(([k, v]) => [k, String(v).trim()]));
  if (!Object.keys(corrections).length) return null;
  const { gpx: _gpx, ...champs } = ((ligne.parametres as { champs?: Record<string, unknown> } | null)?.champs ?? {});
  const intake: Record<string, unknown> = { ...reponsesDe(ligne.intake), ...reponsesDe(champs), ...corrections, email: coach.email, duree_mois: 'auto' };
  // Le format se relit de la nouvelle distance.
  if (corrections.distance_km) delete intake.format;
  const { data: trace } = await service.storage.from('plans-pdf').download(`objectifs/${planId}.gpx`);
  const r = await envoyerAuFormulaire({ intake, plan_id: planId, gpx: trace });
  return r.page ? null : `Le plan est écrit, mais sa fiche de course n’a pas suivi : ${r.message ?? 'réessaie dans un moment.'}`;
}
