'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { ouvrirLaFicheDuPlan } from '@/lib/app/actionsFichePlan';
import type { EtatDossier } from '@/lib/app/actionsCourses';
import h from './habillage/habillage.module.css';

// L'accès à la fiche de sa course, sur la page « Ton plan » de l'acheteur (18/12/2026), dans le rendez-vous « Ta fiche de
// course » : un seul geste, qu'elle existe ou non (lib/app/actionsFichePlan.ts). demonstration : la page de travail, sans
// base, mène à la fiche d'exemple.
export default function FicheDeMaCourse({ planId, demonstration = null }: { planId: string; demonstration?: string | null }) {
  const [etat, action, enCours] = useActionState<EtatDossier | null, FormData>(() => ouvrirLaFicheDuPlan(planId), null);
  return (
    <>
      <p className={h.aide}>La stratégie de nutrition que tu y gardes passe dans tes sorties longues.</p>
      {demonstration ? <Link href={demonstration} className={h.lienT}>Ouvrir ma fiche ›</Link> : (
        <form action={action}>
          <button type="submit" disabled={enCours} className={h.lienT}>{enCours ? 'La fiche se prépare…' : 'Ouvrir ma fiche ›'}</button>
        </form>
      )}
      {etat?.message && <p role="alert" className={h.err}>{etat.message}</p>}
    </>
  );
}
