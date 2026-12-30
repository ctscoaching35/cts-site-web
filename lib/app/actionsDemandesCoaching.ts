'use server';
/**
 * Les gestes de la demande de coaching (app gratuite, lot A2, décisions du coach du 16/11/2026) : pour le compte gratuit,
 * envoyer sa demande (le contrôle est fait ici, côté serveur : jamais cru sur parole), l'effacer ; pour le coach, l'accepter
 * ou la classer « sans suite ». Rien n'est écrit dans Nolio.
 */
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { lireAcces } from './acces';
import { lireDemande, objectifCourtEnClair, QUESTIONS_COACHING } from './coachingRegles';
import { lireDossier, modifierLesChamps } from './dossier';
import { profilDepuisLaDemande } from './demandePreremplie';
import { coachDesDemandes, demandeParId, jointesDuCompte, poserLaDemande, type LigneDemande } from './demandesCoaching';
import { demandeEnTexte, sectionsDeLaDemande } from './demandeEnSections';
import { moteurEstV9 } from './moteurEnLigne';
import { ficheDuCompte } from './demandes';
import { prevenirCoach } from './ecriture';
import { adresseDuCompte, fermerEspace, ouvrirEspace } from './espaceAthlete';
import { coachConnecte } from './nolio';
import { clientServeur, clientService } from './supabase';
import { site } from '@/lib/content';

export type EtatDemande = { ok: boolean; message: string };

