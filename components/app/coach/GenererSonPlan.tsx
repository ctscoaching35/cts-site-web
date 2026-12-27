'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { ouvrirLePlanDeLaCourse, type EtatCreation } from '@/lib/app/actionsObjectifDeCourse';
import { TEXTES_PLAN } from '@/lib/app/ecranPlanCoaching';

// Une course venue de Nolio ou de son app n'a pas tout : seul ce qui manque se saisit, sur sa carte (27/12/2026).
const SAISIES = { distance_km: ['Distance (km)', '32'], dplus_m: ['D+ (m)', '800'], chrono: ['Chrono visé', '3h30'] } as const;

// « Générer son plan » sous une course à venir : un formulaire, pour que rien ne se crée sans clic ; le bouton se grise pendant le geste.
export default function GenererSonPlan({ athleteId, courseId, className, manque = [] }: { athleteId: string; courseId: string; className: string; manque?: ('distance_km' | 'dplus_m' | 'chrono')[] }) {
  const [etat, action, enCours] = useActionState<EtatCreation, FormData>(ouvrirLePlanDeLaCourse.bind(null, athleteId, courseId), null);
  return (
    <form action={action}>
      {manque.length > 0 && (
        <div className="flex flex-wrap gap-3 mb-2">
          {manque.map((c) => (
            <label key={c} className="block text-t-detail font-bold text-indigo">{SAISIES[c][0]}
              <input name={c} required inputMode={c === 'chrono' ? 'text' : 'decimal'} placeholder={`ex. ${SAISIES[c][1]}`}
                className="block mt-1 min-h-11 w-32 px-3 rounded-champ border border-indigo/[0.2] bg-blanc text-sm text-indigo font-normal" />
            </label>
          ))}
        </div>
      )}
      <button type="submit" disabled={enCours} className={className}>{enCours ? 'Ouverture…' : `${TEXTES_PLAN.genererSonPlan} ›`}</button>
      {etat && <p role="alert" className="mt-1.5 text-t-detail font-semibold text-danger">{etat.message}</p>}
      {etat?.formulaire && <Link href={etat.formulaire} className="mt-1 inline-block text-t-detail font-bold text-indigo underline">Compléter ›</Link>}
    </form>
  );
}
