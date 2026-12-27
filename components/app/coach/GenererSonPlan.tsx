'use client';

import Link from 'next/link';
import { useActionState, useState } from 'react';
import { ouvrirLePlanDeLaCourse, type EtatCreation } from '@/lib/app/actionsObjectifDeCourse';
import { TEXTES_PLAN } from '@/lib/app/ecranPlanCoaching';

// Une course venue de Nolio ou de son app n'a pas tout : seul ce qui manque se saisit, sur sa carte (27/12/2026).
const SAISIES = { distance_km: ['Distance (km)', '32'], dplus_m: ['D+ (m)', '800'], chrono: ['Chrono visé', '3h30'] } as const;

// « Générer son plan » sous une course à venir : un formulaire, pour que rien ne se crée sans clic ; le bouton est grisé tant qu'un champ manquant est vide, et pendant le geste.
export default function GenererSonPlan({ athleteId, courseId, className, manque = [] }: { athleteId: string; courseId: string; className: string; manque?: ('distance_km' | 'dplus_m' | 'chrono')[] }) {
  const [etat, action, enCours] = useActionState<EtatCreation, FormData>(ouvrirLePlanDeLaCourse.bind(null, athleteId, courseId), null);
  // Gardées ici : un refus du serveur ne vide pas ce qui vient d'être saisi.
  const [saisie, setSaisie] = useState<Record<string, string>>({});
  const incomplet = manque.some((c) => !saisie[c]?.trim());
  return (
    <form action={action} className="w-full lg:w-auto lg:max-w-[440px] shrink-0">
      <div className="flex flex-wrap lg:flex-nowrap lg:justify-end items-end gap-2.5">
        {manque.map((c) => (
          <label key={c} className="block flex-[1_1_104px] lg:flex-[0_0_104px] text-t-note font-bold text-indigo">{SAISIES[c][0]}
            <input name={c} required inputMode={c === 'chrono' ? 'text' : 'decimal'} placeholder={`ex. ${SAISIES[c][1]}`}
              value={saisie[c] ?? ''} onChange={(e) => setSaisie((s) => ({ ...s, [c]: e.target.value }))}
              className="block w-full mt-1 min-h-11 px-3 rounded-champ border-[1.5px] border-bord-champ bg-blanc text-t-champ text-indigo font-normal outline-none focus:border-vert focus:shadow-halo" />
          </label>
        ))}
        <button type="submit" disabled={enCours || incomplet} className={className}>{enCours ? 'Ouverture…' : `${TEXTES_PLAN.genererSonPlan} ›`}</button>
      </div>
      {etat && <p role="alert" className="mt-1.5 text-t-detail font-semibold text-danger">{etat.message}</p>}
      {etat?.formulaire && <Link href={etat.formulaire} className="mt-1 inline-block text-t-detail font-bold text-indigo underline">{etat.formulaire.includes('#') ? 'Compléter son profil ›' : 'Compléter ›'}</Link>}
    </form>
  );
}
