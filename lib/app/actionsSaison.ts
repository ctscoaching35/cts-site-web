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
import { ficheDuCompte } from './demandes';
import { lireModification, lireNouvelle } from './saison';
import { clientServeur, supabaseConfigure } from './supabase';

export type EtatSaison = { ok: boolean; message: string };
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

async function inserer(compteId: string, ligne: Record<string, unknown>): Promise<EtatSaison> {
  await assurerCompte(compteId);
  const supabase = await clientServeur();
  const { count, error: illisible } = await supabase.from('courses_saison').select('id', { count: 'exact', head: true }).eq('compte_id', compteId);
  if (illisible) return fini(illisible, 'Calendrier illisible');
  if ((count ?? 0) >= AU_PLUS) return { ok: false, message: `Ton calendrier garde ${AU_PLUS} courses au plus : retires-en une.` };
  const { error } = await supabase.from('courses_saison').insert({ ...ligne, compte_id: compteId });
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
export async function modifierCourse(cle: string, changement: unknown): Promise<EtatSaison> {
  const compte = await compteDuCalendrier();
  const [genre, id] = String(cle).split(':');
  if (!compte || !UUID.test(id ?? '')) return { ok: false, message: SESSION_EXPIREE };
  const lu = lireModification(changement);
  if (!lu.ok) return { ok: false, message: lu.message };
  const supabase = await clientServeur();
  if (genre === 's') {
    const { error } = await supabase.from('courses_saison').update({ ...lu.colonnes, maj_le: new Date().toISOString() })
      .eq('id', id).eq('compte_id', compte.id);
    return fini(error, 'Changer une course du calendrier');
  }
  if (genre !== 'd' || !compte.dossiers) return { ok: false, message: ECHEC };
  const { data: d } = await supabase.from('courses_gratuites').select('nom, course_date, distance_km, dplus_m')
    .eq('compte_id', compte.id).eq('id', id).maybeSingle();
  if (!d?.course_date) return { ok: false, message: ECHEC };
  return inserer(compte.id, { nom: String(d.nom).slice(0, 80), course_date: d.course_date, distance_km: d.distance_km, dplus_m: d.dplus_m,
    ...lu.colonnes, dossier_id: id });
}

export async function retirerCourse(cle: string): Promise<EtatSaison> {
  const compte = await compteDuCalendrier();
  const [genre, id] = String(cle).split(':');
  if (!compte || genre !== 's' || !UUID.test(id ?? '')) return { ok: false, message: SESSION_EXPIREE };
  const { error } = await (await clientServeur()).from('courses_saison').delete().eq('id', id).eq('compte_id', compte.id);
  return fini(error, 'Retirer une course du calendrier');
}
