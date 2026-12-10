import { envoyerAlertesOuverture } from '@/lib/app/alerteOuverture';
import { supabaseConfigure } from '@/lib/app/supabase';

// Les alertes d'ouverture des inscriptions (vercel.json, toutes les 15 minutes ; demande du coach du 10/12/2026) : la
// veille et moins d'une heure avant. Vercel l'appelle avec le secret CRON_SECRET ; sans lui, rien ne part.
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) return new Response('Refusé', { status: 401 });
  if (!supabaseConfigure()) return Response.json({ veille: 0, h1: 0 });
  return Response.json(await envoyerAlertesOuverture());
}
