/**
 * L'APERÇU AVANT L'ACHAT d'un plan figé (679, 687) : la page « Ton plan » calculée sur ses réponses, puis la formule, le
 * prix et le paiement. Ni première semaine ni blocs : ils disparaissent de l'aperçu. Le questionnaire des neuf écrans
 * (QuestionnairePlan.tsx) l'affiche avec `plan` rendu par lib/planVendu.ts. Aucun texte n'invite à échanger
 * avec le coach.
 */
import TonPlan from '@/components/plan/TonPlan';
import type { VueTonPlan } from '@/lib/tonPlan';

const boutonCls = 'inline-flex items-center justify-center min-h-12 px-6 rounded-xl bg-teal text-white text-sm font-bold disabled:opacity-50 disabled:cursor-not-allowed';
const boutonSecondaireCls = 'inline-flex items-center justify-center min-h-11 px-4 rounded-xl border border-indigo/20 text-indigo text-sm font-bold';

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
          <p role="status" className="bg-sand rounded-r-xl border-l-4 border-teal px-4 py-3 text-[0.8125rem] text-indigo leading-relaxed">{avis}</p>
        )}
        {accords}
        <section className="bg-indigo text-white rounded-[18px] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div>
            <div className="eyebrow text-teal-light mb-2">{formule}</div>
            <div className="text-4xl font-black">{prixEur} €</div>
            <div className="mt-1 text-xs text-white/70">Prix final, TVA non applicable (art. 293 B du CGI)</div>
          </div>
          <button type="button" onClick={onPayer} disabled={envoi || bloque} className={boutonCls}>
            {envoi ? 'Vérification…' : essaiSansPaiement ? 'Générer mon plan (test, sans paiement) →' : `Payer ${prixEur} € →`}
          </button>
        </section>
        <button type="button" onClick={onRetour} disabled={envoi} className={boutonSecondaireCls}>← Revenir au récapitulatif</button>
        {children}
      </TonPlan>
    </div>
  );
}
