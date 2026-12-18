/**
 * LE PASSAGE QUOTIDIEN DES PLANS ACHETÉS TÔT (443, 444, 445) : avec celui de la nuit (app/api/plans/actualiser, pas de
 * passage de plus). Une semaine avant la première semaine (J−7), les réponses gardées sont repassées au moteur : un refus
 * prévient le coach tant qu'il reste du temps. Le vendredi (J−3, `ecrire_le`), le plan s'écrit une fois, avec
 * `date_achat` = `ecrire_le`, et ne change plus. Un échec se retente le lendemain.
 */
import { jourParis } from '@/lib/apercu';
import { ajouterJoursIso, SCHEMA_VENDU, type DonneesVendu } from './planVenduDonnees';
import { ecrireAuMoteur, resumeDuPlanVendu } from './planVenduMoteur';
import { signalerIncidentAchat } from './rangement';
import { clientService } from './supabase';

export type ComptePassage = { plan: string; quoi: string; erreur?: string };

async function prevenir(cle: string, planId: string, quoi: string) {
  await signalerIncidentAchat(cle, 'Plan CTS : un plan acheté ne s’écrit pas',
    `Le plan acheté ${planId} : ${quoi} Le site réessaie chaque nuit ; rien n’a été dit à l’acheteur.`)
    .catch((e) => console.error(`Incident du plan ${planId} :`, e instanceof Error ? e.message : e));
}

export async function ecrireLesPlansVendus(aujourdhui = jourParis()): Promise<ComptePassage[]> {
  const service = clientService();
  const { data, error } = await service.from('plans').select('id, donnees, intake').eq('schema', SCHEMA_VENDU).gte('course_date', aujourdhui);
  if (error) throw new Error(`plans achetés : ${error.message}`);
  const comptes: ComptePassage[] = [];
  for (const p of data ?? []) {
    const id = String(p.id);
    const donnees = p.donnees as DonneesVendu;
    const v = donnees.vendu;
    if (v.plan) continue;
    const semaineAvant = aujourdhui >= ajouterJoursIso(donnees.course.date_debut_plan, -7);
    if (aujourdhui < v.ecrire_le && !semaineAvant) continue;
    const reponses = v.reponses_validees ?? (p.intake as Record<string, unknown>);
    const ecrire = aujourdhui >= v.ecrire_le;
    try {
      const r = ecrire ? await ecrireAuMoteur(reponses, v.ecrire_le) : await resumeDuPlanVendu(reponses, v.ecrire_le);
      if ('refus' in r) {
        await prevenir(`vendu:${id}:refus`, id, `le moteur refuse ses réponses : « ${r.refus} » (écriture le ${v.ecrire_le}).`);
        comptes.push({ plan: id, quoi: 'réponses refusées par le moteur', erreur: r.refus });
        continue;
      }
      const vendu = 'plan' in r
        ? { ...v, plan: r.plan, ton_plan: r.plan.ton_plan ?? v.ton_plan, version_moteur: r.version }
        : { ...v, ton_plan: r.tonPlan };
      const { error: e } = await service.from('plans')
        .update({ donnees: { ...donnees, vendu }, ...('plan' in r ? { version_moteur: r.version } : {}) }).eq('id', id);
      if (e) throw new Error(e.message);
      comptes.push({ plan: id, quoi: 'plan' in r ? 'plan écrit' : 'réponses revérifiées' });
    } catch (e) {
      const raison = e instanceof Error ? e.message : String(e);
      if (ecrire) await prevenir(`vendu:${id}:ecriture`, id, `l’écriture du ${v.ecrire_le} a échoué (${raison}).`);
      comptes.push({ plan: id, quoi: ecrire ? 'plan pas encore écrit' : 'réponses pas revérifiées', erreur: raison });
    }
  }
  return comptes;
}
