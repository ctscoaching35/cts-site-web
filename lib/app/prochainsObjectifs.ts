/**
 * LE PROCHAIN OBJECTIF DE CHAQUE COACHÉ, à côté de son nom (coach, 07/12/2026 : « la vue d'ensemble des athlètes et leurs futurs objectifs, ou rien ») : ses objectifs
 * enregistrés (hors saison de fond), les courses du calendrier de son app et ses compétitions dans Nolio (14/12/2026). Une lecture qui échoue ne donne rien, jamais une erreur de la page. Côté serveur.
 */
import { prochainParAthlete, type ProchainObjectif } from './prochainObjectifPur';
import { estUneSaisonDeFond } from './reessayerDeSaison';
import { clientService } from './supabase';

export async function prochainsObjectifs(athletes: string[], jour: string): Promise<Map<string, ProchainObjectif>> {
  if (!athletes.length) return new Map();
  const service = clientService();
  const courses: ProchainObjectif[] = [];
  const { data: liens } = await service.from('coaching').select('plan_id, athlete_id').in('athlete_id', athletes);
  const ids = (liens ?? []).map((l) => l.plan_id as string);
  if (ids.length) {
    const { data } = await service.from('plans').select('id, course_nom, course_date, parametres').in('id', ids).gte('course_date', jour);
    for (const p of (data ?? []) as { id: string; course_nom: string | null; course_date: string; parametres: unknown }[]) {
      if (estUneSaisonDeFond(p.parametres)) continue;
      const athlete = String((liens ?? []).find((l) => l.plan_id === p.id)?.athlete_id ?? '');
      courses.push({ athlete, nom: String(p.course_nom ?? '').trim(), date: String(p.course_date).slice(0, 10) });
    }
  }
  const { data: fiches } = await service.from('athletes_coaches').select('id, compte_id, nolio_athlete_id').in('id', athletes);
  // Nolio injoignable : ses autres courses restent.
  try {
    const { coursesGardees } = await import('./coursesNolio');
    await Promise.all(((fiches ?? []) as { id: string; nolio_athlete_id: string | null }[]).filter((f) => f.nolio_athlete_id).map(async (f) => {
      const siennes = await coursesGardees(String(f.nolio_athlete_id)).catch(() => []);
      for (const c of siennes) if (c.date >= jour) courses.push({ athlete: f.id, nom: c.nom, date: c.date });
    }));
  } catch (e) {
    console.error('Courses de Nolio non lues :', e instanceof Error ? e.message : e);
  }
  const deCompte = new Map(((fiches ?? []) as { id: string; compte_id: string | null }[]).filter((f) => f.compte_id).map((f) => [String(f.compte_id), f.id]));
  if (deCompte.size) {
    const { data } = await service.from('courses_saison').select('compte_id, nom, course_date, inscription').in('compte_id', [...deCompte.keys()]).gte('course_date', jour);
    for (const c of (data ?? []) as { compte_id: string; nom: string | null; course_date: string; inscription: string | null }[]) {
      if (c.inscription === 'paspris') continue;
      courses.push({ athlete: String(deCompte.get(c.compte_id)), nom: String(c.nom ?? '').trim(), date: String(c.course_date).slice(0, 10) });
    }
  }
  return prochainParAthlete(courses, jour);
}
