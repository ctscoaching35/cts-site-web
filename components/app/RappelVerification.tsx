import Link from 'next/link';
import { Carte } from '@/components/app/habillage/Briques';
import ResumeReponses from '@/components/plan/ResumeReponses';
import { aujourdhuiIso } from '@/lib/app/plan';
import type { PlanAchete } from '@/lib/app/planVenduCompte';
import { tempsDeVerifier } from '@/lib/app/planVenduDonnees';
import { etatDesReponses } from '@/lib/questionnairePlan';

const jour = (iso: string) => new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' })
  .format(new Date(`${iso}T12:00:00Z`)).replace(/(^| )1 /, '$11er ');

// Ses réponses dans l'app (444) : sur l'onglet « Plan » (avecReponses) tant qu'elles se modifient, sur l'accueil à partir de
// J−7 seulement (planAVerifier). Avant J−7, rien n'est demandé.
export default function RappelVerification({ plan, avecReponses = false }: { plan: PlanAchete; avecReponses?: boolean }) {
  const { vendu, course } = plan.donnees;
  const valide = Boolean(vendu.reponses_validees);
  const demande = tempsDeVerifier(plan.donnees, aujourdhuiIso());
  return (
    <Carte>
      <p className="text-t-fort font-bold text-indigo">{!demande ? 'Tes réponses' : valide ? 'Tes réponses sont validées' : 'Vérifie tes réponses'}</p>
      {avecReponses && <ResumeReponses e={etatDesReponses(vendu.reponses_validees ?? plan.intake)} />}
      <p className="text-t-detail text-gris leading-relaxed">
        {!demande
          ? `Tu peux les modifier jusqu’au ${jour(vendu.ecrire_le)} au soir. Ton plan s’écrit alors, d’après elles.`
          : valide
          ? `Tu peux encore les changer : ton plan pour ${course.nom} s’écrit le ${jour(vendu.ecrire_le)} au soir.`
          : `Ton plan pour ${course.nom} s’écrit le ${jour(vendu.ecrire_le)} au soir. Si rien n’a changé, un clic suffit.`}
      </p>
      <Link href={`/app/plan/verifier?plan=${encodeURIComponent(plan.id)}`} className="inline-flex items-center min-h-11 font-bold text-vert underline underline-offset-2">
        {!demande ? 'Modifier mes réponses' : valide ? 'Revoir mes réponses' : 'Vérifier mes réponses'}
      </Link>
    </Carte>
  );
}
