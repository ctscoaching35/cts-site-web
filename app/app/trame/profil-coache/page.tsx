import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import ACompleter from '@/components/app/ACompleter';
import ProfilAthlete from '@/components/app/ProfilAthlete';
import { Carte, Surtitre } from '@/components/app/Ui';
import { Bandeau, Corps, Page, Titre } from '@/components/app/habillage/Bandeau';
import { aCompleter } from '@/lib/app/aCompleter';

export const metadata: Metadata = { title: 'Le profil du coaché (essai)' };

// L'onglet Profil d'un coaché (étape 7 du dossier unique, 02/12/2026), montré avec deux profils INVENTÉS : aucune base, aucun réseau,
// aucune donnée réelle. L'un a des réponses manquantes (« À compléter » et ses repères), l'autre est complet (rien ne s'affiche).
// Enregistrer ne garde rien (pas de session). Page de travail : développement seulement (404 en production), comme /app/trame/identite.
// Plus de niveau (décision du coach du 02/12/2026) : ni demandé, ni dans « À compléter ».
const INCOMPLET: Record<string, string | string[]> = {
  critere_intensite: 'parfois',
  jours_disponibles: ['mardi', 'jeudi', 'dimanche'], jour_sl: 'dimanche', freq_hebdo: '3',
};
const COMPLET: Record<string, string | string[]> = {
  ...INCOMPLET, critere_denivele: 'regulier', cote_min: '12', tapis: 'non', volume_hebdo_actuel: '4h30', sortie_longue_actuelle: '2h',
};

function Cas({ titre, profil }: { titre: string; profil: Record<string, string | string[]> }) {
  const manquants = aCompleter(profil, true);
  return (
    <>
      <Surtitre ton="gris" as="h3">{titre}</Surtitre>
      <ACompleter elements={manquants} />
      <Carte className="space-y-1">
        <Surtitre>Ton profil d’entraînement</Surtitre>
        <div className="pt-2 max-w-xl"><ProfilAthlete profil={profil} pourMoi pointDuDimanche manquants={manquants.map((m) => m.cle)} /></div>
      </Carte>
    </>
  );
}

export default function PageProfilCoacheEssai() {
  if (process.env.NODE_ENV === 'production') notFound();
  return (
    <Page>
      <Bandeau sousCarte retour={{ href: '/app/trame', libelle: 'La trame' }}>
        <Titre surtitre="Essai, données inventées" titre="Le profil du coaché" />
      </Bandeau>
      <Corps monte>
        <Cas titre="Avec des réponses manquantes" profil={INCOMPLET} />
        {/* Le second cas n'a ni bloc ni repère ; ses ancres ont les mêmes id, ce qui est sans effet ici (les liens visent le premier). */}
        <Cas titre="Complet" profil={COMPLET} />
      </Corps>
    </Page>
  );
}
