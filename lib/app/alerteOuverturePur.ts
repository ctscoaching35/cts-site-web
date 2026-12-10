/**
 * LES ALERTES D'OUVERTURE DES INSCRIPTIONS (demande du coach du 10/12/2026) : la veille et environ deux heures avant, un
 * e-mail à l'adresse du compte, pour qui a saisi une date d'ouverture sur une course du calendrier. Ce fichier est pur
 * (dates, choix de l'alerte, texte) ; l'envoi est dans alerteOuverture.ts. Le ton est celui du guide start-up du 06/12 :
 * décontracté, une pointe d'humour, jamais sur la santé, rien de genré.
 */

// La date d'ouverture se saisit à l'heure de Paris (« AAAA-MM-JJTHH:MM », sans fuseau, comme la colonne de la base).
const PARIS = 'Europe/Paris';
const MIN = 60_000;
const HEURE_MS = 60 * MIN;

const parties = (ms: number) => {
  const f = new Intl.DateTimeFormat('en-GB', { timeZone: PARIS, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
  const p = Object.fromEntries(f.formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  return { jour: `${p.year}-${p.month}-${p.day}`, heure: Number(p.hour), minute: Number(p.minute), naif: `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}` };
};

// « 2026-12-12T12:00 » (heure de Paris) → l'instant, en millisecondes. NaN si illisible.
export function parisEnMs(naif: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(naif);
  if (!m) return NaN;
  const supposeUtc = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  // Deux passes : le décalage de Paris se lit à l'instant visé (heure d'été, heure d'hiver).
  let ms = supposeUtc;
  for (let i = 0; i < 2; i += 1) {
    const p = parties(ms);
    const lu = Date.UTC(+p.naif.slice(0, 4), +p.naif.slice(5, 7) - 1, +p.naif.slice(8, 10), p.heure, p.minute);
    ms += supposeUtc - lu;
  }
  return ms;
}
export const maintenantParis = (ms: number) => parties(ms).naif;

export type Alerte = 'veille' | 'h1';
export type EtatAlerte = { ouverture: string; veilleEnvoyee: boolean; h1Envoyee: boolean };

// Quelle alerte envoyer maintenant, s'il y en a une. Le passage tourne chaque heure.
//  - « h1 » : à moins de deux heures (le passage est horaire : le mail part entre 1 h et 2 h avant), tant que l'ouverture n'est pas passée ;
//  - « veille » : à moins de 24 h et à plus de 65 minutes, de 7 h à 22 h (pas de mail de nuit : il attend le matin).
export function alerteDue(e: EtatAlerte, maintenant: number): Alerte | null {
  const ms = parisEnMs(e.ouverture);
  if (!Number.isFinite(ms)) return null;
  const reste = ms - maintenant;
  if (reste <= 0) return null;
  if (reste <= 2 * HEURE_MS + 5 * MIN) return e.h1Envoyee ? null : 'h1';
  if (reste <= 24 * HEURE_MS && !e.veilleEnvoyee) {
    const h = parties(maintenant).heure;
    if (h >= 7 && h < 22) return 'veille';
  }
  return null;
}

// ─── Le texte ─────────────────────────────────────────────────────────────
const NB = ' ';
const echapper = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const heureEnLettres = (naif: string) => {
  const h = Number(naif.slice(11, 13)); const m = naif.slice(14, 16);
  return `${h}${NB}h${m !== '00' ? `${NB}${m}` : ''}`;
};
const jourEnLettres = (iso: string) => new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' })
  .format(new Date(`${iso}T12:00:00Z`)).replace(/ 1 /, ' 1er ');
// « demain », « aujourd’hui », ou le jour en toutes lettres.
export function quand(ouverture: string, maintenant: number): string {
  const jour = ouverture.slice(0, 10);
  const auj = parties(maintenant).jour;
  const demain = new Date(Date.parse(`${auj}T12:00:00Z`) + 864e5).toISOString().slice(0, 10);
  return jour === auj ? 'aujourd’hui' : jour === demain ? 'demain' : jourEnLettres(jour);
}

export type Entree = { nom: string; ouverture: string; lien: string | null; arret: string; appli: string };
export function contenuAlerte(alerte: Alerte, e: Entree, maintenant: number): { sujet: string; texte: string; html: string } {
  const heure = heureEnLettres(e.ouverture);
  const jour = quand(e.ouverture, maintenant);
  const nom = e.nom;
  const sujet = alerte === 'veille'
    ? `${nom} : les inscriptions ouvrent ${jour} à ${heure}`
    : `Dans moins de deux heures : l’ouverture de ${nom}`;
  const accroche = alerte === 'veille'
    ? `Petit signal de ton calendrier : les inscriptions de ${nom} ouvrent ${jour} à ${heure}. Note-le, mets une alarme, tatoue-le si besoin.`
    : `Dernière ligne droite : les inscriptions de ${nom} ouvrent à ${heure}, dans moins de deux heures.`;
  const intro = alerte === 'veille'
    ? 'Les bonnes places partent vite, et le site de la course est toujours un peu lent pile à l’ouverture. Deux minutes ce soir, et tu y arrives sereinement :'
    : 'C’est le moment de te mettre en place. Un dernier tour de checklist, puis tu n’as plus qu’à cliquer :';
  const liste = alerte === 'veille'
    ? [
      'Ton compte sur le site d’inscription existe, et tu retrouves ton mot de passe (on a tous déjà joué à « mot de passe oublié » la veille).',
      'Ton certificat médical ou ta licence est sous la main, en PDF.',
      'Ta carte bancaire est à portée, avec de quoi valider le paiement.',
      'Ton réveil est réglé, ou ton café est prêt, selon l’heure.',
    ]
    : [
      'La page d’inscription est ouverte dans un onglet.',
      'Tu es connecté, certificat et carte bancaire prêts.',
      'À l’heure pile, tu actualises : pas avant, ça ne changera rien.',
    ];
  const fin = alerte === 'veille'
    ? 'On te réécrit un peu avant l’ouverture, histoire que tu n’oublies pas. Bon courage pour le clic !'
    : 'Allez, on croise les doigts. Et si c’est complet, ce n’est pas ta faute : il reste toujours une autre course à poser sur ton calendrier.';
  const bouton = e.lien ? 'Ouvrir la page d’inscription' : 'Voir ma course dans l’app';
  const cible = e.lien ?? e.appli;
  const signature = 'Juliette et Romain — CTS';
  const arret = 'Tu ne veux plus de ce rappel pour cette course ?';
  const texte = ['Salut,', accroche, intro, ...liste.map((l) => `- ${l}`), fin, `${bouton} : ${cible}`, signature, `${arret} ${e.arret}`].join('\n\n');
  const p = (c: string) => `<p style="margin:0 0 16px;line-height:1.55">${c}</p>`;
  const html = `<!doctype html><html lang="fr"><body style="margin:0;padding:24px 12px;background:#F3F7F0">
<div style="max-width:560px;margin:0 auto;background:#ffffff;padding:32px 28px;font-family:Helvetica,Arial,sans-serif;font-size:16px;color:#2F2D4E">
${p('Salut,')}
${p(echapper(accroche))}
${p(echapper(intro))}
<ul style="margin:0 0 16px;padding-left:20px;line-height:1.55">${liste.map((l) => `<li style="margin:0 0 6px">${echapper(l)}</li>`).join('')}</ul>
${p(echapper(fin))}
<p style="margin:24px 0"><a href="${echapper(cible)}" style="display:inline-block;background:#0C6E5F;color:#ffffff;text-decoration:none;font-weight:bold;padding:14px 24px">${bouton}</a></p>
<p style="margin:24px 0 0;line-height:1.55;font-weight:bold">${signature}</p>
<p style="margin:20px 0 0;font-size:13px;line-height:1.5;color:#5E5C78">${arret} <a href="${echapper(e.arret)}" style="color:#5E5C78">Couper ce rappel</a></p>
</div></body></html>`;
  return { sujet, texte, html };
}
