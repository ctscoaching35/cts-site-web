/**
 * LA NUTRITION D'UN PLAN ACHETÉ SUIT SA STRATÉGIE (707) : quand l'acheteur garde une stratégie dans la fiche de sa course,
 * le moteur récrit le texte des sorties longues à venir (POST /v1/plan-vendu/nutrition) ; le site garde le plan à jour et
 * réécrit, dans son Nolio, la description seule de celles qu'il a posées. Comme les cibles (689) : jamais de suppression,
 * une séance qu'il a retouchée ou supprimée reste comme il l'a laissée. Ce qui manque se rattrape au passage de la nuit.
 */
import { jourParis } from '@/lib/apercu';
import { compteDuCoach } from './ecriture';
import { appelNolio, moiNolio, refusNolio } from './nolio';
import { majVendu } from './planVenduBase';
import { ajouterJoursIso, SCHEMA_VENDU } from './planVenduDonnees';
import {
  avecLignesSansTest, BUDGET_ENVOI_MS, CHEMINS, empreinteDeCibles, empreinteDeTexte, garderLesPoses, lireLesPoses, lirePlanVendu, metriquesDisponibles, prendreLeVerrou,
  profilDeLApp, rendreLeVerrou, requete, type BilanEnvoi, type PlanVendu,
} from './planVenduEnvoi';
import { nutritionAuMoteur } from './planVenduMoteur';
import { strategieDuVendu } from './planVenduStrategie';
import { clientService } from './supabase';
import { envoyerAvecRepli } from './trameNolio';

type Seance = { id: string; texte?: string; glucides_g_h?: unknown };
type PlanEcrit = PlanVendu & { semaines: { seances?: Seance[] }[] };

