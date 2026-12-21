import { notFound, redirect } from 'next/navigation';
import CadreCoach from '@/components/app/CadreCoach';
import { Carte, Surtitre } from '@/components/app/Ui';
import { jourParis } from '@/lib/apercu';
import { objectifCoache } from '@/lib/app/coaching';
import { demonstrationCoachOuverte } from '@/lib/app/demonstrationCoachPorte';
import { etatVoulu, PLAN_DE_DEMONSTRATION } from '@/lib/app/demonstrationCoachPlan';
import { departPropose, dureeDite, jourDit, lienDuPlan } from '@/lib/app/ecranPlanCoaching';
import { exigerCoach } from '@/lib/app/nolio';
import { clientService, espaceCoachOuvert } from '@/lib/app/supabase';

// Toujours calculée à la visite : la page lit la session du coach.
export const dynamic = 'force-dynamic';

// « RELIRE LE PLAN » : le plan d'un coaching tel que le moteur l'a écrit (schéma 101, `semaines[].nolio` : le bandeau de la semaine et ses séances prêtes
// pour Nolio), semaine par semaine, pour le coach. En lecture : rien ne s'écrit, rien ne part. La page de l'objectif (app/app/coach/plan/[id]) lit les
// plans écrits semaine par semaine, pas celui-ci : elle renvoie ici.
type Semaine = { numero: number; nolio?: { cycle: { name?: string; date_start?: string; date_end?: string } | null;
  seances: { id: string; nolio: { name?: string; date_start?: string; duration?: { value?: number } } }[]; notes?: unknown[] } };
type PlanLu = { coaching?: unknown; date_debut?: string; genere_le?: string; version_moteur?: string | null; sl_actuelle_min?: number; semaines?: Semaine[] };

const jourCourt = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });

export default async function RelireLePlan({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ etat?: string }> }) {
  if (!espaceCoachOuvert()) notFound();
  const coach = await exigerCoach();
  const { id } = await params;
  const o = await objectifCoache(coach.compteId, id);
  if (!o) notFound();
  const { data: ligne } = await clientService().from('plans').select('course_nom, course_date').eq('id', id).maybeSingle();
  const demonstration = demonstrationCoachOuverte() && etatVoulu((await searchParams).etat) !== 'aucun';
  const plan = (demonstration ? PLAN_DE_DEMONSTRATION(departPropose(jourParis(), String(ligne?.course_date ?? ''))) : o.plan) as PlanLu | null;
  if (!plan || plan.coaching !== true) redirect(lienDuPlan(id));
  const semaines = plan.semaines ?? [];
  const resume = [`${semaines.length} semaine${semaines.length > 1 ? 's' : ''}`, plan.date_debut ? `départ le ${jourDit(plan.date_debut)}` : null,
    typeof plan.sl_actuelle_min === 'number' ? `sortie longue de départ ${dureeDite(plan.sl_actuelle_min)}` : null, plan.version_moteur ? `moteur ${plan.version_moteur}` : null].filter(Boolean).join(' · ');
  const retour = `${lienDuPlan(id)}${demonstration ? `?etat=${etatVoulu((await searchParams).etat)}` : ''}`;
  return (
    <CadreCoach actif="athletes" titre={String(ligne?.course_nom ?? 'Le plan')} surtitre="Plan de coaching · relecture" retour={{ href: retour, libelle: 'Le plan' }}
      phrase={<>{resume}. Tel que le moteur l’a écrit : ce qui partira dans Nolio.</>}>
      {semaines.length === 0 && <Carte className="!p-5"><p className="text-sm text-indigo">Ce plan n’a aucune semaine à montrer.</p></Carte>}
      {semaines.map((s) => {
        const n = s.nolio;
        const minutes = (n?.seances ?? []).reduce((t, x) => t + Math.round(Number(x.nolio.duration?.value ?? 0) / 60), 0);
        return (
          <Carte key={s.numero} className="!p-5 space-y-2">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <Surtitre>Semaine {s.numero}{n?.cycle?.name ? ` · ${n.cycle.name}` : ''}</Surtitre>
              <span className="text-t-note text-gris">
                {[n?.cycle?.date_start ? `du ${jourCourt(n.cycle.date_start)}` : null, `${n?.seances.length ?? 0} séance${(n?.seances.length ?? 0) > 1 ? 's' : ''}`,
                  minutes ? dureeDite(minutes) : null].filter(Boolean).join(' · ')}
              </span>
            </div>
            {!n?.seances.length ? <p className="text-t-detail text-gris">Aucune séance cette semaine.</p> : (
              <ul className="divide-y divide-indigo/[0.07] text-sm">
                {n.seances.map((x) => (
                  <li key={x.id} className="flex gap-3 py-2">
                    <span className="w-[6.2rem] shrink-0 text-t-note text-gris pt-0.5">{x.nolio.date_start ? jourCourt(x.nolio.date_start) : ''}</span>
                    <span className="min-w-0 font-semibold text-indigo">{x.nolio.name ?? 'Séance'}
                      {x.nolio.duration?.value ? <span className="font-normal text-gris"> · {dureeDite(Math.round(x.nolio.duration.value / 60))}</span> : null}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Carte>
        );
      })}
    </CadreCoach>
  );
}
