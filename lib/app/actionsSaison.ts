'use server';
/**
 * Les actions du calendrier (lot 1 de l'app) : ajouter, changer, retirer une course. Pour un compte gratuit et pour un
 * coaché (même app gratuite coupée) ; personne d'autre. Les lignes s'écrivent avec la session du compte (les règles de la
 * base : chacun ne touche que les siennes). Rien ne part vers Nolio, ni vers l'espace coach.
 */
import { revalidatePath } from 'next/cache';
import { lireAcces } from './acces';
import { assurerCompte } from './compteGratuit';
import { plansDuCompte } from './contexte';
import { demanderRetrait } from './actionsObjectifs';
import { ficheDuCompte } from './demandes';
import { cleRetrait } from './retraitsPur';
import { lireModification, lireNouvelle } from './saison';
import { ficheSuitLaCourse, lignesDeLaCourse } from './ficheAuCalendrier';
import { clientServeur, supabaseConfigure } from './supabase';

export type EtatSaison = { ok: boolean; message: string };
// Nolio suit le calendrier d'un coaché relié (14/12/2026) ; chargé à la demande, et jamais un échec de l'action.
const nolio = async (faire: (m: typeof import('./courseNolioAthlete')) => Promise<void>) => {
  try { await faire(await import('./courseNolioAthlete')); } catch (e) { console.error('Nolio non suivi :', e instanceof Error ? e.message : e); }
};
// Au plus cent courses par compte.
const AU_PLUS = 100;
const SESSION_EXPIREE = 'Ta session a expiré : reconnecte-toi.';
const ECHEC = 'L’enregistrement n’a pas abouti. Réessaie dans un moment.';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const aujourdhui = () => new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris' }).format(new Date());

async function compteDuCalendrier(): Promise<{ id: string; dossiers: boolean } | null> {
  if (!supabaseConfigure()) return null;
  const acces = await lireAcces();
  const dossiers = acces.mode !== 'coupe';
  if (acces.cas === 'gratuit' && acces.compteId) return { id: acces.compteId, dossiers };
  if (acces.cas !== 'normal') return null;
  const { data } = await (await clientServeur()).auth.getClaims();
  const id = data?.claims?.sub ? String(data.claims.sub) : null;
  if (!id) return null;
  const coache = (await plansDuCompte(id)).some((p) => p.coache) || Boolean(await ficheDuCompte(id));
  return coache ? { id, dossiers } : null;
}

const fini = (erreur: { message: string } | null, quoi: string): EtatSaison => {
  if (erreur) {
    console.error(`${quoi} :`, erreur.message);
    return { ok: false, message: ECHEC };
  }
  revalidatePath('/app', 'layout');
  return { ok: true, message: '' };
};

// versNolio : faux pour la ligne qui ne porte que l'inscription d'une course déjà connue du coaching.
async function inserer(compteId: string, ligne: Record<string, unknown>, versNolio = true): Promise<EtatSaison> {
  await assurerCompte(compteId);
  const supabase = await clientServeur();
  const { count, error: illisible } = await supabase.from('courses_saison').select('id', { count: 'exact', head: true }).eq('compte_id', compteId);
  if (illisible) return fini(illisible, 'Calendrier illisible');
  if ((count ?? 0) >= AU_PLUS) return { ok: false, message: `Ton calendrier garde ${AU_PLUS} courses au plus : retires-en une.` };
  const { error } = await supabase.from('courses_saison').insert({ ...ligne, compte_id: compteId });
  if (!error && versNolio) {
    await nolio(async (m) => {
      for (const id of await lignesDeLaCourse(compteId, String(ligne.nom), String(ligne.course_date))) await m.suivreDansNolio(compteId, id);
    });
  }
  return fini(error, 'Ajouter une course au calendrier');
}

export async function ajouterCourse(entree: unknown): Promise<EtatSaison> {
  const compte = await compteDuCalendrier();
  if (!compte) return { ok: false, message: SESSION_EXPIREE };
  const lu = lireNouvelle(entree, aujourdhui());
  if (!lu.ok) return { ok: false, message: lu.message };
  return inserer(compte.id, lu.colonnes);
}

// cle : 's:<id>' une course du calendrier ; 'd:<id>' un dossier de course, qui entre au calendrier à son premier changement.
// 'c:<…>' : une course d'un coaching. Son nom et sa date restent ceux du coaching ; ce que la personne en dit (inscription,
// place, résultat) se garde sur une ligne de son calendrier au même nom et à la même date (`course`).
export async function modifierCourse(cle: string, changement: unknown, course?: unknown): Promise<EtatSaison> {
  const compte = await compteDuCalendrier();
  const [genre, id] = String(cle).split(':');
  if (compte && genre === 'c') return suivreUneCourseDuCoaching(compte.id, changement, course);
  if (!compte || !UUID.test(id ?? '')) return { ok: false, message: SESSION_EXPIREE };
  const supabase = await clientServeur();
  if (genre === 's') {
    const { data: ligne } = await supabase.from('courses_saison').select('nom, course_date, dossier_id, distance_km, dplus_m').eq('id', id).eq('compte_id', compte.id).maybeSingle();
    const lu = lireModification(changement, { km: ligne?.distance_km, dplus: ligne?.dplus_m, date: ligne?.course_date });
    if (!lu.ok) return { ok: false, message: lu.message };
    // Sa fiche, rattachée par son nom ou sa date, se note avant qu'ils changent : sans cela les deux se séparent.
    const fiche = ligne && compte.dossiers ? await ficheSuitLaCourse(compte.id, ligne, lu.colonnes) : null;
    const { error } = await supabase.from('courses_saison')
      .update({ ...lu.colonnes, ...(fiche ? { dossier_id: fiche } : {}), maj_le: new Date().toISOString() })
      .eq('id', id).eq('compte_id', compte.id);
    if (!error && ['nom', 'course_date', 'distance_km', 'dplus_m', 'principale'].some((k) => k in lu.colonnes)) await nolio((m) => m.suivreDansNolio(compte.id, id));
    return fini(error, 'Changer une course du calendrier');
  }
  if (genre !== 'd' || !compte.dossiers) return { ok: false, message: ECHEC };
  const { data: d } = await supabase.from('courses_gratuites').select('nom, course_date, distance_km, dplus_m')
    .eq('compte_id', compte.id).eq('id', id).maybeSingle();
  if (!d?.course_date) return { ok: false, message: ECHEC };
  const lu = lireModification(changement, { km: d.distance_km, dplus: d.dplus_m, date: d.course_date });
  if (!lu.ok) return { ok: false, message: lu.message };
  await ficheSuitLaCourse(compte.id, { nom: d.nom, course_date: d.course_date, dossier_id: id }, lu.colonnes);
  return inserer(compte.id, { nom: String(d.nom).slice(0, 80), course_date: d.course_date, distance_km: d.distance_km, dplus_m: d.dplus_m,
    ...lu.colonnes, dossier_id: id });
}

