'use server';
/**
 * Les gestes de l'espace coach (CTS_NOLIO_CADRAGE.md, N1 à N9, V4) : sur la fiche d'un athlète, son nom Nolio et
 * ses valeurs (N8) ; sur un objectif, l'envoi d'une semaine puis sa mise à jour (V4) ; retirer un objectif ou un
 * athlète. Chaque geste revérifie le coach et que l'athlète ou l'objectif est à lui.
 */
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { accordDeLAthlete, envoyerSemaine, ficheAthlete, marquerTestsLus, mettreAJourSemaine, objectifCoache, quitterLAttenteDuProfil } from './coaching';
import { fermerEspace, ouvrirEspace } from './espaceAthlete';
import { objectifEcrit, retirerDeNolio, zonesDeLaFicheVersNolio, zonesVersNolio } from './ecriture';
import { athletesNolio, coachConnecte, moiNolio } from './nolio';
import { usrAcheteurs } from './acheteurs';
import { ficheSansNolio, retiree } from './anciens';
import { retirerFiche, supprimerPlans } from './retrait';
import { allureDepuisVitesse, lireAllure } from './allureCoach';
import { lireSaisieCoureur, profilAvecLaCarte } from './carteSavoir';
import { profilEstRempli } from './pageAthleteSimple';
import { lireNouveauCoache } from './messageAccord';
import { messageAuCoach, pasEncoreSonAccordAuCoach, profilEnregistre, soucisAuCoach } from './erreursDuCoach';
import { moteurEstV9 } from './moteurEnLigne';
import { QUESTIONS_COACHING } from './coachingRegles';
import { clientService } from './supabase';
import { modifierDossier, modifierLesChamps, noterPourLeCoach } from './dossier';
import { ajouterNote, ecrireNotes, effacerNote, jourParis, lireNotes, type NoteDatee } from './notesDatees';

// avertissement : une ligne sous le résultat, quand ce qui s'enregistre sort de l'habituel (le test de vitesse critique).
export type EtatCoach = { message: string; ok: boolean; avertissement?: string } | null;

// Sa programmation (décision coach du 20/10/2026, « tableau de bord complet ») : automatique, le moteur écrit ses
// semaines chaque dimanche ; à la main, le coach les écrit dans Nolio, le moteur n'écrit rien et l'app reste son tableau
// de bord. Ce qui est déjà dans Nolio y reste.
export async function changerProgrammation(athleteId: string, programmation: 'auto' | 'main'): Promise<void> {
  const coach = await coachConnecte();
  if (!coach || (programmation !== 'auto' && programmation !== 'main')) return;
  const { error } = await clientService().from('athletes_coaches').update({ programmation }).eq('id', athleteId).eq('coach_id', coach.compteId);
  if (error) console.error(`Programmation de ${athleteId} :`, error.message);
  // Son choix l'emporte sur l'attente du profil d'une fiche créée d'elle-même (lot 2, 12/11/2026) ; sans la migration, rien.
  else await clientService().from('athletes_coaches').update({ en_attente_profil: false }).eq('id', athleteId).eq('coach_id', coach.compteId)
    .eq('en_attente_profil', true).then(() => null, () => null);
  revalidatePath('/app', 'layout');
}

// « Réglé » sur la carte d'un coaché dans « À regarder » (décision coach du 24/10/2026 ; une carte par coaché, décision
// coach du 04/11/2026) : ses points-là ne reviennent jamais ; un nouveau point du même genre s'affiche
// (espaceCoach.ARegarder.cle). Un seul point aussi (« À venir »).
export async function marquerRegle(cles: string | string[]): Promise<void> {
  const coach = await coachConnecte();
  const liste = (Array.isArray(cles) ? cles : [cles]).filter((c) => typeof c === 'string' && c).slice(0, 50);
  if (!coach || !liste.length) return;
  const { error } = await clientService().from('a_regarder_regles')
    .upsert(liste.map((cle) => ({ coach_id: coach.compteId, cle: cle.slice(0, 500) })));
  if (error) console.error(`Points réglés ${liste.join(', ')} :`, error.message);
  revalidatePath('/app/coach', 'layout');
}

