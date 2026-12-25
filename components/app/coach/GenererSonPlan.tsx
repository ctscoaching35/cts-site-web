'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { ouvrirLePlanDeLaCourse, type EtatCreation } from '@/lib/app/actionsObjectifDeCourse';
import { TEXTES_PLAN } from '@/lib/app/ecranPlanCoaching';

// « Générer son plan » sous une course à venir : un formulaire, pour que rien ne se crée sans clic ; le bouton se grise pendant le geste.
export default function GenererSonPlan({ athleteId, courseId, className }: { athleteId: string; courseId: string; className: string }) {
  const [etat, action, enCours] = useActionState<EtatCreation, FormData>(ouvrirLePlanDeLaCourse.bind(null, athleteId, courseId), null);
  return (
    <form action={action}>
      <button type="submit" disabled={enCours} className={className}>{enCours ? 'Ouverture…' : `${TEXTES_PLAN.genererSonPlan} ›`}</button>
      {etat && <p role="alert" className="mt-1.5 text-t-detail font-semibold text-danger">{etat.message}</p>}
      {etat?.formulaire && <Link href={etat.formulaire} className="mt-1 inline-block text-t-detail font-bold text-indigo underline">Compléter ›</Link>}
    </form>
  );
}
