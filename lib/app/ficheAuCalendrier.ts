/**
 * La fiche et la course du calendrier restent une seule course quand l'une des deux change (14/12/2026). Côté serveur, avec
 * la session du compte. Ce fichier n'est PAS une action serveur : il prend un compte en paramètre.
 */
import { nomDeLaCourse, type ReponseCourseLibre } from './courseLibre';
import { dossierDuCompte, dossiersDuCompte } from './dossiersGratuit';
import { appelBref, ecrireFiche } from './ficheAJour';
import { aUneTrace, recalculerFiche, saisieDeLaFiche } from './ficheRecalcul';
import type { Colonnes } from './saison';
import { clientServeur } from './supabase';

const memeNom = (a: string, b: string) => a.trim().toLocaleLowerCase('fr') === b.trim().toLocaleLowerCase('fr');

type Avant = { nom: string; course_date: string | null; distance_km: number | string | null; dplus_m: number | null };

// La fiche a changé : la course du calendrier qui la porte (rattachée, ou au même nom ou seule à sa date) prend ce qui a changé.
export async function suivreLaFiche(compteId: string, id: string, avant: Avant, reponse: ReponseCourseLibre): Promise<void> {
  const supabase = await clientServeur();
  const { data } = await supabase.from('courses_saison').select('id, nom, course_date, dossier_id').eq('compte_id', compteId);
  const lignes = data ?? [];
  const ceJour = lignes.filter((l) => l.course_date === avant.course_date && !l.dossier_id);
  const ligne = lignes.find((l) => l.dossier_id === id) ?? ceJour.find((l) => memeNom(l.nom, avant.nom)) ?? (ceJour.length === 1 ? ceJour[0] : null);
  if (!ligne) return;
  const c = reponse.course;
  const change: Colonnes = {};
  if (nomDeLaCourse(reponse) !== avant.nom) change.nom = nomDeLaCourse(reponse).slice(0, 80);
  if (c.date !== avant.course_date) change.course_date = c.date;
  if (c.distance_km !== Number(avant.distance_km)) change.distance_km = c.distance_km;
  if (Math.round(c.dplus_m) !== avant.dplus_m) change.dplus_m = Math.round(c.dplus_m);
  const { error } = await supabase.from('courses_saison').update({ ...change, dossier_id: id, maj_le: new Date().toISOString() })
    .eq('id', ligne.id).eq('compte_id', compteId);
  if (error) console.error('La course ne suit pas sa fiche :', error.message);
  else if (Object.keys(change).length) {
    await import('./courseNolioAthlete').then((m) => m.suivreDansNolio(compteId, String(ligne.id))).catch((e) => console.error('Nolio non suivi :', e));
  }
}

// La course change : sa fiche, s'il y en a une, est recalculée. Rend son identifiant, pour que le lien soit noté. Une fiche
// faite d'après une trace garde sa distance et son D+.
export async function ficheSuitLaCourse(compteId: string, ligne: { nom: string; course_date: string; dossier_id: string | null },
  change: Colonnes): Promise<string | null> {
  let id = ligne.dossier_id;
  if (!id) {
    const ceJour = (await dossiersDuCompte(compteId)).filter((d) => d.date === ligne.course_date);
    id = ceJour.find((d) => memeNom(d.nom, ligne.nom))?.id ?? (ceJour.length === 1 ? ceJour[0].id : null);
  }
  if (!id) return null;
  if (!['nom', 'course_date', 'distance_km', 'dplus_m'].some((k) => k in change)) return id;
  try {
    const d = await dossierDuCompte(compteId, id);
    if (!d) return id;
    const s = saisieDeLaFiche(d);
    if (change.nom) s.nom = change.nom;
    if (change.course_date) s.date = change.course_date;
    if (!aUneTrace(d)) {
      if (change.distance_km) s.distance = String(change.distance_km);
      if (change.dplus_m != null) s.dplus = String(change.dplus_m);
    }
    const r = await recalculerFiche(d, s, d.entrees.reperes ?? null, null, appelBref);
    if (r.ok) await ecrireFiche(compteId, id, r.entrees, r.reponse);
  } catch (e) {
    console.error('La fiche ne suit pas sa course :', e instanceof Error ? e.message : e);
  }
  return id;
}

// Les lignes du calendrier au même nom et à la même date : ce que la personne dit d'une course de son coaching.
export async function lignesDeLaCourse(compteId: string, nom: string, date: string): Promise<string[]> {
  const { data } = await (await clientServeur()).from('courses_saison').select('id, nom').eq('compte_id', compteId).eq('course_date', date);
  const lignes = data ?? [];
  const nommees = lignes.filter((l) => memeNom(l.nom, nom));
  // La seule ligne de ce jour, sous un autre nom : c'est la même course (26/12/2026).
  return (nommees.length || lignes.length !== 1 ? nommees : lignes).map((l) => String(l.id));
}
