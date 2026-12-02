import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import FormulaireCoaching from '@/components/app/FormulaireCoaching';

export const metadata: Metadata = { title: 'La demande de coaching (essai)' };

// Le formulaire de demande de coaching refondu, montré avec une personne INVENTÉE : aucune base, aucun réseau, aucune donnée réelle. Le bouton
// d'envoi ne part nulle part. Page de travail : développement seulement (404 en production), comme /app/trame/identite.
export default function PageDemandeEssai() {
  if (process.env.NODE_ENV === 'production') notFound();
  return (
    <FormulaireCoaching essai email="essai@exemple.fr" experienceConnue={null} envoyeeLe={null}
      courses={[{ id: 'c1', nom: 'Trail des Crêtes (inventé)', resume: '24 janvier 2027 · 42 km · 1 800 m D+' }]}
      demande={{
        telephone: '0612345678', moments: ['lun_soir', 'mer_midi', 'sam_matin'], sante: null, consentementSante: false,
        reponses: {
          nom: 'Camille Exemple', naissance: 1988, ville: 'Rennes', course_depuis: '3_5', experience_trail: 'intermediaire',
          courses_marquantes: 'Trail de 42 km, 1 800 m D+, 5 h 40', objectif_moyen: 'Un trail de 60 km à l’automne.', objectif_long: 'Une course de plus de 100 km.',
          seances: '4', volume_hebdo_actuel: '5h30', sortie_longue_actuelle: '2h30', terrain: ['tapis'], cote_min: '12',
          critere_intensite: 'regulier', critere_denivele: 'parfois', trail_montees: 'fort', trail_descentes: 'faible', trail_technique: 'neutre', trail_fin: 'faible',
          glucides_cible: '60',
          objectif: { kind: 'libre', nom: 'Trail des Crêtes (inventé)', date: '2027-01-24', distance_km: 42, dplus_m: 1800, dmoins_m: 1800, temps_cible: '6h30' },
          jours: ['mar', 'jeu', 'sam', 'dim'], temps_seance: '45_60', jour_sl: 'dim', montre: 'gps_fc', nolio: 'oui', attentes: 'Un cadre et un regard extérieur.',
        },
      }} />
  );
}
