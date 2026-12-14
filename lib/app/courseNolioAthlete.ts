/**
 * UNE COURSE SAISIE UNE SEULE FOIS (demande du coach du 14/12/2026) : pour un coaché relié à Nolio, les compétitions de son
 * calendrier Nolio se voient dans son app, et une course qu'il ajoute dans son app s'écrit dans son Nolio. L'app ne corrige
 * et ne retire que ce qu'elle a elle-même écrit (table courses_nolio). Côté serveur ; rien ici ne fait échouer l'app.
 * Ce fichier n'est PAS une action serveur : il prend un compte en paramètre.
 */
import { destinataire } from './coaching';
import { competitionDe, coursesDeNolioAMontrer, empreinteDe, type LigneAEcrire } from './courseNolioPur';
import { coursesDansNolio } from './coursesNolio';
import { coursesDeSonApp, objectifsDuCompte } from './coursesDeSonApp';
import { appelNolio, listeNolio, nolioConfigure, refusNolio } from './nolio';
import type { Course } from './saison';
import { clientService } from './supabase';

const aujourdhui = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date());
const dire = (quoi: string, e: unknown) => console.error(`${quoi} :`, e instanceof Error ? e.message : e);

// Son nom dans Nolio, par sa fiche de coaching en cours ; null pour tout autre compte.
export async function athleteNolioDuCompte(compteId: string): Promise<string | null> {
  if (!nolioConfigure()) return null;
  const { data } = await clientService().from('athletes_coaches').select('nolio_athlete_id, mode, ancien_le').eq('compte_id', compteId);
  const fiche = (data ?? []).find((f) => f.nolio_athlete_id && f.mode !== 'plan' && !f.ancien_le);
  return fiche ? String(fiche.nolio_athlete_id) : null;
}

export async function coursesNolioAMontrer(compteId: string, connues: Course[], siennes: Course[]): Promise<Course[]> {
  try {
    const usr = await athleteNolioDuCompte(compteId);
    if (!usr) return [];
    const [nolio, { data }] = await Promise.all([coursesDansNolio(usr), clientService().from('courses_nolio').select('nolio_id').eq('compte_id', compteId)]);
    return coursesDeNolioAMontrer(nolio, new Set((data ?? []).map((l) => String(l.nolio_id))), connues, siennes);
  } catch (e) {
    dire('Courses de Nolio non lues pour son app', e);
    return [];
  }
}

const effacer = async (nolioId: string, qui: string) => {
  const r = await appelNolio('DELETE', `planned/competitions/${nolioId}/${qui}`);
  if (![200, 204, 404].includes(r.statut)) throw new Error(refusNolio(r, 'la course'));
};

// Une course ajoutée ou changée dans son app : Nolio la reçoit, ou la récrit (la nouvelle d'abord, l'ancienne ensuite).
export async function suivreDansNolio(compteId: string, courseId: string): Promise<void> {
  try {
    const usr = await athleteNolioDuCompte(compteId);
    if (!usr) return;
    const service = clientService();
    // Sans la table, rien ne s'écrit : on ne saurait plus le corriger ni le retirer.
    const { data: trace, error } = await service.from('courses_nolio').select('nolio_id, empreinte').eq('compte_id', compteId).eq('course_id', courseId).maybeSingle();
    if (error) return dire('Table courses_nolio illisible (migration ?)', error.message);
    const { data: ligne } = await service.from('courses_saison').select('nom, course_date, distance_km, dplus_m, principale')
      .eq('compte_id', compteId).eq('id', courseId).maybeSingle();
    const l = ligne as LigneAEcrire | null;
    if (!l || l.course_date < aujourdhui() || trace?.empreinte === empreinteDe(l)) return;
    const d = await destinataire(usr);
    if (!trace) {
      // Un objectif de son coaching à cette date, ou une compétition déjà là : rien à ajouter.
      if ((await objectifsDuCompte(compteId)).some((o) => String(o.date).slice(0, 10) === l.course_date)) return;
      const deja = await listeNolio<{ id: string }>(`planned/competitions/?date_from=${l.course_date}&date_to=${l.course_date}${d.moi ? '' : `&athlete=${d.usr}`}`);
      if (deja.length) return;
    }
    const corps = competitionDe(l);
    const r = await appelNolio('POST', 'planned/competitions/', d.moi ? corps : { ...corps, athletes: [d.usr] });
    if (r.statut !== 201 && r.statut !== 200) throw new Error(refusNolio(r, 'la course'));
    const nolioId = String(r.corps?.id ?? '');
    if (!nolioId) return;
    const { error: note } = await service.from('courses_nolio')
      .upsert({ compte_id: compteId, course_id: courseId, nolio_id: nolioId, empreinte: empreinteDe(l) }, { onConflict: 'compte_id,course_id' });
    if (note) return dire('Course écrite dans Nolio, non notée', note.message);
    if (trace) await effacer(String(trace.nolio_id), d.moi ? '' : `?athlete=${d.usr}`);
  } catch (e) {
    dire('Course non portée dans Nolio', e);
  }
}

// LE RATTRAPAGE (le coach, 14/12/2026) : ses courses à venir saisies avant ce partage, ou dont l'envoi a échoué, partent
// dans Nolio. Les mêmes règles qu'à la saisie : rien s'il y a déjà une compétition ou un objectif ce jour-là.
export async function rattraperDansNolio(compteId: string): Promise<void> {
  try {
    if (!(await athleteNolioDuCompte(compteId))) return;
    for (const c of await coursesDeSonApp(compteId)) await suivreDansNolio(compteId, c.id.replace(/^app_/, ''));
  } catch (e) {
    dire('Rattrapage vers Nolio', e);
  }
}

// Une course à venir retirée de son app : seule celle que l'app avait écrite part de Nolio.
export async function retirerDeNolio(compteId: string, courseId: string, date: string): Promise<void> {
  try {
    if (date < aujourdhui()) return;
    const usr = await athleteNolioDuCompte(compteId);
    if (!usr) return;
    const service = clientService();
    const { data: trace } = await service.from('courses_nolio').select('nolio_id').eq('compte_id', compteId).eq('course_id', courseId).maybeSingle();
    if (!trace) return;
    const d = await destinataire(usr);
    await effacer(String(trace.nolio_id), d.moi ? '' : `?athlete=${d.usr}`);
    await service.from('courses_nolio').delete().eq('compte_id', compteId).eq('course_id', courseId);
  } catch (e) {
    dire('Course non retirée de Nolio', e);
  }
}
