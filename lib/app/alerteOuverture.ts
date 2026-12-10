/**
 * L'envoi des alertes d'ouverture des inscriptions (demande du coach du 10/12/2026). Le passage tourne toutes les 15
 * minutes (vercel.json, app/api/alertes/ouvertures) : il lit les courses « inscriptions à venir » dont l'ouverture tombe
 * dans les 25 prochaines heures, envoie la veille puis l'heure d'avant, et note l'envoi. Sans BREVO_API_KEY, ou sans la
 * migration 20261210100000, rien ne part. Une adresse n'est jamais journalisée. Côté serveur seulement.
 */
import { createHmac, timingSafeEqual } from 'node:crypto';
import { site } from '@/lib/content';
import { EXPEDITEUR, REPONSE } from './emailBienvenue';
import { alerteDue, contenuAlerte, maintenantParis, type Alerte } from './alerteOuverturePur';
import { clientService } from './supabase';

// Le lien pour couper le rappel d'une course : la signature (CRON_SECRET) prouve que le lien vient d'un de nos e-mails.
export function signatureArret(id: string): string {
  const secret = process.env.CRON_SECRET?.trim() ?? '';
  return createHmac('sha256', secret).update(`arret-alerte:${id}`).digest('hex').slice(0, 32);
}
export function signatureValide(id: string, k: string): boolean {
  if (!process.env.CRON_SECRET?.trim()) return false;
  const a = Buffer.from(signatureArret(id));
  const b = Buffer.from(String(k));
  return a.length === b.length && timingSafeEqual(a, b);
}
const lienArret = (id: string) => `${site.url}/api/alertes/arret?c=${id}&k=${signatureArret(id)}`;

type Ligne = { id: string; compte_id: string; nom: string; ouverture_le: string; lien: string | null; alerte_veille_le: string | null; alerte_h1_le: string | null };

export async function envoyerAlertesOuverture(maintenant = Date.now()): Promise<{ veille: number; h1: number }> {
  const fait = { veille: 0, h1: 0 };
  const cle = process.env.BREVO_API_KEY?.trim();
  if (!cle || !process.env.CRON_SECRET?.trim()) return fait;
  const service = clientService();
  const debut = maintenantParis(maintenant);
  const fin = maintenantParis(maintenant + 25 * 3600_000);
  const { data, error } = await service.from('courses_saison')
    .select('id, compte_id, nom, ouverture_le, lien, alerte_veille_le, alerte_h1_le')
    .eq('inscription', 'avenir').eq('alerte_arretee', false).gt('ouverture_le', debut).lte('ouverture_le', fin).limit(500);
  if (error) {
    console.error('Alertes d’ouverture illisibles (migration alertes ?) :', error.message);
    return fait;
  }
  for (const l of (data ?? []) as Ligne[]) {
    const ouverture = String(l.ouverture_le).slice(0, 16).replace(' ', 'T');
    const alerte: Alerte | null = alerteDue({ ouverture, veilleEnvoyee: Boolean(l.alerte_veille_le), h1Envoyee: Boolean(l.alerte_h1_le) }, maintenant);
    if (!alerte) continue;
    try {
      const { data: u } = await service.auth.admin.getUserById(l.compte_id);
      const email = u?.user?.email;
      if (!email) continue;
      const { sujet, texte, html } = contenuAlerte(alerte, { nom: l.nom, ouverture, lien: l.lien, arret: lienArret(l.id), appli: `${site.url}/app/courses` }, maintenant);
      const r = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: { 'api-key': cle, 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ sender: EXPEDITEUR, replyTo: REPONSE, to: [{ email }], subject: sujet, textContent: texte, htmlContent: html }),
        cache: 'no-store',
      });
      if (!r.ok) throw new Error(`Brevo ${r.status}`);
      const maintenantIso = new Date(maintenant).toISOString();
      // Une alerte d'une heure rend la veille inutile : elle est notée aussi, pour qu'elle ne parte pas après.
      await service.from('courses_saison').update(alerte === 'veille' ? { alerte_veille_le: maintenantIso } : { alerte_h1_le: maintenantIso, alerte_veille_le: l.alerte_veille_le ?? maintenantIso }).eq('id', l.id);
      fait[alerte] += 1;
    } catch (e) {
      console.error('Alerte d’ouverture non envoyée :', e instanceof Error ? e.message : e);
    }
  }
  return fait;
}

export async function couperLAlerte(id: string): Promise<boolean> {
  const { error } = await clientService().from('courses_saison').update({ alerte_arretee: true }).eq('id', id);
  return !error;
}
