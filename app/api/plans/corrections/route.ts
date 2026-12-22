import { jourParis } from '@/lib/apercu';
import { corrigerLesPlans } from '@/lib/app/planCoachingCorrections';
import { supabaseConfigure } from '@/lib/app/supabase';

// Le dimanche matin (vercel.json ; 772, 773) : les corrections du moteur reportées dans les plans de coaching déjà envoyés dans Nolio, à partir
// du lundi. Deux horaires : le second reprend ce qu'un quota ou le temps a laissé. Un autre jour que le dimanche à Paris, rien ne bouge.
// Vercel l'appelle avec le secret CRON_SECRET ; sans lui, rien ne part. LE SEUL passage automatique qui écrit un plan de coaching.
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) return new Response('Refusé', { status: 401 });
  const aujourdhui = jourParis();
  if (!supabaseConfigure() || new Date(`${aujourdhui}T12:00:00Z`).getUTCDay() !== 0) return Response.json({ plans: [] });
  const plans = await corrigerLesPlans({ aujourdhui });
  const echecs = plans.filter((p) => p.quoi === 'en échec' || p.quoi === 'à reprendre');
  if (echecs.length) console.error('Corrections des plans de coaching :', echecs.map((p) => `${p.plan} — ${p.message}`).join(' ; '));
  return Response.json({ plans: plans.map(({ plan, quoi, corrigees, posees, laissees }) => ({ plan, quoi, corrigees, posees, laissees })) });
}