const anneeParis = () => Number(new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric' }).format(new Date()));

// Envoyer (ou mettre à jour) sa demande. Un compte gratuit seulement : un coaché, un acheteur, un visiteur n'ont pas ce geste.
export async function envoyerDemandeCoaching(entree: unknown): Promise<EtatDemande> {
  const acces = await lireAcces();
  if (acces.cas !== 'gratuit' || acces.coache || !acces.compteId) return { ok: false, message: 'Ta session a expiré : reconnecte-toi.' };
  const supabase = await clientServeur();
  const lue = lireDemande(entree, {
    experienceConnue: null, // l'expérience du profil n'existe plus dans l'app gratuite : la demande la redemande
    anneeCourante: anneeParis(),
  });
  if (!lue.ok) return { ok: false, message: lue.message };
  const { data: avant } = await supabase.from('demandes_coaching').select('id').eq('compte_id', acces.compteId).maybeSingle();
  try {
    await poserLaDemande(acces.compteId, lue.demande);
  } catch (e) {
    console.error('Demande de coaching :', e instanceof Error ? e.message : e);
    return { ok: false, message: 'Ta demande n’est pas partie. Réessaie dans un moment.' };
  }
  // Le coach est prévenu à chaque demande, avec TOUTE la demande (décision du coach du 03/12/2026 : « tout doit venir dans le mail ») :
  // les mêmes sections que son écran « Demandes », téléphone et moments d'appel compris, la santé seulement avec l'accord de la personne.
  const r = lue.demande.reponses;
  const maintenant = new Date().toISOString();
  const ligne: LigneDemande = {
    id: '', compte_id: acces.compteId, reponses: r, sante: lue.demande.consentementSante ? lue.demande.sante : null,
    consentement_sante_le: lue.demande.consentementSante ? maintenant : null, moments: lue.demande.moments, telephone: lue.demande.telephone,
    envoyee_le: maintenant, statut: 'ouverte', traitee_le: null, athlete_id: null,
  };
  const jointes = await jointesDuCompte(acces.compteId).catch(() => null);
  const corps = jointes ? demandeEnTexte(sectionsDeLaDemande(ligne, jointes, await moteurEstV9().catch(() => false))) : `Objectif : ${objectifCourtEnClair(r) ?? 'non précisé'}.`;
  await prevenirCoach(
    `${avant ? 'Demande de coaching mise à jour' : 'Demande de coaching'} : ${r.nom.split(' ')[0]}, ${r.ville}`,
    [`${avant ? 'Une demande de coaching a été mise à jour' : 'Nouvelle demande de coaching'} : ${r.nom}, ${r.ville}.`, '', corps, '',
      `Pour l’accepter : ${site.url}/app/coach/demandes`].join('\n'),
  ).catch((e) => console.error('Prévenir le coach (demande) :', e instanceof Error ? e.message : e));
  revalidatePath('/app/compte');
  revalidatePath('/app/coaching');
  return { ok: true, message: QUESTIONS_COACHING.apres };
}

// « Effacer ma demande » : le compte efface la sienne (les règles de la base : seulement la sienne).
export async function effacerMaDemande(): Promise<EtatDemande> {
  const acces = await lireAcces();
  if (acces.cas !== 'gratuit' || acces.coache || !acces.compteId) return { ok: false, message: 'Ta session a expiré : reconnecte-toi.' };
  const { error } = await (await clientServeur()).from('demandes_coaching').delete().eq('compte_id', acces.compteId);
  if (error) {
    console.error('Effacer ma demande :', error.message);
    return { ok: false, message: 'L’effacement n’a pas abouti. Réessaie dans un moment.' };
  }
  revalidatePath('/app/compte');
  revalidatePath('/app/coaching');
  return { ok: true, message: QUESTIONS_COACHING.compte.efface };
}

// ─── Le coach ─────────────────────────────────────────────────────────────────────────────────────────────────────────
// ficheId : la fiche que la personne a déjà (par Nolio, ou à la main), reprise au lieu d'en créer une seconde (30/12/2026).
// « Accepter » : la fiche du coaché (nom, ses FC et sa VC du profil gratuit si son consentement FC est donné), son espace ouvert
// (l'invitation de coaché, comme « Inviter dans l'app »), la demande passée en « acceptée » reliée à la fiche, puis la page de
// l'athlète, où « Son entrée » montre la suite (Nolio, objectif). RIEN n'est écrit dans Nolio.
export async function accepterDemande(demandeId: string, ficheId = ''): Promise<EtatDemande> {
  const coach = await coachConnecte();
  if (!coach || !coachDesDemandes(coach)) return { ok: false, message: 'Ta session a expiré : reconnecte-toi.' };
  const d = await demandeParId(demandeId);
  if (!d || d.statut !== 'ouverte') return { ok: false, message: 'Cette demande n’est plus ouverte : elle est déjà traitée ou effacée.' };
  const email = await adresseDuCompte(d.compte_id);
  if (!email) return { ok: false, message: 'Ce compte n’a plus d’adresse e-mail : impossible d’ouvrir son espace.' };
  if (await ficheDuCompte(d.compte_id)) return { ok: false, message: 'Ce compte a déjà une fiche de coaché.' };
  const nom = String(d.reponses.nom ?? '').trim();
  if (!nom) return { ok: false, message: 'Cette demande n’a pas de nom : relis-la.' };
  if (ficheId) return accepterSurSaFiche(coach.compteId, d, ficheId, email);

  // Ses repères du profil gratuit : sa vitesse critique toujours (le profil gratuit la garde sans consentement), ses FC et
  // l'allure de son test de la parole seulement avec son consentement FC.
  const joint = await jointesDuCompte(d.compte_id);
  const jour = new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris' }).format(new Date());
  const reperes: Record<string, number> = {};
  if (joint.tests.vc) {
    reperes.vc_ms = Math.round(joint.tests.vc.vc_ms * 1000) / 1000;
    reperes.d_prime_m = Math.round(joint.tests.vc.d_prime_m);
  }
  if (joint.consentementFc) {
    if (joint.tests.parole) {
      reperes.fc_seuil1 = joint.tests.parole.fc_seuil1;
      if (joint.tests.parole.v_seuil1_ms !== null) reperes.v_seuil1_ms = joint.tests.parole.v_seuil1_ms;
    }
    if (joint.tests.fc2) reperes.fc_seuil2 = joint.tests.fc2.fc_seuil2;
  }
  const sources = Object.fromEntries((['fc_seuil1', 'vc_ms', 'fc_seuil2'] as const).filter((k) => k in reperes)
    .map((k) => [k, { le: jour, source: 'athlete' }]));

  const service = clientService();
  const { data: fiche, error } = await service.from('athletes_coaches')
    .insert({ coach_id: coach.compteId, nom }).select('id').single();
  if (error || !fiche) {
    console.error('Fiche depuis une demande :', error?.message);
    return { ok: false, message: 'La fiche n’a pas pu être créée. Réessaie dans un moment.' };
  }
  const athleteId = String(fiche.id);
  // Ses repères du profil gratuit, rangés dans le dossier (tracés « demande ») : un appel par champ. Un échec : rien à moitié, la fiche repart.
  // Ce qu'elle a déjà répondu (jours, sortie longue, séances, côte, tapis, critères, points trail, volume et sortie longue déclarés, glucides, « Avant l'appel »,
  // lib/app/demandePreremplie.ts) : le profil entier, écrit directement (« par sa demande »). Les durées, les glucides et « Avant l'appel » ne partent pas au moteur.
  const profil = profilDepuisLaDemande(d.reponses, d.envoyee_le, (await lireDossier(service, athleteId))?.fiche.profil);
  const { error: erreurDossier } = await modifierLesChamps(service, athleteId, { ...reperes, reperes_sources: sources, ...(profil ? { profil } : {}) }, 'demande', coach.compteId);
  if (erreurDossier) {
    console.error('Fiche depuis une demande, repères non rangés :', erreurDossier.message);
    await service.from('athletes_coaches').delete().eq('id', athleteId);
    return { ok: false, message: 'La fiche n’a pas pu être créée. Réessaie dans un moment.' };
  }
  try {
    await ouvrirEspace(coach.compteId, { id: athleteId, nom }, email);
  } catch (e) {
    console.error(`Espace de la demande ${demandeId} :`, e instanceof Error ? e.message : e);
    // Rien à moitié : la fiche créée pour rien repart, la demande reste ouverte.
    await service.from('athletes_coaches').delete().eq('id', athleteId);
    return { ok: false, message: 'L’espace n’a pas pu s’ouvrir : rien n’est changé, réessaie dans un moment.' };
  }
  const { error: erreurDemande } = await service.from('demandes_coaching')
    .update({ statut: 'acceptee', traitee_le: new Date().toISOString(), athlete_id: athleteId }).eq('id', demandeId).eq('statut', 'ouverte');
  if (erreurDemande) console.error('Demande acceptée, statut non écrit :', erreurDemande.message);
  revalidatePath('/app/coach', 'layout');
  redirect(`/app/coach/athlete/${athleteId}`);
}

// La demande rejoint une fiche existante : ses réponses la complètent, son espace s'ouvre, et ses tests y montent par le pont
// habituel (la valeur la plus récente l'emporte). Sur un refus, la fiche reste, sans compte relié.
async function accepterSurSaFiche(coachId: string, d: LigneDemande, ficheId: string, email: string): Promise<EtatDemande> {
  const service = clientService();
  const { data: f } = await service.from('athletes_coaches').select('*').eq('id', ficheId).eq('coach_id', coachId).maybeSingle();
  if (!f || f.compte_id || f.mode === 'plan') return { ok: false, message: 'Cette fiche n’est plus disponible : recharge la page.' };
  const profil = profilDepuisLaDemande(d.reponses, d.envoyee_le, (await lireDossier(service, ficheId))?.fiche.profil);
  if (profil) {
    const { error } = await modifierLesChamps(service, ficheId, { profil }, 'demande', coachId);
    if (error) {
      console.error('Demande sur une fiche, profil non rangé :', error.message);
      return { ok: false, message: 'La fiche n’a pas pu être complétée. Réessaie dans un moment.' };
    }
  }
  try {
    await ouvrirEspace(coachId, { id: ficheId, nom: String(f.nom ?? '') }, email);
  } catch (e) {
    console.error(`Espace de la demande ${d.id} :`, e instanceof Error ? e.message : e);
    await fermerEspace(coachId, ficheId);
    return { ok: false, message: 'L’espace n’a pas pu s’ouvrir : réessaie dans un moment.' };
  }
  const { error } = await service.from('demandes_coaching')
    .update({ statut: 'acceptee', traitee_le: new Date().toISOString(), athlete_id: ficheId }).eq('id', d.id).eq('statut', 'ouverte');
  if (error) console.error('Demande acceptée, statut non écrit :', error.message);
  revalidatePath('/app/coach', 'layout');
  redirect(`/app/coach/athlete/${ficheId}`);
}

// « Sans suite » : la demande s'efface tout de suite (le coach l'a dit à la personne à l'appel) ; aucun e-mail ne part.
export async function demandeSansSuite(demandeId: string): Promise<EtatDemande> {
  const coach = await coachConnecte();
  if (!coach || !coachDesDemandes(coach)) return { ok: false, message: 'Ta session a expiré : reconnecte-toi.' };
  const { error } = await clientService().from('demandes_coaching').delete().eq('id', demandeId).eq('statut', 'ouverte');
  if (error) {
    console.error('Demande sans suite :', error.message);
    return { ok: false, message: 'L’effacement n’a pas abouti. Réessaie dans un moment.' };
  }
  revalidatePath('/app/coach', 'layout');
  redirect('/app/coach/demandes');
}