// « Créer sa fiche » (décision coach du 22/10/2026) : un athlète de son équipe Nolio sans fiche ici, sa fiche créée d'un
// clic, déjà reliée à Nolio, sans objectif ; ses dimanches partent au passage de 18 h 30 et son objectif se crée ensuite
// depuis sa fiche (« Son entrée », sa course Nolio déjà remplie). Le coach lui-même, « (toi) » dans Nolio (décision coach
// du 24/10/2026) : sa fiche de test, « (test) », pour vivre l'app d'un coaché sur son propre Nolio.
export async function creerFicheDepuisNolio(nolioId: string): Promise<void> {
  const coach = await coachConnecte();
  if (!coach || !/^usr_[A-Za-z0-9]+$/.test(nolioId)) return;
  const service = clientService();
  const { data: deja } = await service.from('athletes_coaches').select('id').eq('coach_id', coach.compteId)
    .eq('nolio_athlete_id', nolioId).maybeSingle();
  let id = deja?.id as string | undefined;
  if (!id) {
    // Son nom tel que Nolio le donne, et seulement un athlète de son équipe (ou le coach), jamais un acheteur de plan.
    const membre = (await athletesNolio()).find((x) => x.id === nolioId);
    if (!membre || (await usrAcheteurs(coach.compteId)).has(nolioId)) return;
    const nom = membre.name.replace(/\(toi\)$/, '(test)');
    // Une fiche à ce nom sans lien Nolio : elle est reliée, pas doublée.
    const { data: siennes } = await service.from('athletes_coaches').select('*').eq('coach_id', coach.compteId);
    const sienne = ficheSansNolio((siennes ?? []) as { id: string; nom?: string; nolio_athlete_id?: string | null; questionnaires?: unknown }[], nom);
    if (sienne) {
      await service.from('athletes_coaches').update({ nolio_athlete_id: nolioId }).eq('id', sienne.id).eq('coach_id', coach.compteId);
      revalidatePath('/app/coach');
      redirect(`/app/coach/athlete/${sienne.id}`);
    }
    const { data, error } = await service.from('athletes_coaches')
      .insert({ coach_id: coach.compteId, nom, nolio_athlete_id: nolioId }).select('id').single();
    if (error || !data) {
      console.error('Fiche depuis Nolio :', error?.message);
      return;
    }
    id = data.id as string;
  } else await reprendreSiRetiree(coach.compteId, id);
  revalidatePath('/app/coach');
  redirect(`/app/coach/athlete/${id}`);
}

// « Nouveau coaché », sous la 9.x (décision 241 du coach, 25/11/2026, moment 1) : un seul écran. Sa fiche (prénom et nom), son compte Nolio (une fiche déjà créée d'elle-même depuis l'équipe est reprise, pas doublée),
// et son e-mail GARDÉ SEULEMENT (retouche de la 241 : l'app de l'athlète attend, rien n'est envoyé ; le lien partira par « Inviter dans l'app »). Le coach envoie ensuite lui-même le message d'accord dans Nolio. Redirige vers sa page.
export async function creerCoache(_e: EtatCoach, form: FormData): Promise<EtatCoach> {
  const coach = await coachConnecte();
  if (!coach) return { ok: false, message: 'Ta session a expiré : reconnecte-toi.' };
  const lu = lireNouveauCoache(form);
  if ('erreur' in lu) return { ok: false, message: lu.erreur };
  const { prenom, nom, email, nolioId } = lu.coache;
  if (nolioId && (await usrAcheteurs(coach.compteId)).has(nolioId)) return { ok: false, message: 'Ce compte Nolio est celui d’un acheteur de plan.' };
  const service = clientService();
  const complet = `${prenom} ${nom}`;
  const { data: deja } = nolioId ? await service.from('athletes_coaches').select('id').eq('coach_id', coach.compteId).eq('nolio_athlete_id', nolioId).maybeSingle() : { data: null };
  let id = deja?.id as string | undefined;
  if (id) {
    await reprendreSiRetiree(coach.compteId, id);
    await service.from('athletes_coaches').update({ nom: complet }).eq('id', id).eq('coach_id', coach.compteId);
  } else {
    const { data, error } = await service.from('athletes_coaches').insert({ coach_id: coach.compteId, nom: complet, ...(nolioId ? { nolio_athlete_id: nolioId } : {}) }).select('id').single();
    if (error || !data) return { ok: false, message: await messageAuCoach(`Sa fiche n’a pas pu être créée : ${error?.message ?? 'sans fiche'}`) };
    id = data.id as string;
  }
  if (email) {
    const { error } = await service.from('athletes_coaches').update({ email_app: email }).eq('id', id).eq('coach_id', coach.compteId);
    if (error) {
      console.error(`E-mail de ${id} (la migration du 25/11/2026 est-elle passée ?) :`, error.message);
      revalidatePath('/app/coach');
      return { ok: false, message: 'Sa fiche est créée, mais son e-mail n’a pas pu être gardé : note-le de côté, tu le donneras à son invitation.' };
    }
  }
  revalidatePath('/app/coach');
  redirect(`/app/coach/athlete/${id}`);
}

