/**
 * La confirmation de commande d'un plan acheté (J1, art. L221-13) : la commande, le droit de rétractation et les CGV
 * entières, comme emailBienvenue.ts ; les phrases sont celles d'un plan figé, écrit à l'achat ou à J−3.
 * Et les trois e-mails d'avant le début (442, 444) : J−7, J−4, J−1.
 * BROUILLON, à valider par le coach.
 */
import { jourParis } from '@/lib/apercu';
import { site } from '@/lib/content';
import { cgvEnHtml, cgvEnTexte } from '@/lib/cgv';
import { FORMULAIRE_RETRACTATION, vendeur, VERSION_CGV } from '@/lib/vendeur';
import { EXPEDITEUR, PIED_LEGAL, piedHtml, REPONSE, type Commande } from './emailBienvenue';
import { invitationAVenir } from './invitation';
import { ajouterJoursIso, type DonneesVendu, type Rappel } from './planVenduDonnees';

const echapper = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const jour = (iso: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', ...options }).format(new Date(`${iso}T12:00:00Z`)).replace(/(^| )1 /, '$11er ');
const enLettres = (iso: string) => jour(iso, { weekday: 'long', day: 'numeric', month: 'long' });
const avecAnnee = (iso: string) => jour(iso, { day: 'numeric', month: 'long', year: 'numeric' });
const euros = (centimes: number) => (centimes / 100).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' }).replace(/\u202f|\u00a0/g, ' ');

// invitation : l'adresse que Nolio va inviter (le lundi de la semaine qui précède le départ, ou tout de suite) ; null pour
// qui est déjà dans l'équipe.
export function contenuConfirmationPlanVendu(donnees: DonneesVendu, lienApp: string, commande: Commande, invitation: string | null = null,
  aujourdhui = jourParis()) {
  const { course, vendu } = donnees;
  const prenom = donnees.athlete.nom.trim().split(/\s+/)[0] ?? '';
  const bonjour = prenom ? `Bonjour ${prenom},` : 'Bonjour,';
  const inviteLe = invitation ? invitationAVenir(course.date_debut_plan, aujourdhui) : null;
  const lignes = [
    `Ta formule : Préparation CTS — ${vendu.duree_mois} mois, pour ${course.nom}, le ${avecAnnee(course.date)}.`,
    `Ta préparation : du ${enLettres(course.date_debut_plan)} jusqu’à ta course.`,
    `Payée le ${new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(commande.payeLe))} : `
      + `${euros(commande.montantCentimes)}, TVA non applicable (article 293 B du code général des impôts), en une fois, sans abonnement.`,
    `Vendue par ${vendeur.nom}, ${vendeur.forme}, sous le nom commercial ${vendeur.nomCommercial}, ${vendeur.adresse}, `
      + `SIRET ${vendeur.siret}, ${vendeur.email}.`,
    `Les conditions générales de vente acceptées avant ton paiement (version du ${VERSION_CGV}) : ${site.url}/cgv`,
  ];
  const paragraphes = [
    vendu.ecrire_le > vendu.date_achat
      ? `Ton plan pour ${course.nom} s’écrira le ${enLettres(vendu.ecrire_le)}, trois jours avant ta première semaine, d’après tes réponses. `
        + `Le ${enLettres(ajouterJoursIso(course.date_debut_plan, -7))}, on te demandera de les vérifier. `
        + 'D’ici là, ta page « Ton plan » est dans ton app, onglet « Plan », et tu continues ce que tu cours en ce moment.'
      : `Ton plan pour ${course.nom} est écrit. Sa vue d’ensemble est dans ton app, onglet « Plan ».`,
    invitation
      ? 'Tes séances arriveront dans ton calendrier Nolio, l’application d’entraînement que nous utilisons avec tous nos athlètes. '
        + `Nolio t’écrira ${inviteLe ? `le ${enLettres(inviteLe)}, une semaine avant ta première semaine, ` : ''}à ${invitation} `
        + '(pense à regarder dans tes indésirables) : si tu as déjà un compte Nolio, une invitation à rejoindre l’équipe CTS, à accepter ; '
        + 'sinon, les identifiants du compte qu’il vient de te créer, déjà dans l’équipe.'
      : 'Tes séances arriveront dans ton calendrier Nolio.',
    `Sur un autre appareil, l’app te demande l’adresse e-mail qui reçoit ce message, puis t’y envoie un code à 6 chiffres pour te connecter.`,
    'Une question sur le service ? Réponds simplement à cet e-mail.',
    'Comme tu l’as demandé avant ton paiement, ton accès a commencé tout de suite ; ta première semaine commence le '
      + `${enLettres(course.date_debut_plan)}. Tu peux te rétracter pendant 14 jours à compter de ton paiement, sans avoir à te justifier, `
      + 'en répondant simplement à cet e-mail ou avec le formulaire ci-dessous : nous te remboursons le prix, moins la part des jours de '
      + 'préparation déjà écoulés (article L221-25 du code de la consommation).',
  ];
  const formulaire = [FORMULAIRE_RETRACTATION.titre, FORMULAIRE_RETRACTATION.consigne, FORMULAIRE_RETRACTATION.destinataire, ...FORMULAIRE_RETRACTATION.lignes];
  const signature = 'Juliette et Romain — CTS Coaching';
  const bouton = 'Ouvrir ma préparation';
  const texte = [bonjour, `Ta commande\n${lignes.map((l) => `- ${l}`).join('\n')}`, paragraphes[0], `${bouton} : ${lienApp}`,
    ...paragraphes.slice(1), formulaire.join('\n'), signature, PIED_LEGAL, `${'─'.repeat(24)}\n\n${cgvEnTexte()}`].join('\n\n');
  const p = (contenu: string) => `<p style="margin:0 0 16px;line-height:1.55">${contenu}</p>`;
  const html = `<!doctype html><html lang="fr"><body style="margin:0;padding:24px 12px;background:#F3F7F0">
<div style="max-width:560px;margin:0 auto;background:#ffffff;padding:32px 28px;font-family:Helvetica,Arial,sans-serif;font-size:16px;color:#2F2D4E">
${p(echapper(bonjour))}
<div style="margin:0 0 20px;padding:16px 18px;border:1px solid #D6DBD2;background:#F7F9F5">
<p style="margin:0 0 8px;font-weight:bold">Ta commande</p>
${lignes.map((l) => `<p style="margin:0 0 6px;font-size:14px;line-height:1.5">${echapper(l)}</p>`).join('\n')}
</div>
${p(echapper(paragraphes[0]))}
<p style="margin:24px 0"><a href="${echapper(lienApp)}" style="display:inline-block;background:#0C6E5F;color:#ffffff;text-decoration:none;font-weight:bold;padding:14px 24px">${bouton}</a></p>
${paragraphes.slice(1).map((x) => p(echapper(x))).join('\n')}
<div style="margin:8px 0 20px;padding:14px 16px;border:1px solid #D6DBD2;font-size:14px;line-height:1.5">
${formulaire.map((l, i) => `<p style="margin:0 0 6px${i === 0 ? ';font-weight:bold' : ''}">${echapper(l)}</p>`).join('\n')}
</div>
<p style="margin:24px 0 0;line-height:1.55;font-weight:bold">${signature}</p>
${piedHtml()}
${cgvEnHtml()}
</div></body></html>`;
  return { sujet: `Ta commande est confirmée : ta Préparation CTS pour ${course.nom}`, texte, html };
}

// Comme envoyerBienvenue : false sans clé Brevo (rien n'est parti), true quand Brevo l'a pris, une erreur sinon.
async function poster(email: string, nom: string, { sujet, texte, html }: { sujet: string; texte: string; html: string }, quoi: string): Promise<boolean> {
  const cle = process.env.BREVO_API_KEY?.trim();
  if (!cle) {
    console.warn(`${quoi} non envoyé (plan acheté) : BREVO_API_KEY absente.`);
    return false;
  }
  const reponse = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': cle, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      sender: EXPEDITEUR, replyTo: REPONSE, to: [{ email, name: nom.trim() || email }],
      subject: sujet, textContent: texte, htmlContent: html,
    }),
    cache: 'no-store',
  });
  if (!reponse.ok) throw new Error(`Brevo ${reponse.status} : ${await reponse.text()}`);
  return true;
}

