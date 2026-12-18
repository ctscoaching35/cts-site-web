'use client';

import { useActionState } from 'react';
import { ouvrirLaFicheDuPlan } from '@/lib/app/actionsFichePlan';
import type { EtatDossier } from '@/lib/app/actionsCourses';
import { Bouton, Carte } from './habillage/Briques';
import h from './habillage/habillage.module.css';

// L'accès à la fiche de sa course, sur la page « Ton plan » de l'acheteur (18/12/2026) : un seul geste, qu'elle existe ou
// non (lib/app/actionsFichePlan.ts). demonstration : la page de travail, sans base, mène à la fiche d'exemple.
export default function FicheDeMaCourse({ planId, demonstration = null }: { planId: string; demonstration?: string | null }) {
  const [etat, action, enCours] = useActionState<EtatDossier | null, FormData>(() => ouvrirLaFicheDuPlan(planId), null);
  return (
    <Carte surtitre="Le jour J" titre="Ta fiche de course">
      <p className={h.cP}>Son profil, l’effort à tenir et ta nutrition en course. La stratégie que tu y gardes passe dans tes sorties longues.</p>
      {demonstration ? <Bouton ton="contour" href={demonstration}>Ouvrir ma fiche</Bouton> : (
        <form action={action}>
          <Bouton ton="contour" type="submit" disabled={enCours}>{enCours ? 'La fiche se prépare…' : 'Ouvrir ma fiche'}</Bouton>
        </form>
      )}
      {etat?.message && <p role="alert" className={h.err}>{etat.message}</p>}
    </Carte>
  );
}