// Son nom, corrigé par le coach (27/11/2026 : « j’ai des athlètes dont tu as mis le nom en premier, ils ne sont donc pas bien classés ») : Nolio envoie le nom en un seul bloc, la liste se classe sur
// ce qui est écrit ici. Rien ne change dans Nolio.
export async function renommerAthlete(athleteId: string, form: FormData): Promise<void> {
  const coach = await coachConnecte();
  const nom = String(form.get('nom') ?? '').replace(/\s+/g, ' ').trim().slice(0, 80);
  if (!coach || !nom) return;
  await clientService().from('athletes_coaches').update({ nom }).eq('id', athleteId).eq('coach_id', coach.compteId);
  revalidatePath('/app/coach', 'layout');
}

export async function associerNolio(athleteId: string, form: FormData): Promise<void> {
  const coach = await coachConnecte();
  // L'identifiant d'un athlète dans l'API v2 de Nolio : « usr_… ».
  const nolioId = String(form.get('nolio_id') ?? '');
  if (!coach || !/^usr_[A-Za-z0-9]+$/.test(nolioId)) return;
  await clientService().from('athletes_coaches').update({ nolio_athlete_id: nolioId }).eq('id', athleteId).eq('coach_id', coach.compteId);
  revalidatePath(`/app/coach/athlete/${athleteId}`);
}

