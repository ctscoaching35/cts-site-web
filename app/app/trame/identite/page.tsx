import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import CarteIdentite from '@/components/app/CarteIdentite';
import { Bandeau, Corps, Page, Titre } from '@/components/app/habillage/Bandeau';
import type { DossierLu } from '@/lib/app/dossier';

export const metadata: Metadata = { title: 'La carte d’identité (essai)' };

// La carte d'identité de l'athlète montrée avec un athlète INVENTÉ : aucune base, aucun réseau, aucune donnée réelle. Les champs
// s'ouvrent mais restent éteints. Page de travail : développement seulement (404 en production), comme /app/trame.
const FICTIF: DossierLu = {
  fiche: {
    id: 'fictif', nom: 'Camille Exemple', mode: 'coaching', nolio_athlete_id: 'usr_fictif', cree_le: '2026-09-10T10:00:00Z',
    profil: {
      niveau: 'intermediaire', cote_min: '12', critere_intensite: 'regulier', critere_denivele: 'parfois',
      trail_montees: 'fort', trail_descentes: 'faible', trail_technique: 'neutre', trail_fin: 'faible',
      jours_disponibles: ['mardi', 'jeudi', 'samedi', 'dimanche'], jour_sl: 'dimanche', freq_hebdo: '4',
      volume_hebdo_actuel: '5h30', sortie_longue_actuelle: '2h30',
      // « Avant l'appel » : l'unique clé objet du profil (inventée ici).
      avant_appel: { depuis: '3_5', experience_trail: 'intermediaire', courses_marquantes: 'Trail de 42 km, 1 800 m D+, 5 h 40', objectif_moyen: 'Un trail de 60 km à l’automne.',
        naissance: '1988', ville: 'Rennes' },
    } as unknown as DossierLu['fiche']['profil'],
    fc_seuil1: 148, fc_seuil2: null, vc_ms: 3.85, d_prime_m: 210, v_seuil1_ms: 3.1,
    reperes_sources: {},
    semaine_reponse: { le: '2026-11-29', jours: ['mardi', 'jeudi', 'samedi'], jour_sl: 'samedi', nb_seances: 3, reprise_douleur: 'un_peu' },
    notes_coach: 'Revient d’une tendinite. Préfère les sorties du matin.\nÀ revoir après sa course de janvier.',
  },
  dernieres: {
    fc_seuil1: { par: 'nolio', le: '2026-11-20T10:00:00Z' },
    vc_ms: { par: 'coach', le: '2026-11-25T10:00:00Z' },
    d_prime_m: { par: 'coach', le: '2026-11-25T10:00:00Z' },
    v_seuil1_ms: { par: 'athlete', le: '2026-10-14T10:00:00Z' },
    profil: { par: 'athlete', le: '2026-10-02T10:00:00Z' },
    'profil.cote_min': { par: 'reprise', le: '2026-09-15T10:00:00Z' },
    'profil.critere_intensite': { par: 'coach', le: '2026-11-28T10:00:00Z' },
    'profil.trail_montees': { par: 'demande', le: '2026-11-10T10:00:00Z' },
    'profil.avant_appel': { par: 'demande', le: '2026-11-10T10:00:00Z' },
    semaine_reponse: { par: 'dimanche', le: '2026-11-29T18:30:00Z' },
    notes_coach: { par: 'coach', le: '2026-12-01T09:00:00Z' },
  },
};

export default function PageIdentiteEssai() {
  if (process.env.NODE_ENV === 'production') notFound();
  return (
    <Page>
      <Bandeau sousCarte retour={{ href: '/app/trame', libelle: 'La trame' }}>
        <Titre surtitre="Essai, données inventées" titre="La carte d’identité de l’athlète" />
      </Bandeau>
      <Corps monte>
        <CarteIdentite essai athleteId="fictif" dossier={FICTIF} profil={FICTIF.fiche.profil ?? {}} indice="0,93 · plutôt endurant"
          aujourdhui="2026-12-02" course={{ nom: 'Trail des Crêtes (inventé)', date: '2027-01-24', distance_km: '42', chrono: '6:30' }} />
      </Corps>
    </Page>
  );
}
