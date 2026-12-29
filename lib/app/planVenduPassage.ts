/**
 * LE RATTRAPAGE DES PLANS ACHETÉS PAS ENCORE ÉCRITS (coach, 29/12/2026) : le plan s'écrit à l'achat (lib/app/rangement.ts) ;
 * si le moteur n'a pas répondu, les passages du soir et de la nuit le réécrivent. Un refus ou un échec prévient le coach.
 * Une préparation arrêtée : rien.
 */
import { jourParis } from '@/lib/apercu';
import { SCHEMA_VENDU, type DonneesVendu } from './planVenduDonnees';
import { majVendu } from './planVenduBase';
import { ecrireAuMoteur } from './planVenduMoteur';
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

export async function ecrireLesPlansVendus(aujourdhui = jourParis()): Promise<ComptePassage[]> {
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
    const reponses = v.reponses_validees ?? (p.intake as Record<string, unknown>);
    try {
      // La stratégie gardée dans sa fiche de course, lue à l'écriture (619, 707) ; elle n'entre pas dans ses réponses.
      const strategie = await strategieDuVendu(String(p.compte_id), donnees.course.date);
      const r = await ecrireAuMoteur(strategie ? { ...reponses, strategie } : reponses, v.date_achat);
      if ('refus' in r) {
        await prevenir(`vendu:${id}:refus`, id, `le moteur refuse ses réponses : « ${r.refus} ».`);
        comptes.push({ plan: id, quoi: 'réponses refusées par le moteur', erreur: r.refus });
        continue;
      }
      await majVendu(id, { plan: r.plan, ton_plan: r.plan.ton_plan ?? v.ton_plan, version_moteur: r.version, ecrire_le: v.date_achat,
        ...(strategie ? { nutrition: JSON.stringify(strategie) } : {}) }, { version_moteur: r.version });
      comptes.push({ plan: id, quoi: 'plan écrit' });
    } catch (e) {
      const raison = e instanceof Error ? e.message : String(e);
      await prevenir(`vendu:${id}:ecriture`, id, `son écriture a échoué (${raison}).`);
      comptes.push({ plan: id, quoi: 'plan pas encore écrit', erreur: raison });
    }
  }
  return comptes;
}
