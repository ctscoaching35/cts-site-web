import Link from 'next/link';
import { Carte } from './Ui';
import { lienDuPlan, TEXTES_PLAN } from '@/lib/app/ecranPlanCoaching';
import type { EtatDuLancement } from '@/lib/app/pageAthleteSimple';
import { dateLongue } from '@/lib/app/plan';

// SOUS LA CARTE « CE QUE J’AI BESOIN DE SAVOIR », SOUS LA 9.x SEULEMENT : le plan de son objectif à venir (25/12, 384 : « Générer son plan » remplace « Lancer sa préparation », l'écriture semaine par semaine est
// en pause). Ce qui se montre : lib/app/pageAthleteSimple.ts, etatDuLancement. L'alerte du moteur sur cet objectif (entrée 234, lib/app/alerteCoach.ts) se dit juste au-dessus.
export default function LancerSaPreparation({ planId, etat, alertes }: { planId: string; etat: EtatDuLancement | null; alertes: string[] }) {
  if (!etat) return null;
  return (
    <Carte id="lancer-sa-preparation" className="!p-5 space-y-3 scroll-mt-6">
      {alertes.map((phrase) => <p key={phrase} className="rounded-champ bg-ambre-fond p-3 text-t-detail leading-relaxed text-ambre-texte">{phrase}</p>)}
      {'programme' in etat ? (
        <p className="text-t-detail font-semibold text-vert">Programmé : il démarre tout seul le {dateLongue(etat.programme, true)}.</p>
      ) : (
        <Link href={lienDuPlan(planId)} className="w-full inline-flex items-center justify-center min-h-12 px-5 rounded-champ bg-vert text-blanc text-sm font-bold">
          {etat.plan === 'a_reprendre' ? TEXTES_PLAN.reprendreLEnvoi : TEXTES_PLAN.genererSonPlan} ›
        </Link>
      )}
    </Carte>
  );
}
