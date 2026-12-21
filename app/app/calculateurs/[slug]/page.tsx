import type { Metadata } from 'next';
import CadreSite from '@/components/app/CadreSite';

export const metadata: Metadata = { title: 'Calculateur' };
import { notFound } from 'next/navigation';
import { lireCalculateurs, calculateurParSlug } from '@/lib/app/bibliotheque';
import { garderStrategie } from '@/lib/app/actionsStrategie';
import { contexte, lien, type Recherche } from '@/lib/app/contexte';
import { estGratuit, lireAcces } from '@/lib/app/acces';
import { cleCourse, CLES_ENTREES, COURSE_OBJECTIF } from '@/lib/app/strategie';

// Un calculateur ouvert dans l'app (décision coach du 11/10/2026) : la page du site elle-même, dans
// un cadre, sous la barre d'onglets, comme une fiche. Seuls les calculateurs de la page qui les
// présente (public/calculateurs.html) s'ouvrent ici.
export default async function CalculateurApp({
  params, searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Recherche;
}) {
  // L'app gratuite : le visiteur et le compte gratuit ouvrent un calculateur sans plan à lire (avant, un lien d'une fiche
  // les renvoyait ailleurs). Rien ne s'y garde : leur stratégie se range depuis la fiche d'une course.
  const acces = await lireAcces();
  const gratuit = estGratuit(acces);
  const ctx = gratuit ? null : await contexte(searchParams, { sansObjectif: true });
  const { slug } = await params;
  const calculateur = calculateurParSlug(lireCalculateurs(), slug);
  if (!calculateur) notFound();
  // Ouvert depuis une fiche de course : la durée et le niveau passent au calculateur, qui les prérempli, ou les réponses
  // de sa stratégie gardée ; garder, la fiche de course où « Garder ma stratégie » la range (décision coach du
  // 20/10/2026), puis il y revient.
  const r = await searchParams;
  const garder = ctx && slug === 'calculateur-nutrition' ? cleCourse(r.garder) : null;
  const prerempli = new URLSearchParams([...CLES_ENTREES, 'garder'].flatMap((k) => (typeof r[k] === 'string' ? [[k, r[k] as string]] : []))).toString();
  // C31 et Q10 (05/11/2026 au soir) : il revient d'où il a été ouvert, la fiche de course (la page « Ton jour J » est retirée) ;
  // depuis le 21/12/2026, à son module « Nutrition », qui s'y déplie avec la stratégie qu'il vient de garder.
  const fiche = !ctx ? null : garder ? `${lien('/app/plan/course', ctx, garder === COURSE_OBJECTIF ? undefined : { course: garder })}#nutrition` : null;
  return <CadreSite src={`/${calculateur.slug}${prerempli ? `?${prerempli}` : ''}`} titre={calculateur.titre}
    retour={{ href: fiche ?? (ctx ? lien('/app/bibliotheque', ctx) : '/app/bibliotheque'), libelle: 'Retour' }}
    garder={ctx && garder ? garderStrategie.bind(null, ctx.cle, garder) : undefined} masquer=".titre .surtitre" peau />;
}
