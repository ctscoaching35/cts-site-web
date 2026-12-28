import clsx from 'clsx';
import {
  comptesDesPhases, demarreEn, jourCourt, NOMS_PHASES, plansQuiTiennent, TEXTES_PLAN, type Phase,
} from '@/lib/app/ecranPlanCoaching';
import type { PlanPossible } from '@/lib/app/planCoachingMoteur';

// LE CHOIX DU PLAN (796, maquette du 29/12), dans l'étape 2 sous le jour de départ : une carte à cocher par plan possible, avec sa frise (une case par
// semaine reçue, l'allégée rayée) et ses comptes par phase. Un seul plan possible : la frise seule, rien n'est demandé.
const COULEUR: Record<Phase, string> = { fondations: 'bg-menthe', developpement: 'bg-vert', specifique: 'bg-indigo', affutage: 'bg-ambre' };
const RAYURES = { backgroundImage: 'repeating-linear-gradient(135deg, rgba(255,255,255,.7) 0 3px, rgba(255,255,255,0) 3px 7px)' };

function Trace({ plan }: { plan: PlanPossible }) {
  return (
    <span className="block min-w-0">
      <span aria-hidden="true" className="grid h-[30px] sm:h-[34px] gap-[3px]" style={{ gridTemplateColumns: `repeat(${plan.semaines.length}, minmax(0, 1fr))` }}>
        {plan.semaines.map((s, i) => <span key={i} className={clsx('rounded-[5px]', COULEUR[s.bloc])} style={s.type === 'assimilation' ? RAYURES : undefined} />)}
      </span>
      <span className="mt-2 flex flex-wrap gap-x-3.5 gap-y-1 text-t-note text-indigo tabular-nums">
        {comptesDesPhases(plan.semaines).map((c) => (
          <span key={c.phase} className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span aria-hidden="true" className={clsx('h-2.5 w-2.5 rounded-[3px]', COULEUR[c.phase])} />
            {NOMS_PHASES[c.phase]} <b className="font-extrabold">{c.semaines}</b>{c.allegee && <span className="text-gris">allégée</span>}
          </span>
        ))}
      </span>
    </span>
  );
}

export default function ChoixDuPlan({ plans, choisi, depart, course, choisir }: {
  plans: PlanPossible[]; choisi: PlanPossible; depart: string; course: string; choisir: (mois: number) => void;
}) {
  const semaines = choisi.semaines.length;
  if (plans.length === 1) {
    return (
      <div>
        <p className="text-t-detail font-bold text-indigo">Le plan</p>
        <div className="mt-2"><Trace plan={plans[0]} /></div>
      </div>
    );
  }
  return (
    <div role="radiogroup" aria-label="Le plan">
      <p className="text-t-detail font-bold text-indigo">Le plan</p>
      <p className="text-t-note text-gris">{plansQuiTiennent(plans.length, semaines)}</p>
      <div className="mt-2 flex justify-between gap-2 text-t-note font-semibold text-gris tabular-nums">
        <span>{jourCourt(depart)}</span><span>Course · {jourCourt(course)}</span>
      </div>
      {plans.map((p) => (
        <label key={p.mois} className={clsx('mt-2 grid grid-cols-[22px_minmax(0,1fr)] sm:grid-cols-[22px_180px_minmax(0,1fr)] items-start sm:items-center gap-x-3 gap-y-2.5 rounded-bloc border-[1.5px] p-3.5 cursor-pointer focus-within:shadow-halo',
          p.mois === choisi.mois ? 'border-vert bg-sauge-clair' : 'border-bord-champ bg-blanc')}>
          <input type="radio" name="plan-formule" value={p.mois} checked={p.mois === choisi.mois} onChange={() => choisir(p.mois)} className="sr-only" />
          <span aria-hidden="true" className={clsx('mt-px h-[22px] w-[22px] rounded-full', p.mois === choisi.mois ? 'border-[6px] border-vert bg-blanc' : 'border-2 border-bord-champ bg-blanc')} />
          <span className="min-w-0">
            <span className="text-t-fort font-extrabold text-indigo">Plan {p.mois} mois</span>
            {p.defaut && <span className="ml-2 rounded-full bg-sauge px-2 py-0.5 text-t-micro font-bold uppercase tracking-wider text-vert-fonce">{TEXTES_PLAN.dOffice}</span>}
            <span className="block text-t-detail text-gris">{demarreEn(p)}</span>
          </span>
          <span className="col-span-2 sm:col-span-1 min-w-0"><Trace plan={p} /></span>
        </label>
      ))}
    </div>
  );
}