async function suivreUneCourseDuCoaching(compteId: string, changement: unknown, course: unknown): Promise<EtatSaison> {
  const k = (course ?? {}) as Record<string, unknown>;
  const lu = lireModification(changement, { km: k.km as number | null, dplus: k.dplus as number | null, date: k.date as string | null });
  if (!lu.ok) return { ok: false, message: lu.message };
  const base = lireModification({ nom: k.nom, date: k.date, km: k.km, dplus: k.dplus, principale: k.principale === true });
  if (!base.ok || !base.colonnes.nom || !base.colonnes.course_date) return { ok: false, message: ECHEC };
  const { nom: _nom, course_date: _date, distance_km: _km, dplus_m: _dplus, ...suivi } = lu.colonnes;
  const lignes = await lignesDeLaCourse(compteId, base.colonnes.nom, base.colonnes.course_date);
  if (!lignes.length) return inserer(compteId, { ...base.colonnes, ...suivi }, false);
  const { error } = await (await clientServeur()).from('courses_saison').update({ ...suivi, maj_le: new Date().toISOString() })
    .in('id', lignes).eq('compte_id', compteId);
  return fini(error, 'Changer une course du coaching');
}

// Retirer une course de son calendrier : la sienne, sa fiche seule, ou celle d'un coaching (décision du coach du
// 13/12/2026 : l'athlète est libre, son coach est informé). Le retrait se note ; une course de coaching qui vient d'un
// objectif le signale aussi à son coach, qui décide du plan et de Nolio. Aucune fiche n'est supprimée.
export async function retirerCourse(entree: unknown): Promise<EtatSaison> {
  const compte = await compteDuCalendrier();
  const e = (entree ?? {}) as Record<string, unknown>;
  const cle = String(e.cle ?? '').slice(0, 180);
  const date = String(e.date ?? '').slice(0, 10);
  const nom = String(e.nom ?? '').trim().slice(0, 120) || 'Course';
  const [genre, id] = cle.split(':');
  if (!compte || !['s', 'd', 'c'].includes(genre) || !id || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return { ok: false, message: SESSION_EXPIREE };
  if (genre !== 'c' && !UUID.test(id)) return { ok: false, message: SESSION_EXPIREE };
  const supabase = await clientServeur();
  const noter = (cles: string[]) => supabase.from('courses_retirees')
    .upsert(cles.map((c) => ({ compte_id: compte.id, cle: cleRetrait({ cle: c, date }), nom, course_date: date })), { onConflict: 'compte_id,cle' });
  await assurerCompte(compte.id);
  if (genre === 's') {
    const { data: ligne } = await supabase.from('courses_saison').select('dossier_id').eq('id', id).eq('compte_id', compte.id).maybeSingle();
    const { error } = await supabase.from('courses_saison').delete().eq('id', id).eq('compte_id', compte.id);
    if (error) return fini(error, 'Retirer une course du calendrier');
    await nolio((m) => m.retirerDeNolio(compte.id, id, date));
    // Sa fiche ne doit pas faire revenir la course. Sans la table des retraits, le retrait de la course reste fait.
    const fiche = String(ligne?.dossier_id ?? e.dossier ?? '');
    const { error: note } = await noter([cle, ...(UUID.test(fiche) ? [`d:${fiche}`] : [])]);
    if (note) console.error('Retrait non noté (migration courses_retirees ?) :', note.message);
    return fini(null, '');
  }
  // Une course de coaching qui porte une fiche : la fiche ne doit pas la faire revenir.
  const fiche = String(e.dossier ?? '');
  const { error } = await noter([cle, ...(genre === 'c' && UUID.test(fiche) ? [`d:${fiche}`] : [])]);
  if (error) return fini(error, 'Retirer une course du calendrier');
  // La ligne qui portait son inscription part avec elle : sinon la course reviendrait.
  if (genre === 'c') {
    const lignes = await lignesDeLaCourse(compte.id, nom, date);
    if (lignes.length) await supabase.from('courses_saison').delete().in('id', lignes).eq('compte_id', compte.id);
  }
  const plan = String(e.plan ?? '');
  if (genre === 'c' && UUID.test(plan)) await demanderRetrait(plan);
  return fini(null, '');
}