// N8 : FC au seuil 1, vitesse critique (en allure, min/km), FC au seuil 2 ; un champ vide efface la valeur.
export async function enregistrerValeurs(athleteId: string, _e: EtatCoach, form: FormData): Promise<EtatCoach> {
  const coach = await coachConnecte();
  if (!coach) return { ok: false, message: 'Ta session a expiré : reconnecte-toi.' };
  const lire = (cle: string, min: number, max: number) => {
    const brut = String(form.get(cle) ?? '').trim().replace(',', '.');
    if (!brut) return { valeur: null, ok: true };
    const n = Number(brut);
    return Number.isFinite(n) && n >= min && n <= max ? { valeur: n, ok: true } : { valeur: null, ok: false };
  };
  const fc1 = lire('fc_seuil1', 80, 220);
  const fc2 = lire('fc_seuil2', 80, 230);
  // L'allure, de 2:15 à 11:00 min/km (de 27 à 5,4 km/h).
  const brutAllure = String(form.get('vc_allure') ?? '').trim();
  const allure = brutAllure ? lireAllure(brutAllure) : null;
  // « Ce que j’ai besoin de savoir » (9.x, décision 241, moment 2) ne change que les fréquences cardiaques et renvoie les allures telles qu'affichées (`allures_gardees`) : leur valeur reste exacte
  // (ni arrondie à la seconde, ni redite « saisie par toi »), même pour un test hors des bornes de cette saisie.
  const gardee = form.get('allures_gardees') === '1' ? await ficheAthlete(coach.compteId, athleteId) : null;
  const telle = (brut: string, ms: number | null | undefined) => (ms && brut === allureDepuisVitesse(ms) ? ms : null);
  const vcGardee = telle(brutAllure, gardee?.vc_ms);
  const vcOk = !brutAllure || vcGardee !== null || (allure !== null && allure >= 135 && allure <= 660);
  // L'allure au seuil 1, le palier du test de la parole, de 2:30 à 12:00 min/km (moteur 8.320).
  const brutS1 = String(form.get('vs1_allure') ?? '').trim();
  const allureS1 = brutS1 ? lireAllure(brutS1) : null;
  const s1Gardee = telle(brutS1, gardee?.v_seuil1_ms);
  const s1Ok = !brutS1 || s1Gardee !== null || (allureS1 !== null && allureS1 >= 150 && allureS1 <= 720);
  const vcMs = vcGardee ?? (allure === null ? null : Math.round((1000 / allure) * 1000) / 1000);
  const s1Ms = s1Gardee ?? (allureS1 === null ? null : Math.round((1000 / allureS1) * 1000) / 1000);
  if (!fc1.ok || !vcOk || !fc2.ok || !s1Ok)
    return { ok: false, message: 'Une valeur ne semble pas juste : FC entre 80 et 230, allures en min/km (par exemple 6:00 au seuil 1, 4:10 pour la vitesse critique).' };
  if (fc1.valeur !== null && fc2.valeur !== null && fc2.valeur <= fc1.valeur)
    return { ok: false, message: 'La FC au seuil 2 doit être plus haute que la FC au seuil 1.' };
  // Vider les champs reste toujours possible ; garder une valeur demande son accord (E3).
  const aGarder = [fc1.valeur, allure, allureS1, fc2.valeur].some((v) => v !== null);
  if (aGarder && !(await accordDeLAthlete(coach.compteId, athleteId)))
    return { ok: false, message: await pasEncoreSonAccordAuCoach() };
  const avant = await ficheAthlete(coach.compteId, athleteId);
  // Le dossier s'écrit par la fonction SQL, qui ne connaît pas le coach : la fiche doit être à lui.
  if (!avant) return { ok: false, message: 'Athlète introuvable.' };
  // Les repères du dossier : un appel par champ, tracés « coach » (modifier_dossier).
  const { error } = await modifierLesChamps(clientService(), athleteId, {
    fc_seuil1: fc1.valeur === null ? null : Math.round(fc1.valeur),
    vc_ms: vcMs,
    v_seuil1_ms: s1Ms,
    fc_seuil2: fc2.valeur === null ? null : Math.round(fc2.valeur),
  }, 'coach', coach.compteId);
  if (error) return { ok: false, message: 'L’enregistrement n’a pas abouti. Réessaie.' };
  // La source de chaque repère changé (saisi par le coach), après la migration du 19/10/2026 seulement.
  if (avant) {
    const jour = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date());
    const nouveau: Record<string, number | null> = {
      fc_seuil1: fc1.valeur === null ? null : Math.round(fc1.valeur), fc_seuil2: fc2.valeur === null ? null : Math.round(fc2.valeur),
      vc_ms: vcMs,
    };
    const sources = { ...avant.reperes_sources } as Record<string, unknown>;
    let change = false;
    for (const cle of ['fc_seuil1', 'vc_ms', 'fc_seuil2'] as const) {
      if (nouveau[cle] === avant[cle]) continue;
      change = true;
      if (nouveau[cle] === null) delete sources[cle];
      else sources[cle] = { le: jour, source: 'coach' };
    }
    if (change) await modifierDossier(clientService(), athleteId, 'reperes_sources', sources, 'coach', coach.compteId);
    // Un test de la parole ou de FC au seuil 2 en attente de lecture : la valeur du coach le clôt.
    if (nouveau.fc_seuil1 !== null && nouveau.fc_seuil1 !== avant.fc_seuil1) await marquerTestsLus(avant, 'parole', { fc_seuil1: nouveau.fc_seuil1 }, 'coach');
    if (nouveau.fc_seuil2 !== null && nouveau.fc_seuil2 !== avant.fc_seuil2) await marquerTestsLus(avant, 'fc_seuil2', { fc_seuil2: nouveau.fc_seuil2 }, 'coach');
  }
  revalidatePath(`/app/coach/athlete/${athleteId}`);
  // ZN1 : les mêmes zones dans son Nolio, d'après son objectif écrit semaine par semaine le plus récent.
  const fiche = await ficheAthlete(coach.compteId, athleteId);
  const dernier = fiche?.objectifs[fiche.objectifs.length - 1];
  const o = dernier ? await objectifEcrit(dernier.plan_id).catch(() => null) : null;
  // Sans objectif (décision coach du 20/10/2026, « tableau de bord complet ») : les zones de sa fiche.
  // Sous la 9.x (décision 220 du coach, 24/11/2026, suite), un souci de Nolio qui est un message technique (la clé de l'API…) se lit en une phrase simple (lib/app/erreursDuCoach.ts) ; sous la 8.x, tel quel.
  const soucis = await soucisAuCoach(o ? await zonesVersNolio(o) : dernier ? [] : await zonesDeLaFicheVersNolio(athleteId));
  return { ok: true, message: `C’est enregistré. ${(await moteurEstV9().catch(() => false)) ? 'Le prochain plan que tu génères partira de ces valeurs.' : 'Les prochaines semaines envoyées partiront avec ces valeurs.'}${soucis.length ? ` Zones Nolio : ${soucis.join(' ; ')}.` : ''}` };
}