export async function envoyerConfirmationPlanVendu(email: string, donnees: DonneesVendu, lienApp: string, commande: Commande,
  invitation: string | null = null): Promise<boolean> {
  return poster(email, donnees.athlete.nom, contenuConfirmationPlanVendu(donnees, lienApp, commande, invitation), 'Confirmation de commande');
}

// nolio : où en sont ses séances, pour le dimanche : « arrive » (tout est posé), « en_route », « invitation » (pas acceptée).
export type EtatNolioVendu = 'arrive' | 'en_route' | 'invitation';
export function contenuRappelPlanVendu(rappel: Rappel, donnees: DonneesVendu, lien: string, nolio: EtatNolioVendu = 'en_route') {
  const { course, vendu } = donnees;
  const prenom = donnees.athlete.nom.trim().split(/\s+/)[0] ?? '';
  const ecriture = enLettres(vendu.ecrire_le);
  const debut = enLettres(course.date_debut_plan);
  const { sujet, paragraphes, bouton } = {
    j7: {
      sujet: 'Vérifie tes réponses avant que ton plan s’écrive',
      paragraphes: [
        `Ton plan pour ${course.nom} commence le ${debut}. Il s’écrit le ${ecriture} au soir, d’après tes réponses.`,
        'Tu les as données à l’achat : vérifie qu’elles disent encore ce que tu cours. Si rien n’a changé, un clic suffit. '
          + 'Ta course, ton chrono visé et ta formule ne changent pas.',
        'Sans réponse de ta part, ton plan s’écrit avec les réponses de ton achat.',
      ],
      bouton: 'Vérifier mes réponses',
    },
    j4: {
      sujet: `Tes réponses : à vérifier avant le ${ecriture}`,
      paragraphes: [
        `Tu n’as pas encore validé tes réponses pour ${course.nom}. Ton plan s’écrit le ${ecriture} au soir.`,
        'Si rien n’a changé, un clic suffit. Sans réponse de ta part, il s’écrit avec les réponses de ton achat.',
      ],
      bouton: 'Vérifier mes réponses',
    },
    j1: {
      sujet: 'Ton plan commence demain',
      paragraphes: [
        `Ton plan pour ${course.nom} commence demain, ${debut}.`,
        nolio === 'arrive' ? 'Tes séances sont dans ton calendrier Nolio.'
          : nolio === 'invitation' ? 'Tes séances arrivent dans Nolio dès que tu as accepté l’invitation à rejoindre l’équipe CTS.'
          : 'Tes séances arrivent dans ton calendrier Nolio.',
      ],
      bouton: 'Ouvrir ma préparation',
    },
  }[rappel];
  const bonjour = prenom ? `Bonjour ${prenom},` : 'Bonjour,';
  const signature = 'Juliette et Romain — CTS Coaching';
  const texte = [bonjour, ...paragraphes, `${bouton} : ${lien}`, signature, PIED_LEGAL].join('\n\n');
  const p = (contenu: string) => `<p style="margin:0 0 16px;line-height:1.55">${contenu}</p>`;
  const html = `<!doctype html><html lang="fr"><body style="margin:0;padding:24px 12px;background:#F3F7F0">
<div style="max-width:560px;margin:0 auto;background:#ffffff;padding:32px 28px;font-family:Helvetica,Arial,sans-serif;font-size:16px;color:#2F2D4E">
${[bonjour, ...paragraphes].map((x) => p(echapper(x))).join('\n')}
<p style="margin:24px 0"><a href="${echapper(lien)}" style="display:inline-block;background:#0C6E5F;color:#ffffff;text-decoration:none;font-weight:bold;padding:14px 24px">${bouton}</a></p>
<p style="margin:24px 0 0;line-height:1.55;font-weight:bold">${signature}</p>
${piedHtml()}
</div></body></html>`;
  return { sujet, texte, html };
}

export async function envoyerRappelPlanVendu(email: string, rappel: Rappel, donnees: DonneesVendu, lien: string,
  nolio: EtatNolioVendu): Promise<boolean> {
  return poster(email, donnees.athlete.nom, contenuRappelPlanVendu(rappel, donnees, lien, nolio), `E-mail ${rappel}`);
}
