import Link from 'next/link';
import { Carte } from '@/components/app/habillage/Briques';
import type { PlanAchete } from '@/lib/app/planVenduCompte';

const jour = (iso: string) => new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' })
  .format(new Date(`${iso}T12:00:00Z`)).replace(/(^| )1 /, '$11er ');

// Le rappel dans l'app (444), sur l'accueil et l'onglet « Plan », tant que la revérification est ouverte.
export default function RappelVerification({ plan }: { plan: PlanAchete }) {
  const { vendu, course } = plan.donnees;
  const valide = Boolean(vendu.reponses_validees);
  return (
    <Carte>
      <p className="text-t-fort font-bold text-indigo">{valide ? 'Tes réponses sont validées' : 'Vérifie tes réponses'}</p>
      <p className="text-t-detail text-gris leading-relaxed">
        {valide
          ? `Tu peux encore les changer : ton plan pour ${course.nom} s’écrit le ${jour(vendu.ecrire_le)} au soir.`
          : `Ton plan pour ${course.nom} s’écrit le ${jour(vendu.ecrire_le)} au soir. Si rien n’a changé, un clic suffit.`}
      </p>
      <Link href={`/app/plan/verifier?plan=${encodeURIComponent(plan.id)}`} className="inline-flex items-center min-h-11 font-bold text-vert underline underline-offset-2">
        {valide ? 'Revoir mes réponses' : 'Vérifier mes réponses'}
      </Link>
    </Carte>
  );
}