// « Ce que j’ai besoin de savoir » (décision 241 du coach, 25/11/2026, moment 2), sous la 9.x : ce que la carte remplit du coureur (côte, tapis, critères) et la semaine de son objectif (jours, sortie
// longue, séances), recopiés sur sa fiche (lib/app/carteSavoir.ts, profilAvecLaCarte). Un enregistrement partiel est permis : un champ vide ne change rien, rien n'est effacé.
export async function enregistrerLeCoureur(athleteId: string, form: FormData): Promise<EtatCoach> {
  const coach = await coachConnecte();
  if (!coach) return { ok: false, message: 'Ta session a expiré : reconnecte-toi.' };
  if (!(await ficheAthlete(coach.compteId, athleteId))) return { ok: false, message: 'Athlète introuvable.' };
  const { profilDeLaFiche } = await import('./profilEntrainement');
  const lu = profilAvecLaCarte(await profilDeLaFiche(athleteId), lireSaisieCoureur(form));
  if ('erreur' in lu) return { ok: false, message: lu.erreur };
  const { error } = await modifierDossier(clientService(), athleteId, 'profil', lu.profil, 'coach', coach.compteId);
  if (error) {
    console.error(`Fiche de ${athleteId} :`, error.message);
    return { ok: false, message: 'L’enregistrement n’a pas abouti. Réessaie.' };
  }
  // Une fiche créée d'elle-même depuis l'équipe Nolio ne quitte la programmation à la main que son profil rempli.
  if (profilEstRempli(lu.profil)) await quitterLAttenteDuProfil(coach.compteId, athleteId);
  revalidatePath(`/app/coach/athlete/${athleteId}`);
  return { ok: true, message: 'C’est enregistré.' };
}

