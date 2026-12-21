/**
 * LES E-MAILS AVANT LE DÉBUT D'UN PLAN ACHETÉ (442, 444), avec le passage quotidien du soir : J−7 « vérifie tes réponses »,
 * J−4 la relance s'il n'a rien validé, J−1 « ton plan commence demain ». Un par plan et par jour dit ; son jour est gardé
 * (`rappels`) seulement quand Brevo l'a pris. Jamais pour une préparation arrêtée. Côté serveur seulement.
 */
import { jourParis } from '@/lib/apercu';
import { site } from '@/lib/content';
import { envoyerRappelPlanVendu } from './emailPlanVendu';
import { majVendu } from './planVenduBase';
import { rappelDuJour, SCHEMA_VENDU, type DonneesVendu } from './planVenduDonnees';
import { sansPlansDeCoaching } from './planCoachingDonnees';
import { clientService } from './supabase';

export async function envoyerLesRappelsVendus(aujourdhui = jourParis()): Promise<{ plan: string; quoi: string; erreur?: string }[]> {
  const service = clientService();
  const { data, error } = await service.from('plans').select('id, compte_id, schema, donnees, nolio_statut, arretee_le')
    .eq('schema', SCHEMA_VENDU).gte('course_date', aujourdhui);
  if (error) throw new Error(`plans achetés : ${error.message}`);
  const comptes: { plan: string; quoi: string; erreur?: string }[] = [];
  for (const p of sansPlansDeCoaching(data)) {
    const donnees = p.donnees as DonneesVendu;
    const rappel = p.arretee_le ? null : rappelDuJour(donnees, aujourdhui);
    if (!rappel) continue;
    const id = String(p.id);
    try {
      const { data: u } = await service.auth.admin.getUserById(String(p.compte_id));
      const email = u?.user?.email;
      if (!email) continue;
      const nolio = donnees.vendu.envoi?.etat === 'fait' ? 'arrive' : p.nolio_statut === 'actif' ? 'en_route' : 'invitation';
      const lien = `${site.url}/app/plan${rappel === 'j1' ? '' : '/verifier'}`;
      if (!await envoyerRappelPlanVendu(email, rappel, donnees, lien, nolio)) continue;
      await majVendu(id, { rappels: { ...donnees.vendu.rappels, [rappel]: aujourdhui } });
      comptes.push({ plan: id, quoi: `e-mail ${rappel} parti` });
    } catch (e) {
      comptes.push({ plan: id, quoi: `e-mail ${rappel} pas parti`, erreur: e instanceof Error ? e.message : String(e) });
    }
  }
  return comptes;
}
