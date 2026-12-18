import { demarrerOuEnvoyer, prevenirCoach } from '@/lib/app/ecriture';
import { SCHEMA_VENDU } from '@/lib/app/planVenduDonnees';
import { after } from 'next/server';
import { signatureNolioValide } from '@/lib/app/nolioWebhook';
import { retirerCoachePartiDeNolio } from '@/lib/app/retrait';
import { clientService } from '@/lib/app/supabase';

// Le webhook de Nolio (CTS_NOLIO_CADRAGE.md, P1 à P4) : un acheteur qui rejoint l'équipe déclenche l'envoi de son plan ;
// un refus prévient le coach ; un athlète qui quitte l'équipe ou coupe l'accès (access.ended, obligatoire) n'est plus
// lu, et ce que le site tenait de Nolio sur lui est effacé (conditions de l'API, article 7.2 : sous 30 jours) ; un coaché
// retiré de l'équipe est retiré de l'app (lib/app/retrait.ts).
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
// L'envoi d'un plan acheté entier part après la réponse, dans le même délai.
export const maxDuration = 300;

type Evenement = { id?: string; type?: string; data?: { object?: Record<string, unknown>; context?: Record<string, unknown> } };

export async function POST(request: Request) {
  const corps = await request.text();
  if (!signatureNolioValide(corps, request.headers.get('webhook-signature'), process.env.NOLIO_WEBHOOK_SECRET?.trim() ?? '')) {
    return new Response('Signature refusée', { status: 400 });
  }
  const e = JSON.parse(corps) as Evenement;
  const objet = e.data?.object ?? {};
  const usr = String(objet.user ?? objet.id ?? '');
  if (!/^usr_[A-Za-z0-9]+$/.test(usr)) return Response.json({ recu: true });
  const service = clientService();
  try {
    if (e.type === 'team.member.join' && e.data?.context?.role === 'athlete') {
      // Une invitation refusée puis renvoyée par le coach depuis Nolio, et acceptée (B-PL-31, audit du 03/11/2026) :
      // son plan démarre comme les autres ; avant, il restait « refusé » pour toujours.
      const { data: plans } = await service.from('plans').select('id, schema').eq('nolio_athlete_id', usr).in('nolio_statut', ['invite', 'refuse']);
      for (const p of plans ?? []) {
        // L'adresse Nolio donnée en plus, gardée jusqu'à l'adhésion pour l'alerte au coach (E1), s'efface ici.
        await service.from('plans').update({ nolio_statut: 'actif', nolio_email: null }).eq('id', p.id);
        // Un départ en échec prévient le coach et se reprend chaque jour (passageQuotidien) : Nolio ne le relance pas, ce
        // qui redoublerait l'e-mail.
        const partir = () => demarrerOuEnvoyer(p.id as string).catch((err) =>
          console.error(`Départ du plan ${p.id} :`, err instanceof Error ? err.message : err));
        if (p.schema === SCHEMA_VENDU) after(partir);
        else await partir();
      }
    } else if (e.type === 'team.invitation.refused') {
      const { data: plans } = await service.from('plans').select('id, course_nom').eq('nolio_athlete_id', usr).eq('nolio_statut', 'invite');
      for (const p of plans ?? []) {
        await service.from('plans').update({ nolio_statut: 'refuse' }).eq('id', p.id);
        await prevenirCoach('Plan CTS : invitation Nolio refusée',
          `L’acheteur du plan « ${p.course_nom} » a refusé l’invitation dans ton équipe Nolio : ses séances ne peuvent `
          + 'pas lui arriver. S’il te répond, réinvite son adresse dans ton équipe depuis Nolio : dès qu’il accepte, sa '
          + 'préparation démarre seule.');
      }
    } else if (e.type === 'team.member.leave' || e.type === 'access.ended') {
      // Plus aucun chemin vers lui : on ne le lit plus, et l'état tiré de Nolio s'efface.
      await service.from('plans').update({ nolio_statut: 'sorti', etat_ecriture: null }).eq('nolio_athlete_id', usr);
      // Un coaché retiré de l'équipe (la corbeille, décision coach du 22/10/2026) : retiré de l'app tout seul. Pas pour
      // un rôle de coach ou d'assistant qui part.
      const roles = e.data?.context?.roles_removed;
      if (e.type === 'access.ended' || !Array.isArray(roles) || roles.includes('athlete')) await retirerCoachePartiDeNolio(usr);
      if (e.type === 'access.ended') {
        const { data: plans } = await service.from('plans').select('id').eq('nolio_athlete_id', usr);
        for (const p of plans ?? []) await service.from('semaines_ecrites').update({ journal: [], notes: [] }).eq('plan_id', p.id);
        await service.from('nolio_accords').delete().eq('nolio_athlete_id', usr);
        await service.from('badges').delete().eq('nolio_athlete_id', usr);
      }
    }
    return Response.json({ recu: true });
  } catch (err) {
    // 500 : Nolio réessaie, le traitement reprend (le départ d'un objectif est idempotent).
    console.error(`Webhook Nolio ${e.type} :`, err instanceof Error ? err.message : err);
    return new Response('Traitement en échec', { status: 500 });
  }
}