// T6 : inviter un athlète coaché dans l'app ; « Retirer l'accès » délie son compte de sa fiche.
export async function inviterDansLApp(athleteId: string, _e: EtatCoach, form: FormData): Promise<EtatCoach> {
  const coach = await coachConnecte();
  if (!coach) return { ok: false, message: 'Ta session a expiré : reconnecte-toi.' };
  const email = String(form.get('email') ?? '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, message: 'Cette adresse ne se lit pas.' };
  const a = await ficheAthlete(coach.compteId, athleteId);
  if (!a) return { ok: false, message: 'Athlète introuvable.' };
  try {
    await ouvrirEspace(coach.compteId, a, email);
  } catch (e) {
    console.error(`Espace de l'athlète ${athleteId} :`, e instanceof Error ? e.message : e);
    return { ok: false, message: e instanceof Error && e.message.startsWith('C’est') ? e.message : 'L’invitation n’a pas abouti : réessaie dans un moment.' };
  }
  revalidatePath(`/app/coach/athlete/${athleteId}`);
  return { ok: true, message: `C’est parti : ${email} reçoit le lien de l’app, et s’y connecte par un code.` };
}

export async function retirerAcces(athleteId: string): Promise<void> {
  const coach = await coachConnecte();
  if (!coach) return;
  await fermerEspace(coach.compteId, athleteId);
  revalidatePath(`/app/coach/athlete/${athleteId}`);
}

export async function envoyer(planId: string, numero: string, _e: EtatCoach): Promise<EtatCoach> {
  const coach = await coachConnecte();
  if (!coach) return { ok: false, message: 'Ta session a expiré : reconnecte-toi.' };
  try {
    const envoye = await envoyerSemaine(coach.compteId, planId, numero);
    revalidatePath(`/app/coach/plan/${planId}`);
    return { ok: true, message: `Envoyé dans Nolio : ${envoye}.` };
  } catch (e) {
    console.error(`Envoi Nolio ${planId} ${numero} :`, e instanceof Error ? e.message : e);
    return { ok: false, message: await messageAuCoach(e instanceof Error ? e.message : 'L’envoi n’a pas abouti.') };
  }
}

const pluriel = (n: number, mot: string) => `${n} ${mot}${n > 1 ? 's' : ''}`;

// V4 : mettre à jour une semaine envoyée ; le bilan dit ce qui a changé et ce qui est resté tel que le coach l'a fait.
export async function mettreAJour(planId: string, numero: string, _e: EtatCoach): Promise<EtatCoach> {
  const coach = await coachConnecte();
  if (!coach) return { ok: false, message: 'Ta session a expiré : reconnecte-toi.' };
  try {
    const b = await mettreAJourSemaine(coach.compteId, planId, numero);
    revalidatePath(`/app/coach/plan/${planId}`);
    const fait = [b.remplacees && `${pluriel(b.remplacees, 'séance')} mise${b.remplacees > 1 ? 's' : ''} à jour`,
      b.ajoutees && `${pluriel(b.ajoutees, 'séance')} ajoutée${b.ajoutees > 1 ? 's' : ''}`,
      b.retirees && `${pluriel(b.retirees, 'séance')} retirée${b.retirees > 1 ? 's' : ''}`,
      b.notes && `${pluriel(b.notes, 'note')} de repos ajoutée${b.notes > 1 ? 's' : ''}`,
      b.bandeau && `bandeau « ${b.bandeau} » ajouté`].filter(Boolean).join(', ');
    const garde = b.gardees.length ? ` Gardé${b.gardees.length > 1 ? 'es' : 'e'} telle${b.gardees.length > 1 ? 's' : ''} quelle${b.gardees.length > 1 ? 's' : ''} : ${b.gardees.join(', ')}.` : '';
    return { ok: true, message: `${fait ? `${fait.charAt(0).toUpperCase()}${fait.slice(1)} dans Nolio.` : 'Rien à changer dans Nolio.'}${garde}` };
  } catch (e) {
    console.error(`Mise à jour Nolio ${planId} ${numero} :`, e instanceof Error ? e.message : e);
    return { ok: false, message: await messageAuCoach(e instanceof Error ? e.message : 'La mise à jour n’a pas abouti.') };
  }
}

// Retirer un objectif : son plan et son PDF partent. Écrit semaine par semaine, ce qu'il a posé dans Nolio et qui est
// encore à venir en part aussi (décision coach du 19/10/2026) ; le passé reste. Envoyé en entier (avant le 19/10/2026),
// ce qui est dans Nolio y reste.
export async function retirerObjectif(planId: string): Promise<void> {
  const coach = await coachConnecte();
  if (!coach) return;
  const o = await objectifCoache(coach.compteId, planId);
  if (!o) return;
  const soucis = await retirerDeNolio(planId).catch((e) => [e instanceof Error ? e.message : String(e)]);
  if (soucis.length) console.error(`Retrait de ${planId} : resté dans Nolio — ${soucis.join(' ; ')}`);
  // Une demande de retrait de l'athlète en attente (décision coach du 20/10/2026) : faite.
  await clientService().from('objectifs_demandes').update({ statut: 'validee' }).eq('plan_id', planId).eq('statut', 'a_valider');
  await supprimerPlans(coach.compteId, [planId]);
  revalidatePath('/app/coach');
  redirect(`/app/coach/athlete/${o.athlete.id}`);
}

// Garder un objectif dont l'athlète a demandé le retrait (décision coach du 20/10/2026) : sa demande est refusée.
export async function garderObjectif(demandeId: string): Promise<void> {
  const coach = await coachConnecte();
  if (!coach) return;
  await clientService().from('objectifs_demandes').update({ statut: 'retiree' }).eq('id', demandeId)
    .eq('coach_id', coach.compteId).eq('statut', 'a_valider').not('plan_id', 'is', null);
  revalidatePath('/app/coach');
}

// Retirer un athlète : sa fiche, ses objectifs et leurs PDF partent ; ce qui est dans Nolio y reste.
export async function retirerAthlete(athleteId: string): Promise<void> {
  const coach = await coachConnecte();
  if (!coach) return;
  const a = await ficheAthlete(coach.compteId, athleteId);
  if (!a) return;
  await retirerFiche(coach.compteId, athleteId, a.objectifs.map((o) => o.plan_id));
  // Encore dans son équipe Nolio, il reviendrait de lui-même (lib/app/anciens.ts, retiree). Pas pour le coach lui-même, sa fiche de test.
  const usr = String(a.nolio_athlete_id ?? '');
  if (/^usr_/.test(usr) && usr !== (await moiNolio().catch(() => null))?.id) {
    const { error } = await clientService().from('athletes_coaches')
      .insert({ coach_id: coach.compteId, nom: a.nom, nolio_athlete_id: usr, programmation: 'main', ancien_le: new Date().toISOString(), questionnaires: { retire: true } });
    if (error) console.error(`Athlète retiré, non gardé hors de la liste (${athleteId}) :`, error.message);
  }
  revalidatePath('/app/coach');
  redirect('/app/coach');
}

// Le coach le rajoute : la ligne d'un athlète retiré redevient sa fiche.
async function reprendreSiRetiree(coachId: string, ficheId: string) {
  const { data } = await clientService().from('athletes_coaches').select('questionnaires').eq('id', ficheId).eq('coach_id', coachId).maybeSingle();
  if (retiree((data ?? {}) as { questionnaires?: unknown })) await clientService().from('athletes_coaches').update({ ancien_le: null, questionnaires: null }).eq('id', ficheId).eq('coach_id', coachId);
}

// PO1 (décision coach du 19/10/2026) : le profil d'un athlète coaché, modifié à part de ses objectifs, sur sa fiche ;
// le questionnaire court du prochain objectif le reprend. Le moteur revérifie tout à la génération.
export async function enregistrerProfil(athleteId: string, _e: EtatCoach, form: FormData): Promise<EtatCoach> {
  const coach = await coachConnecte();
  if (!coach) return { ok: false, message: 'Ta session a expiré : reconnecte-toi.' };
  const { lireProfil, plafondsDeSeances, profilDeLaFiche } = await import('./profilEntrainement');
  if (!(await ficheAthlete(coach.compteId, athleteId))) return { ok: false, message: 'Athlète introuvable.' };
  // Le profil d'avant : ce que le formulaire ne pose pas (« Avant l'appel », glucides, volume et sortie longue déclarés) traverse l'enregistrement.
  const lu = lireProfil(form, 'son', await profilDeLaFiche(athleteId), await plafondsDeSeances());
  if ('erreur' in lu) return { ok: false, message: lu.erreur };
  const { error } = await modifierDossier(clientService(), athleteId, 'profil', lu.profil, 'coach', coach.compteId);
  if (error) return { ok: false, message: await messageAuCoach('L’enregistrement n’a pas abouti : la migration du 19/10/2026 est-elle passée ?') };
  // Une fiche créée d'elle-même depuis l'équipe Nolio : son profil rempli, elle quitte la programmation à la main.
  await quitterLAttenteDuProfil(coach.compteId, athleteId);
  revalidatePath(`/app/coach/athlete/${athleteId}`);
  // Sa préparation en cours le reprend par « Modifier l'objectif » (décision coach du 23/10/2026).
  return { ok: true, message: profilEnregistre(await moteurEstV9().catch(() => false)) };
}

// Le test de vitesse critique d'un coaché, saisi par son coach (décision coach du 19/10/2026 : quand l'athlète ne le
// fait pas, ou que la lecture automatique dans Nolio n'a pas abouti) : ses deux efforts (durée, distance), le même
// calcul que dans l'app, la date du test. La VC et la D′ (son profil de coureur, AP4) vont sur sa fiche, sa source
// « test saisi par le coach » ; un test écrit dans ses semaines et pas encore lu est marqué lu, pour que la lecture
// automatique ne revienne pas dessus ; ses zones Nolio suivent (ZN1). Quelles que soient ses valeurs (décision coach
// du 07/11/2026) : seul ce qui ne se calcule pas est refusé (lib/app/zones.ts, vitesseCritiqueCoach), une ligne
// d'avertissement dit un test hors des bornes habituelles. L'accord de lecture reste exigé (E3).
export async function enregistrerTestVc(athleteId: string, _e: EtatCoach, form: FormData): Promise<EtatCoach> {
  const coach = await coachConnecte();
  if (!coach) return { ok: false, message: 'Ta session a expiré : reconnecte-toi.' };
  const { lireEfforts, vitesseCritiqueCoach } = await import('./zones');
  const jour = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date());
  const le = String(form.get('le') ?? '') || jour;
  const ilYA60 = new Date(Date.now() - 60 * 86_400_000).toISOString().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(le) || le > jour || le < ilYA60) return { ok: false, message: 'La date du test doit tomber dans les deux derniers mois.' };
  const efforts = lireEfforts([1, 2].map((i) => [String(form.get(`duree${i}`) ?? ''), String(form.get(`distance${i}`) ?? '')]));
  if ('erreur' in efforts) return { ok: false, message: efforts.erreur };
  const vc = vitesseCritiqueCoach(...efforts);
  if ('erreur' in vc) return { ok: false, message: vc.erreur };
  if (!(await accordDeLAthlete(coach.compteId, athleteId)))
    return { ok: false, message: await pasEncoreSonAccordAuCoach() };
  const fiche = await ficheAthlete(coach.compteId, athleteId);
  if (!fiche) return { ok: false, message: 'Athlète introuvable.' };
  const vc_ms = Math.round(vc.vc_ms * 1000) / 1000;
  const d_prime_m = Math.round(vc.d_prime_m);
  const service = clientService();
  const { error } = await modifierLesChamps(service, athleteId, {
    vc_ms, d_prime_m, reperes_sources: { ...fiche.reperes_sources, vc_ms: { le, source: 'test_coach' } },
  }, 'coach', coach.compteId);
  // Hors des bornes d'avant de la fiche (1,5 à 7,5 m/s, 20 à 600 m), la base refuse tant que la migration du 07/11 manque.
  const horsDesBornesDAvant = vc_ms < 1.5 || vc_ms > 7.5 || d_prime_m < 20 || d_prime_m > 600;
  if (error) return { ok: false, message: horsDesBornesDAvant
    ? await messageAuCoach('L’enregistrement n’a pas abouti : la migration du 07/11/2026 (test de vitesse critique du coach) est-elle passée ?')
    : 'L’enregistrement n’a pas abouti. Réessaie.' };
  // Les tests de vitesse critique écrits dans ses semaines, pas encore lus : lus, par le coach.
  await marquerTestsLus(fiche, 'vitesse_critique', { vc_ms, d_prime_m, le }, 'coach');
  revalidatePath(`/app/coach/athlete/${athleteId}`);
  const dernier = fiche.objectifs[fiche.objectifs.length - 1];
  const o = dernier ? await objectifEcrit(dernier.plan_id).catch(() => null) : null;
  const soucis = await soucisAuCoach(o ? await zonesVersNolio(o, { vc_ms, d_prime_m }) : dernier ? [] : await zonesDeLaFicheVersNolio(athleteId));
  const { allure } = await import('./zones');
  return { ok: true, message: `C’est enregistré : vitesse critique à ${allure(vc_ms)}/km. ${(await moteurEstV9().catch(() => false)) ? 'Ses zones et son prochain plan la prennent en repère.' : 'Ses prochaines semaines et ses zones la prennent en repère.'}${soucis.length ? ` Zones Nolio : ${soucis.join(' ; ')}.` : ''}`,
    ...(vc.avertissement ? { avertissement: vc.avertissement } : {}) };
}

