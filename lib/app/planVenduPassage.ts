/**
 * LE PASSAGE QUOTIDIEN DES PLANS ACHETÉS TÔT (443, 444, 445) : avec celui de la nuit (app/api/plans/actualiser, pas de
 * passage de plus). Une semaine avant la première semaine (J−7), les réponses gardées sont repassées au moteur : un refus
 * prévient le coach tant qu'il reste du temps. Le vendredi (J−3, `ecrire_le`) au soir, le plan s'écrit une fois, avec
 * `date_achat` = `ecrire_le`, et ne change plus (444 : app/api/relance/envoyer). Un échec se retente la nuit suivante
 * (soir : false, le passage de la nuit, qui n'écrit pas avant le soir du vendredi). Une préparation arrêtée : rien.
 */
import { jourParis } from '@/lib/apercu';
import { ajouterJoursIso, SCHEMA_VENDU, type DonneesVendu } from './planVenduDonnees';
import { majVendu } from './planVenduBase';
import { ecrireAuMoteur, resumeDuPlanVendu } from './planVenduMoteur';
import { strategieDuVendu } from './planVenduStrategie';
import { signalerIncidentAchat } from './rangement';
import { sansPlansDeCoaching } from './planCoachingDonnees';
import { clientService } from './supabase';

export type ComptePassage = { plan: string; quoi: string; erreur?: string };

async function prevenir(cle: string, planId: string, quoi: string) {
  await signalerIncidentAchat(cle, 'Plan CTS : un plan acheté ne s’écrit pas',
    `Le plan acheté ${planId} : ${quoi} Le site réessaie chaque nuit ; rien n’a été dit à l’acheteur.`)
    .catch((e) => console.error(`Incident du plan ${planId} :`, e instanceof Error ? e.message : e));
}

export async function ecrireLesPlansVendus(aujourdhui = jourParis(), { soir = true } = {}): Promise<ComptePassage[]> {
  const service = clientService();
  const { data, error } = await service.from('plans').select('id, compte_id, schema, donnees, intake').eq('schema', SCHEMA_VENDU).gte('course_date', aujourdhui);
  if (error) throw new Error(`plans achetés : ${error.message}`);
  const comptes: ComptePassage[] = [];
  // Un plan de coaching n'est jamais réécrit (740) : écarté ici même si sa ligne portait par erreur le schéma des plans achetés.
  for (const p of sansPlansDeCoaching(data)) {
    const id = String(p.id);
    const donnees = p.donnees as DonneesVendu;
    const v = donnees.vendu;
    if (v.plan || v.arretee_le) continue;
    const semaineAvant = aujourdhui >= ajouterJoursIso(donnees.course.date_debut_plan, -7);
    if (aujourdhui < v.ecrire_le && !semaineAvant) continue;
    const reponses = v.reponses_validees ?? (p.intake as Record<string, unknown>);
    const ecrire = aujourdhui > v.ecrire_le || (soir && aujourdhui === v.ecrire_le);
    try {
      // La stratégie gardée dans sa fiche de course, lue à l'écriture (619, 707) ; elle n'entre pas dans ses réponses.
      const strategie = ecrire ? await strategieDuVendu(String(p.compte_id), donnees.course.date) : null;
      const r = ecrire ? await ecrireAuMoteur(strategie ? { ...reponses, strategie } : reponses, v.ecrire_le) : await resumeDuPlanVendu(reponses, v.ecrire_le);
      if ('refus' in r) {
        await prevenir(`vendu:${id}:refus`, id, `le moteur refuse ses réponses : « ${r.refus} » (écriture le ${v.ecrire_le}).`);
        comptes.push({ plan: id, quoi: 'réponses refusées par le moteur', erreur: r.refus });
        continue;
      }
      await majVendu(id, 'plan' in r
        ? { plan: r.plan, ton_plan: r.plan.ton_plan ?? v.ton_plan, version_moteur: r.version, ...(strategie ? { nutrition: JSON.stringify(strategie) } : {}) }
        : { ton_plan: r.tonPlan }, 'plan' in r ? { version_moteur: r.version } : {});
      comptes.push({ plan: id, quoi: 'plan' in r ? 'plan écrit' : 'réponses revérifiées' });
    } catch (e) {
      const raison = e instanceof Error ? e.message : String(e);
      if (ecrire) await prevenir(`vendu:${id}:ecriture`, id, `l’écriture du ${v.ecrire_le} a échoué (${raison}).`);
      comptes.push({ plan: id, quoi: ecrire ? 'plan pas encore écrit' : 'réponses pas revérifiées', erreur: raison });
    }
  }
  return comptes;
}
