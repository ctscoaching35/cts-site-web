import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import DossierObjectif, { ficheDePreparation, PageDuPlan, SANS_TRACE_DE_PREPARATION } from '@/components/app/courses/DossierObjectif';
import { effacerStrategie } from '@/lib/app/actionsStrategie';
import { contexte, lien, type Recherche } from '@/lib/app/contexte';
import { demandeDuPlan } from '@/lib/app/coursePlan';
import { calculateurDeLaCourse, fichesDePreparationDuPlan, niveauEtStrategies, placeDeLObjectif } from '@/lib/app/fichesDuPlan';
import { COURSE_OBJECTIF } from '@/lib/app/strategie';
import { donneesTableau } from '@/lib/app/tableauDuPlan';

export const metadata: Metadata = { title: 'Ton dossier de course' };

// Le dossier de course de l'objectif (cadrage, 3.4 ; maquette validée le 19/10/2026, puis refonte de l'app payante, étape (c) :
// maquette du 16/11/2026). Depuis le 21/12/2026, la trame de la page d'une course de l'app gratuite (ses modules, sa colonne
// de droite : components/app/courses/DossierObjectif.tsx), avec les données et les textes du plan. Son adresse reste celle
// d'avant : « /app/plan/jour-j » y mène, à « Ton jour J » (#jour-j). Avec ?course=AAAA-MM-JJ, la fiche d'une course de
// préparation (PO3), dans l'app (décision coach du 19/10/2026), dans la même trame.
export default async function TaCourse({ searchParams }: { searchParams: Recherche }) {
  const ctx = await contexte(searchParams);
  const { plan } = ctx;
  // Une saison de fond n'a pas de course : ni dossier ni fiche, sa page Courses (ses courses de préparation, « Ajouter »).
  if (plan.fond) redirect(lien('/app/courses', ctx));
  const { niveau, strategies } = await niveauEtStrategies(ctx);
  // ?course=AAAA-MM-JJ : la fiche d'une course de préparation (PO3), dans l'app (décision coach du 19/10/2026).
  const course = (await searchParams).course;
  if (typeof course === 'string') {
    const fiche = (await fichesDePreparationDuPlan(ctx))[course];
    if (fiche) {
      const strategie = strategies[course] ?? null;
      return (
        <PageDuPlan ctx={ctx} fiche={ficheDePreparation(fiche, course)} sansTrace={SANS_TRACE_DE_PREPARATION} completer={false} demande={null}
          strategie={strategie} calculateur={calculateurDeLaCourse(ctx, fiche.course.temps_cible, niveau, strategie, course)}
          effacer={effacerStrategie.bind(null, ctx.cle, course)} />
      );
    }
  }
  const strategie = strategies[COURSE_OBJECTIF] ?? null;
  const place = placeDeLObjectif(ctx, ctx.aLaMain ? null : await donneesTableau(ctx).catch(() => null));
  return (
    <DossierObjectif ctx={ctx} demande={demandeDuPlan(plan, niveau, ctx.jour)} strategie={strategie}
      calculateur={calculateurDeLaCourse(ctx, plan.course.temps_cible, niveau, strategie, COURSE_OBJECTIF)}
      effacer={effacerStrategie.bind(null, ctx.cle, COURSE_OBJECTIF)} place={place} />
  );
}
