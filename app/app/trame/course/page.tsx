import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ModifierMaCourse } from '@/components/app/GestesEcriture';
import { Carte, Surtitre } from '@/components/app/Ui';
import { Bandeau, Corps, Page, Titre } from '@/components/app/habillage/Bandeau';
import { texteCourseModifiee } from '@/lib/app/courseDeLObjectif';

export const metadata: Metadata = { title: 'Modifier ma course (essai)' };

// « Modifier ma course » (étape 7, lot 2a, décision du coach du 02/12/2026), montré avec deux courses INVENTÉES : aucune base, aucun réseau, aucune donnée réelle. Le geste
// du coaché sur sa page de plan (un trail, puis une route : ni distance ni dénivelé), et la trace telle que la carte du coach la dit. Enregistrer ne garde rien.
// Page de travail : développement seulement (404 en production), comme /app/trame/identite.
export default function PageCourseEssai() {
  if (process.env.NODE_ENV === 'production') notFound();
  return (
    <Page>
      <Bandeau sousCarte retour={{ href: '/app/trame', libelle: 'La trame' }}>
        <Titre surtitre="Essai, données inventées" titre="Modifier ma course" />
      </Bandeau>
      <Corps monte>
        <Carte className="!py-1">
          <ModifierMaCourse essai planId="essai" course={{ nom: 'Trail des Crêtes (inventé)', date: '2027-04-17', distance_km: 42, dplus_m: 1800, dmoins_m: null, temps_cible: '6h30', route: false }} />
        </Carte>
        <Carte className="!py-1">
          <ModifierMaCourse essai planId="essai" course={{ nom: 'Semi de la Ville (inventé)', date: '2027-03-21', distance_km: 21.1, dplus_m: 0, temps_cible: '1h45', route: true }} />
        </Carte>
        <Carte className="space-y-1 text-sm text-indigo">
          <Surtitre>Sur la carte du coach</Surtitre>
          <p>Trail des Crêtes (inventé) · <small className="text-gris">{texteCourseModifiee({ le: '2026-12-02T10:00:00Z', par: 'athlete' })}</small></p>
          <p>Trail des Crêtes (inventé) · <small className="text-gris">{texteCourseModifiee({ le: '2026-12-03T10:00:00Z', par: 'coach' })}</small></p>
        </Carte>
      </Corps>
    </Page>
  );
}
