/**
 * L'APERÇU AVANT L'ACHAT d'un plan figé (679, 687) : la page « Ton plan » calculée sur ses réponses, puis la formule, le
 * prix et le paiement. Ni première semaine ni blocs : ils disparaissent de l'aperçu. Le questionnaire des neuf écrans
 * (QuestionnairePlan.tsx) l'affiche avec `plan` rendu par lib/planVendu.ts. Aucun texte n'invite à échanger
 * avec le coach.
 */
import clsx from 'clsx';
import { Bouton } from '@/components/app/habillage/Briques';
import h from '@/components/app/habillage/habillage.module.css';
import TonPlan from '@/components/plan/TonPlan';
import type { VueTonPlan } from '@/lib/tonPlan';

export default function ApercuTonPlan({ plan, formule, prixEur, essaiSansPaiement = false, envoi = false, avis = '', accords = null, bloque = false, onPayer, onRetour, children = null }: {
  plan: VueTonPlan; formule: string; prixEur: number; essaiSansPaiement?: boolean; envoi?: boolean; avis?: string;
  onPayer?: () => void; onRetour?: () => void; children?: React.ReactNode;
  // Ce qui se lit et se coche avant de payer (avertissement, CGV, accès immédiat) ; bloque : tout n'est pas coché.
  accords?: React.ReactNode; bloque?: boolean;
}) {
  return (
    <div data-apercu>
      <TonPlan plan={plan}>
        {avis && (
          <p role="status" className="rounded-bloc bg-sauge px-4 py-3 text-t-detail font-semibold text-indigo leading-relaxed">{avis}</p>
        )}
        {accords}
        {/* La bande indigo de la trame (courbes de niveau) : la formule, le prix, et le bouton clair, celui qui va sur l'indigo. */}
        <section className={clsx(h.bande, h.contours, 'sm:!flex-row sm:flex-wrap sm:items-center sm:justify-between sm:!p-6')}>
          <span className={clsx(h.eyebrow, 'sm:basis-full')}>{formule}</span>
          <div>
            <div className="text-t-accueil font-extrabold leading-none tracking-tight tabular-nums">{prixEur} €</div>
            <div className="mt-2 text-t-note text-sur-indigo-discret">Prix final, TVA non applicable (art. 293 B du CGI)</div>
          </div>
          <div className="w-full sm:w-auto sm:min-w-[280px]">
            <Bouton ton="clair" onClick={onPayer} disabled={envoi || bloque}>
              {envoi ? 'Vérification…' : essaiSansPaiement ? 'Générer mon plan (test, sans paiement) →' : `Payer ${prixEur} € →`}
            </Bouton>
          </div>
        </section>
        <div className="sm:self-start sm:min-w-[280px]"><Bouton ton="contour" onClick={onRetour} disabled={envoi}>← Revenir au récapitulatif</Bouton></div>
        {children}
      </TonPlan>
    </div>
  );
}