/** Le plan acheté `planId` : son texte si sa stratégie a changé, puis Nolio. null : rien à faire. */
export async function mettreAJourLaNutrition(planId: string, { budgetMs = BUDGET_ENVOI_MS, aujourdhui = jourParis() } = {}): Promise<BilanEnvoi | null> {
  const debut = Date.now();
  const avant = await lirePlanVendu(planId);
  if (!avant || !avant.donnees.vendu.plan || avant.donnees.vendu.arretee_le || avant.course_date < aujourdhui) return null;
  const strategie = await strategieDuVendu(avant.compte_id, avant.course_date);
  const signature = strategie && JSON.stringify(strategie);
  const aRecrire = signature !== null && signature !== avant.donnees.vendu.nutrition;
  const posee = avant.nolio_statut === 'actif' && Boolean(avant.nolio_athlete_id);
  if (!aRecrire && (!posee || !(await enRetard(planId, avant.compte_id, avant.donnees.vendu.plan as unknown as PlanEcrit, aujourdhui)).length)) return null;
  const coachId = await compteDuCoach();
  if (!coachId) throw new Error('compte du coach introuvable');
  if (!await prendreLeVerrou(planId, coachId)) return { plan: planId, quoi: 'envoi déjà en cours' };
  let recrites = 0;
  try {
    const p = (await lirePlanVendu(planId))!;
    const plan = p.donnees.vendu.plan as unknown as PlanEcrit;
    if (aRecrire) {
      const nouvelles = new Map((await nutritionAuMoteur(plan, strategie!, ajouterJoursIso(aujourdhui, 1))).map((x) => [x.id, x]));
      for (const s of plan.semaines) {
        for (const x of s.seances ?? []) {
          const n = nouvelles.get(x.id);
          if (n) Object.assign(x, { texte: n.texte, glucides_g_h: n.glucides_g_h });
        }
        for (const x of s.nolio?.seances ?? []) {
          const n = nouvelles.get(x.id);
          if (n) Object.assign(x, { nolio: n.nolio, ...(n.sans_test ? { sans_test: n.sans_test } : {}) });
        }
      }
      await majVendu(planId, { plan: plan as unknown as Record<string, unknown>, nutrition: signature! });
    }
    if (!posee) return { plan: planId, quoi: 'nutrition à jour', poses: 0 };
    const d = { usr: p.nolio_athlete_id!, moi: (await moiNolio()).id === p.nolio_athlete_id };
    const soucis: string[] = [];
    for (const { cle, ligne, x, corps } of await enRetard(planId, p.compte_id, plan, aujourdhui)) {
      if (Date.now() - debut > budgetMs) break;
      const chemin = `${CHEMINS.seance}${x.nolio_id}/${requete(d)}`;
      const vue = await appelNolio('GET', chemin);
      if (vue.statut === 429) break;
      // Absente : supprimée par lui, on ne la repose jamais. Passée : elle ne se récrit plus.
      if (vue.statut !== 200 || !vue.corps || String(vue.corps.date_start ?? '').slice(0, 10) <= aujourdhui) continue;
      const revision = (vue.corps.revision as string) ?? null;
      // Retouchée (ses étapes, ou son texte) : elle reste comme il l'a laissée, et on ne la relit plus pour ce texte-là.
      if (empreinteDeTexte(vue.corps) !== x.texte || (revision !== x.revision && empreinteDeCibles(vue.corps) !== x.contenu)) {
        x.laissee = empreinteDeTexte(corps);
        await garderLesPoses(planId, coachId, cle, ligne);
        continue;
      }
      const r = await envoyerAvecRepli({ description_html: corps.description_html }, (c) => appelNolio('PATCH', chemin, c, revision ? { 'If-Match': revision } : {}));
      if (r.statut === 429) break;
      if (r.statut === 409) continue;
      if (r.statut !== 200) { soucis.push(refusNolio(r, `la nutrition de la séance du ${String(corps.date_start)}`)); break; }
      x.revision = (r.corps?.revision as string) ?? revision;
      x.texte = empreinteDeTexte(r.corps?.description_html || r.corps?.description ? r.corps : corps);
      await garderLesPoses(planId, coachId, cle, ligne);
      recrites += 1;
    }
    if (soucis.length) console.error(`Nutrition du plan ${planId} :`, soucis.join(' ; '));
    return { plan: planId, quoi: 'nutrition à jour', poses: recrites, ...(soucis.length ? { erreur: soucis.join(' ; ') } : {}) };
  } finally {
    await rendreLeVerrou(planId);
  }
}

// Les séances à venir posées dans Nolio dont le texte n'est plus celui du plan.
async function enRetard(planId: string, compteId: string, plan: PlanEcrit, aujourdhui: string) {
  // 714 : le texte voulu porte la ligne « Sans test » selon les valeurs de l'app, comme à l'envoi.
  const dispo = metriquesDisponibles(await profilDeLApp(compteId));
  const corps = new Map(plan.semaines.flatMap((s) => s.nolio?.seances ?? [])
    .map((x) => [x.id, avecLignesSansTest(x.nolio, x.sans_test, dispo)]));
  return [...await lireLesPoses(planId)].flatMap(([cle, ligne]) => ligne.flatMap((x) => {
    const c = corps.get(x.jour_id);
    if (!x.nolio_id || x.genre || !x.texte || !c?.description_html || String(c.date_start) <= aujourdhui) return [];
    const voulu = empreinteDeTexte(c);
    return voulu === x.texte || voulu === x.laissee ? [] : [{ cle, ligne, x, corps: c }];
  }));
}

/** Après « Garder ma stratégie » : les plans achetés du compte. Rien à faire sans plan acheté. */
export async function apresUneStrategie(compteId: string): Promise<void> {
  const { data } = await clientService().from('plans').select('id').eq('compte_id', compteId).eq('schema', SCHEMA_VENDU);
  if (!data?.length) return;
  const { after } = await import('next/server');
  after(async () => {
    for (const p of data) {
      await mettreAJourLaNutrition(String(p.id)).catch((e) => console.error(`Nutrition du plan ${p.id} :`, e instanceof Error ? e.message : e));
    }
  });
}