// Ses notes (carte d'identité, « Ce que tu décides ») : plusieurs notes datées, la plus récente en haut, que le coach seul lit, gardées
// dans le dossier de sa fiche (champ `notes_coach`, « par toi », une note par bloc : lib/app/notesDatees.ts). Refusé si la fiche n'est
// pas à ce coach.
async function notesDeLaFiche(coachId: string, athleteId: string): Promise<{ ok: true; notes: NoteDatee[] } | { ok: false }> {
  const { data } = await clientService().from('athletes_coaches').select('notes_coach').eq('id', athleteId).eq('coach_id', coachId).maybeSingle();
  if (!data) return { ok: false };
  return { ok: true, notes: lireNotes(typeof data.notes_coach === 'string' ? data.notes_coach : null, null) };
}

export async function ajouterNoteCoach(athleteId: string, _e: EtatCoach, form: FormData): Promise<EtatCoach> {
  const coach = await coachConnecte();
  if (!coach) return { ok: false, message: 'Ta session a expiré : reconnecte-toi.' };
  const texte = String(form.get('note') ?? '').trim();
  if (!texte) return { ok: false, message: 'Écris ta note avant de l’ajouter.' };
  const cur = await notesDeLaFiche(coach.compteId, athleteId);
  if (!cur.ok) return { ok: false, message: 'Athlète introuvable.' };
  const r = await noterPourLeCoach(clientService(), coach.compteId, athleteId, ecrireNotes(ajouterNote(cur.notes, texte, jourParis())), coach.compteId);
  if (r.ok) revalidatePath(`/app/coach/athlete/${athleteId}`);
  return r.ok ? { ok: true, message: 'Note ajoutée.' } : r;
}

export async function effacerNoteCoach(athleteId: string, indice: number): Promise<EtatCoach> {
  const coach = await coachConnecte();
  if (!coach) return { ok: false, message: 'Ta session a expiré : reconnecte-toi.' };
  const cur = await notesDeLaFiche(coach.compteId, athleteId);
  if (!cur.ok) return { ok: false, message: 'Athlète introuvable.' };
  const r = await noterPourLeCoach(clientService(), coach.compteId, athleteId, ecrireNotes(effacerNote(cur.notes, indice)), coach.compteId);
  if (r.ok) revalidatePath(`/app/coach/athlete/${athleteId}`);
  return r.ok ? { ok: true, message: 'Note effacée.' } : r;
}
