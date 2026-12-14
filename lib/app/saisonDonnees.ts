/**
 * Les lectures de « Ta saison » (lot 1 de l'app) : la table courses_saison avec la session du compte (les règles de la base
 * ne lui montrent que les siennes), les dossiers de course du compte, et, pour un coaché, les courses que son coaching
 * connaît déjà (en lecture). Sans la table (migration pas encore collée), rien ne casse : l'ajout est masqué et c'est
 * journalisé.
 */
import type { Acces } from './acces';
import { contexte, lien, plansDuCompte, type Contexte, type Recherche } from './contexte';
import { datesDesFiches } from './demonstration';
import { coursesDeDemonstration } from './demonstrationSaison';
import { dossiersDuCompte, type LigneDossier } from './dossiersGratuit';
import { ficheDuCompte, demandesDeLAthlete } from './demandes';
import { clesRetirees } from './retraits';
import { sansRetirees } from './retraitsPur';
import { COURSE_VIDE, fusionner, rattacherAuCoaching, silhouette, trier, type Course, type LigneSaison } from './saison';
import { clientServeur, clientService } from './supabase';
import { donneesTableau, fichesDePreparation, type DonneesTableau } from './tableauDuPlan';

export type Saison = { courses: Course[]; sansDate: LigneDossier[]; disponible: boolean };

export const COLONNES_SAISON = 'id, nom, course_date, distance_km, dplus_m, principale, inscription, ouverture_le, lien, temps_s, rang, partants, dossier_id';

async function lignesDuCompte(compteId: string): Promise<{ disponible: boolean; lignes: LigneSaison[] }> {
  const { data, error } = await (await clientServeur()).from('courses_saison').select(COLONNES_SAISON).eq('compte_id', compteId);
  if (error) {
    console.error('Calendrier illisible (migration courses_saison ?) :', error.message);
    return { disponible: false, lignes: [] };
  }
  return { disponible: true, lignes: (data ?? []) as unknown as LigneSaison[] };
}

// avecDossiers : faux en mode « coupe », où rien de l'app gratuite ne se lit.
export async function saisonDuCompte(compteId: string, avecDossiers: boolean): Promise<Saison> {
  const [{ disponible, lignes }, dossiers, retirees] = await Promise.all([lignesDuCompte(compteId), avecDossiers ? dossiersDuCompte(compteId) : [],
    clesRetirees(compteId)]);
  const saison = fusionner(lignes, dossiers);
  return { ...saison, courses: sansRetirees(saison.courses, retirees), disponible };
}

// Les courses que son coaching connaît : son objectif, ses courses de préparation, ses autres objectifs (leur nom et leur
// date). En lecture.
async function coursesConnues(ctx: Contexte, d: DonneesTableau, compteId: string | null): Promise<Course[]> {
  const connues: Course[] = [];
  const objectif = !ctx.sansObjectif && !ctx.plan.fond;
  const base = { ...COURSE_VIDE, source: 'coach' as const };
  if (objectif) {
    const c = ctx.plan.course;
    connues.push({ ...base, cle: 'c:objectif', plan: ctx.cle, nom: c.nom, date: c.date, km: Math.round(c.distance_km * 10) / 10 || null,
      dplus: c.dplus_m || null, principale: true, fiche: lien('/app/plan/course', ctx), profil: silhouette(ctx.plan.profil?.points) });
  }
  if (!ctx.sansObjectif) {
    const avecFiche = ctx.demonstration ? await datesDesFiches(ctx) : await fichesDePreparation(ctx.cle).catch(() => new Set<string>());
    for (const c of d.courses) {
      connues.push({ ...base, cle: `c:prepa:${c.date}:${c.nom}`, nom: c.nom, date: c.date, km: c.distance_km || null, dplus: c.dplus_m || null,
        fiche: avecFiche.has(c.date) ? lien('/app/plan/course', ctx, { course: c.date }) : null });
    }
  }
  if (compteId) {
    const autres = (await plansDuCompte(compteId)).filter((p) => p.coache && p.id !== ctx.cle && p.course_date);
    // Une saison de fond n'est pas une course : elle ne va pas sur la ligne.
    const { data: lignes } = autres.length
      ? await clientService().from('plans').select('id, fond:donnees->fond').in('id', autres.map((p) => p.id)) : { data: [] };
    const fonds = new Set((lignes ?? []).filter((l) => l.fond).map((l) => String(l.id)));
    for (const p of autres) {
      if (fonds.has(p.id)) continue;
      if (connues.some((x) => x.date === p.course_date && x.nom === p.course_nom)) continue;
      connues.push({ ...base, cle: `c:plan:${p.id}`, plan: p.id, nom: p.course_nom, date: p.course_date, principale: true });
    }
  }
  return connues;
}

// La saison d'un coaché : ce que son coaching connaît, et ce qu'il a ajouté (dans l'app seulement). Marche aussi quand
// l'app gratuite est coupée.
export async function saisonDuCoache(ctx: Contexte, d: DonneesTableau, mode: Acces['mode']): Promise<Saison> {
  if (ctx.demonstration) {
    return { courses: trier([...(await coursesConnues(ctx, d, null)), ...(await coursesDeDemonstration(ctx.jour))]), sansDate: [], disponible: true };
  }
  const { data } = await (await clientServeur()).auth.getClaims();
  const compteId = data?.claims?.sub ? String(data.claims.sub) : null;
  const [connues, siennes] = await Promise.all([
    coursesConnues(ctx, d, compteId),
    compteId ? saisonDuCompte(compteId, mode !== 'coupe') : { courses: [], sansDate: [], disponible: false },
  ]);
  // Ce que la personne a retiré (13/12/2026) : ses courses retirées, et l'objectif dont le retrait attend son coach (« Le
  // garder » le remet).
  const fiche = compteId ? await ficheDuCompte(compteId) : null;
  const [retirees, demandes] = await Promise.all([compteId ? clesRetirees(compteId) : new Set<string>(), fiche ? demandesDeLAthlete(fiche.id) : []]);
  const enRetrait = new Set(demandes.filter((x) => (x.champs as Record<string, unknown>)?.retrait && x.plan_id).map((x) => String(x.plan_id)));
  // Celles de son calendrier Nolio (14/12/2026) : une course saisie là-bas se voit ici.
  const deNolio = compteId
    ? await import('./courseNolioAthlete').then((m) => m.coursesNolioAMontrer(compteId, connues, siennes.courses)).catch(() => [] as Course[]) : [];
  return { ...siennes, courses: trier(rattacherAuCoaching(sansRetirees([...connues, ...deNolio], retirees, enRetrait), siennes.courses)) };
}

// La saison d'un compte connecté quand l'app gratuite est ouverte pour lui (coach, 07/12/2026 : « j'ai rentré l'adresse, je n'ai pas ma
// course »). Un COACHÉ y trouve, en plus de ses courses, ce que son coaching connaît (objectif, préparations) : sans cela, ouvrir l'app
// gratuite lui cachait ses objectifs. Tout autre compte : ses courses seules, comme avant.
export async function saisonDuCompteOuvert(acces: Acces, recherche: Recherche): Promise<Saison> {
  if (acces.coache) {
    const ctx = await contexte(recherche, { sansObjectif: true }).catch(() => null);
    if (ctx?.coache) return saisonDuCoache(ctx, await donneesTableau(ctx), acces.mode);
  }
  return saisonDuCompte(acces.compteId ?? '', true);
}
