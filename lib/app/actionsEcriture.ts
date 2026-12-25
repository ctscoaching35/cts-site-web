'use server';
/**
 * Les gestes de l'écriture semaine par semaine (CTS_NOLIO_CADRAGE.md, dernière section) : le coach démarre un objectif
 * dans Nolio, annule les ajustements d'une semaine (question 20) ; l'athlète ou le coach ajoute une course secondaire
 * (O2, O3). Chaque geste revérifie à qui est le plan.
 */
import { coachesEnPause } from './pauseCoaches';
import { denivelePossible, lireHeures, lireNombre, tempsPourLeMoteur } from '../temps';
import { revalidatePath } from 'next/cache';
import { API_URL } from '@/lib/plan';
import {
  annulerAjustements, appliquerLaSemaineDuLundi, arreterLaPreparation, demarrerObjectif, donnerAccordLecture, fichesDesPreparations, objectifEcrit, plansALaMain, poserCourse, prevenirCoach, rattraperLaSemaine,
  retirerAccordLecture, retirerCourseDeNolio, type Course,
} from './ecriture';
import { enregistrerConfirmation } from './confirmation';
import { coachConnecte } from './nolio';
import { messageAuCoach, soucisAuCoach } from './erreursDuCoach';
import { enTetesMoteur } from './cleMoteur';
import { moteurEstV9 } from './moteurEnLigne';
import { garderLeGpxDuPlan, lireLaTraceV9 } from './traceV9';
import { clientServeur, clientService } from './supabase';
import { estPlanDeDemonstration, REFUS_DEMONSTRATION } from './demonstrationPorte';
import { modifierLaCourseDeLObjectif } from './modifierCourseObjectif';

export type EtatGeste = { ok: boolean; message: string } | null;

// Sous le moteur v1, avant l'objectif mineur (C5) : la course de préparation ne s'ajoute pas (BROUILLON, à faire valider par le coach).
const MESSAGE_COURSE_DE_PREPARATION_FERMEE = 'Les courses de préparation reviennent avec l’objectif mineur : cette version ne les ajoute pas encore.';

// Après « Ajouter la trace », sous le moteur v1 (décision 208 du coach, 24/11/2026) : ses mots.
const MESSAGE_TRACE_AJOUTEE_V9 = 'Trace ajoutée : tes prochaines semaines tiendront compte de ses montées.';

// Le compte connecté et, s'il est coach, son compte coach.
async function qui(): Promise<{ compteId: string | null; coachId: string | null }> {
  const { data } = await (await clientServeur()).auth.getClaims();
  const coach = await coachConnecte();
  return { compteId: (data?.claims?.sub as string | undefined) ?? null, coachId: coach?.compteId ?? null };
}

export async function demarrerDansNolio(planId: string, _e: EtatGeste, formulaire: FormData): Promise<EtatGeste> {
  const { coachId } = await qui();
  const o = await objectifEcrit(planId);
  if (!coachId || !o || o.coachId !== coachId) return { ok: false, message: 'Réservé au coach de cet objectif.' };
  // Le lundi choisi (décision coach du 22/10/2026) ; vide, dès que possible.
  const choisi = String(formulaire.get('depart') ?? '').trim();
  if (choisi && !(/^\d{4}-\d{2}-\d{2}$/.test(choisi) && new Date(`${choisi}T12:00:00Z`).getUTCDay() === 1)) {
    return { ok: false, message: 'Choisis un lundi.' };
  }
  try {
    // Le coach lit la raison d'un échec ici : pas d'e-mail.
    const depart = await demarrerObjectif(planId, { prevenir: false, aPartirDu: choisi || undefined });
    revalidatePath(`/app/coach/plan/${planId}`);
    if ('prevu' in depart) {
      const le = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('fr-FR');
      if (depart.raison === 'preparation') {
        return { ok: true, message: `Programmé : sa préparation commence le lundi ${le(depart.prevu)}. Sa première semaine partira toute seule la veille, le dimanche soir, calée sur ce qu’il court alors ; d’ici là, rien ne s’écrit pour cet objectif.` };
      }
      // Sous le moteur v1, il part le lundi qui suit la course d'avant et écrit lui-même sa récupération (departCalcule, « apres_la_course »).
      if (depart.raison === 'apres_la_course') {
        return { ok: true, message: `Programmé : un objectif à la fois. Il démarrera tout seul le ${le(depart.prevu)}, le lundi après ${depart.apres}, et commencera par sa récupération.` };
      }
      return { ok: true, message: depart.raison === 'seances'
        ? `Programmé : tes séances déjà posées vont jusqu’au ${le(depart.apres)}. Sa première semaine partira toute seule la veille du lundi ${le(depart.prevu)}, le dimanche soir ; rien n’est écrasé.`
        : `Programmé : un objectif à la fois. Il démarrera tout seul le ${le(depart.prevu)}, après la récupération de ${depart.apres}.` };
    }
    return { ok: true, message: `C’est parti : la trame, les questionnaires du week-end et la semaine ${depart.numero.replace('S', '')} sont dans Nolio. La suite s’écrit chaque dimanche.` };
  } catch (e) {
    console.error(`Départ dans Nolio de ${planId} :`, e instanceof Error ? e.message : e);
    // Geste du coach seul : sous la 9.x, un message technique se lit en une phrase simple (lib/app/erreursDuCoach.ts, décision 220 du coach, 24/11/2026, suite).
    return { ok: false, message: await messageAuCoach(e instanceof Error ? e.message : 'Le départ n’a pas abouti.') };
  }
}

export async function annulerSemaine(planId: string, numero: string, _e: EtatGeste): Promise<EtatGeste> {
  const { coachId } = await qui();
  const o = await objectifEcrit(planId);
  if (!coachId || !o || o.coachId !== coachId || !/^S\d+$/.test(numero)) return { ok: false, message: 'Réservé au coach de cet objectif.' };
  try {
    await annulerAjustements(planId, numero);
    revalidatePath(`/app/coach/plan/${planId}`);
    revalidatePath('/app/coach');
    return { ok: true, message: `Semaine ${numero.replace('S', '')} réécrite sans ses ajustements, et mise à jour dans Nolio.` };
  } catch (e) {
    console.error(`Annulation ${planId} ${numero} :`, e instanceof Error ? e.message : e);
    return { ok: false, message: await messageAuCoach(e instanceof Error ? e.message : 'L’annulation n’a pas abouti.') };
  }
}

// O2, O3, CP1 : une course secondaire, vérifiée par le moteur (3, 4, 6 ou 8 semaines avant l'objectif selon sa durée ;
// à fond seulement loin de l'objectif, jamais un ultra ; une toutes les 4 semaines, deux de 3 h et plus au plus ; jamais
// plus longue que lui ; plus longue que la plus longue sortie récente, signalée). Elle compte dans les semaines écrites
// à partir du dimanche qui vient.
export async function ajouterCourse(planId: string, _e: EtatGeste, form: FormData): Promise<EtatGeste> {
  return enregistrerCourse(planId, form, null);
}

// Modifier une course de préparation à venir (décision coach du 23/10/2026, « tout modifiable ») : comme un retrait puis
// un ajout, vérifiée par le moteur sans elle ; dans Nolio, sa course et le rappel de sa fiche se reposent. Sans nouvelle
// trace, celle d'avant est gardée (gardée depuis le 23/10/2026 ; plus ancienne, elle est à redonner). Sa date peut
// rester dans la semaine en cours si elle ne change pas.
export async function modifierCourse(planId: string, ancienne: string, _e: EtatGeste, form: FormData): Promise<EtatGeste> {
  return enregistrerCourse(planId, form, ancienne);
}

// « Modifier ma course » (étape 7, lot 2a, décision du coach du 02/12/2026) : le coaché change la course de son objectif majeur, sans validation ; la suite change à la prochaine
// semaine écrite (lib/app/modifierCourseObjectif.ts, les mêmes garde-fous que le coach).
export async function modifierCourseObjectif(planId: string, _e: EtatGeste, form: FormData): Promise<EtatGeste> {
  const lire = (cle: string) => String(form.get(cle) ?? '');
  const r = await modifierLaCourseDeLObjectif(planId, {
    nom: lire('nom'), date: lire('date'), distance_km: lire('distance_km'), dplus_m: lire('dplus_m'), dmoins_m: lire('dmoins_m'),
    temps_cible: tempsPourLeMoteur(lire('chrono'), { km: lire('distance_km'), dplus: lire('dplus_m') }),
  }, await qui());
  if (r.ok) {
    revalidatePath('/app/plan');
    revalidatePath('/app');
    revalidatePath(`/app/coach/plan/${planId}`);
  }
  return { ok: r.ok, message: r.message };
}

// La trace d'une course de préparation, gardée pour la modifier ensuite.
const cheminTrace = (planId: string, date: string) => `preparations/${planId}/${date}.gpx`;

async function enregistrerCourse(planId: string, form: FormData, ancienne: string | null): Promise<EtatGeste> {
  // La démonstration de l'app (développement seulement) : rien ne s'enregistre.
  if (estPlanDeDemonstration(planId)) return { ok: false, message: REFUS_DEMONSTRATION };
  const { compteId, coachId } = await qui();
  const o = await objectifEcrit(planId);
  if (!o || !compteId || (o.compteId !== compteId && o.compteAthlete !== compteId && o.coachId !== coachId)) {
    return { ok: false, message: 'Plan introuvable.' };
  }
  // C19 (audits du 05/11/2026) : une préparation arrêtée (remboursée) n'ajoute ni ne modifie plus de course ; l'app ne
  // le propose plus, le serveur le refuse aussi. Sans la migration du 05/11/2026, la lecture échoue et rien ne change.
  const { data: arret } = await clientService().from('plans').select('arretee_le').eq('id', planId).maybeSingle()
    .then((r) => r, () => ({ data: null }));
  if ((arret as { arretee_le?: string | null } | null)?.arretee_le) {
    return { ok: false, message: 'Ta préparation est arrêtée : plus rien ne s’y ajoute.' };
  }
  const toutes = ((o.parametres.courses_secondaires as Course[] | undefined) ?? []);
  const aujourdhui = new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris' }).format(new Date());
  if (ancienne !== null && (!toutes.some((c) => c.date === ancienne) || ancienne <= aujourdhui)) {
    return { ok: false, message: 'Cette course n’est plus à venir.' };
  }
  const date = String(form.get('date') ?? '');
  const lundiProchain = new Date();
  lundiProchain.setUTCDate(lundiProchain.getUTCDate() + ((8 - lundiProchain.getUTCDay()) % 7 || 7));
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || (date < lundiProchain.toISOString().slice(0, 10) && date !== ancienne)) {
    return { ok: false, message: 'Ta course doit tomber à partir de lundi prochain : la semaine en cours est déjà préparée.' };
  }
  // PO3 : le chrono visé (« 2h15 », « 2:15 », « 135 min ») ; il règle les jours autour de la course et sa fiche.
  const temps_h = lireHeures(String(form.get('chrono') ?? ''), { km: String(form.get('distance_km') ?? ''), dplus: String(form.get('dplus_m') ?? '') });
  // Trail ou route (décision coach du 23/10/2026) : sur route, ni dénivelé ni trace.
  const route = form.get('discipline') === 'route';
  const course = {
    nom: String(form.get('nom') ?? '').trim().slice(0, 80) || 'Course de préparation', date,
    distance_km: lireNombre(form.get('distance_km')) ?? NaN,
    dplus_m: route ? 0 : lireNombre(form.get('dplus_m')) ?? (String(form.get('dplus_m') ?? '').trim() ? NaN : 0),
    discipline: route ? 'route' as const : 'trail' as const,
    // En gestion ou à fond (CP1, décision coach du 01/11/2026) : la récupération et ce que le moteur accepte en dépendent.
    mode: form.get('mode') === 'a_fond' ? 'a_fond' as const : 'gestion' as const,
    ...(temps_h !== null ? { temps_h, chrono: `${Math.floor(temps_h)}h${String(Math.round((temps_h % 1) * 60)).padStart(2, '0')}` } : {}),
  };
  if (!(course.distance_km > 0 && course.distance_km <= 200) || !(course.dplus_m >= 0) || !denivelePossible(course.distance_km, course.dplus_m) || course.dplus_m > 15000) {
    return { ok: false, message: o.coache ? 'Je ne comprends pas la distance ou le dénivelé.' : 'La distance ou le dénivelé ne sont pas valides.' };
  }
  if (temps_h === null || temps_h < 0.25 || temps_h > 48) return { ok: false, message: o.coache ? 'Je ne comprends pas le chrono visé : par exemple 2h15.' : 'Le chrono visé n’est pas valide : par exemple 2h15.' };
  // Modifiée, elle se vérifie sans elle-même (la règle d'une course toutes les 4 semaines).
  const autres = toutes.filter((c) => c.date !== ancienne);
  const parametres = { ...o.parametres, courses_secondaires: autres };
  // SOUS LE MOTEUR v1 (9.x ; décision du coach du 25/11/2026, C5) : /v1/course-secondaire n'existe plus et la v1 ne refuse rien (« aucune porte, aucun refus : la course est toujours écrite ») ; la course
  // se garde avec les paramètres du plan et part au moteur en `courses_mineures` (sa date, son nom, sa durée = son chrono visé : lib/app/moteurV9.ts, coursesMineuresDe). D'un coaché seulement : un
  // acheteur n'a pas de course de préparation. Seule garde du site : la course tombe avant l'objectif (la phrase dit quoi faire, comme les messages de saisie de la décision 236).
  const v9 = await moteurEstV9();
  if (v9 && !o.coache) return { ok: false, message: MESSAGE_COURSE_DE_PREPARATION_FERMEE };
  if (v9 && date >= o.plan.course.date) return { ok: false, message: 'Choisis une date avant celle de ton objectif.' };
  let verdict: { ok?: boolean; message?: string | null } | null = { ok: true, message: null };
  if (!v9) {
    const reelles = Object.values(((o.etat ?? {}) as { sl_reelles?: Record<string, number> }).sl_reelles ?? {});
    const r = await fetch(`${API_URL}/v1/course-secondaire`, {
      method: 'POST', headers: enTetesMoteur({ 'Content-Type': 'application/json' }), cache: 'no-store',
      body: JSON.stringify({ parametres, course, sl_30j_min: reelles.length ? Math.max(...reelles.slice(-4)) : null }),
    });
    verdict = await r.json().catch(() => null) as { ok?: boolean; message?: string | null } | null;
    if (!r.ok || !verdict) return { ok: false, message: verdict?.message ?? 'Le service ne répond pas : réessaie dans un moment.' };
    if (!verdict.ok) return { ok: false, message: verdict.message ?? 'Cette course ne peut pas s’ajouter au plan.' };
  }
  if (!verdict) return { ok: false, message: 'Le service ne répond pas : réessaie dans un moment.' };
  // Modifiée : l'ancienne quitte Nolio (sa course et le rappel de sa fiche, encore à venir).
  const soucis = ancienne === null ? [] : await retirerCourseDeNolio(o, ancienne).catch((e) => [e instanceof Error ? e.message : String(e)]);
  if (soucis.length) console.error(`Course du ${ancienne} (${planId}) : restée dans Nolio — ${soucis.join(' ; ')}`);
  const service = clientService();
  // Sous la 9.x, la trame gardée se refait avec la course (la semaine de la course et celle d'après changent de gabarit).
  await service.from('plans').update({ parametres: { ...o.parametres, courses_secondaires: [...autres, course] }, ...(v9 ? { trame: null } : {}) }).eq('id', planId);
  // PO3 : sa fiche de course, sans plan, avec sa trace si elle est donnée, ou celle d'avant ; gardée par sa date (après
  // la migration du 19/10/2026 : sans elle, la course s'ajoute sans fiche).
  const gpx = form.get('gpx');
  const traceDonnee = !route && gpx instanceof File && gpx.size > 0 && gpx.size < 15_000_000;
  const gardee = !route && !traceDonnee && ancienne !== null
    ? (await service.storage.from('plans-pdf').download(cheminTrace(planId, ancienne))).data : null;
  const trace = traceDonnee ? gpx : gardee;
  const envoi = new FormData();
  envoi.set('corps', JSON.stringify({ parametres: o.parametres, course }));
  if (trace) envoi.set('gpx', new File([trace], 'trace.gpx', { type: 'application/gpx+xml' }));
  const rf = await fetch(`${API_URL}/v1/fiche-course`, { method: 'POST', body: envoi, cache: 'no-store', headers: enTetesMoteur() }).catch(() => null);
  const fiche = rf?.ok ? await rf.json().catch(() => null) as { trace?: boolean } | null : null;
  let ficheGardee = false;
  let traceAvant = false;
  const { data: fp, error } = await service.from('plans').select('fiches_preparation').eq('id', planId).maybeSingle();
  if (!error) {
    const avant = { ...((fp as { fiches_preparation?: Record<string, { trace?: boolean }> } | null)?.fiches_preparation ?? {}) };
    traceAvant = ancienne !== null && Boolean(avant[ancienne]?.trace);
    if (ancienne !== null) delete avant[ancienne];
    if (fiche) ficheGardee = !(await service.from('plans').update({ fiches_preparation: { ...avant, [date]: fiche } }).eq('id', planId)).error;
    else if (ancienne !== null) await service.from('plans').update({ fiches_preparation: avant }).eq('id', planId);
  }
  // Sa trace, gardée à sa date ; celle d'une autre date, ou d'une course passée sur route, s'en va.
  if (trace && fiche?.trace) {
    await service.storage.from('plans-pdf').upload(cheminTrace(planId, date), trace, { contentType: 'application/gpx+xml', upsert: true })
      .catch(() => null);
  }
  if (ancienne !== null && (ancienne !== date || route)) await service.storage.from('plans-pdf').remove([cheminTrace(planId, ancienne)]).catch(() => null);
  // OM3 : la course dans le calendrier Nolio, si l'objectif y est déjà ; sinon elle part au démarrage. Relu après le
  // retrait de l'ancienne, pour que sa course et sa fiche se reposent.
  const { data: depart } = await clientService().from('plans').select('demarre_le').eq('id', planId).maybeSingle();
  // Un athlète programmé à la main (décision coach du 20/10/2026) : rien ne s'écrit dans son Nolio.
  if (depart?.demarre_le && !(await plansALaMain()).has(planId)) {
    const relu = (ancienne === null ? o : await objectifEcrit(planId)) ?? o;
    await poserCourse(relu, course, false).catch((e) => console.error(`Course de ${planId} non posée dans Nolio :`, e instanceof Error ? e.message : e));
    // PO4 : sa fiche en note Nolio une semaine avant, avec son lien privé, si cette semaine est déjà dans Nolio ; sinon
    // elle part avec sa semaine (une semaine à la fois, décision coach du 23/10/2026).
    if (ficheGardee) await fichesDesPreparations(relu);
  }
  revalidatePath('/app/plan');
  revalidatePath(`/app/coach/plan/${planId}`);
  // B-AT-21 et B-AT-22 (audit du 03/11/2026) : une course ajoutée ou modifiée par le coaché prévient son coach tout de
  // suite (avant, il l'apprenait à J-14 par « À regarder ») ; programmé à la main, rien ne s'ajuste tout seul.
  const aLaMain = (await plansALaMain()).has(planId);
  if (o.coache && !coachId) {
    await prevenirCoach(`Course de préparation ${ancienne !== null ? 'modifiée' : 'ajoutée'} : ${course.nom}`,
      `Ton athlète ${ancienne !== null ? 'a modifié' : 'a ajouté'} une course de préparation à son objectif « ${o.plan.course.nom} » : `
      + `${course.nom}, le ${date}, ${course.distance_km} km${course.dplus_m ? `, ${course.dplus_m} m D+` : ''}, ${course.mode === 'a_fond' ? 'à fond' : 'en gestion'}.`
      + (aLaMain ? ' Tu le programmes à la main : adapte ses semaines autour d’elle.' : v9 ? ' Ses prochaines semaines s’ajustent autour d’elle.' : ' Ses semaines s’ajustent autour d’elle dans le moteur.'),
      o.coachId).catch(() => null);
  }
  // Le coach, coaching en pause : aucune semaine ne s'ajuste, et le plan généré ne lit pas ces courses.
  if (coachesEnPause() && o.coache && coachId === o.coachId) {
    return { ok: true, message: `Course ${ancienne !== null ? 'modifiée' : 'ajoutée'}. Le plan généré n’en tient pas compte : retouche-le dans Nolio.` };
  }
  if (aLaMain) {
    return { ok: true, message: `Course ${ancienne !== null ? 'modifiée' : 'ajoutée'} : ton coach en est prévenu, il adapte tes semaines autour d’elle.` };
  }
  const surLaFiche = !ficheGardee ? '' : traceDonnee && !fiche?.trace
    ? (o.coache ? ' Sa fiche de course est prête, mais je n’ai pas pu utiliser sa trace : le profil reste schématique.'
      : ' Sa fiche de course est prête, mais sa trace n’a pas pu être utilisée : le profil reste schématique.')
    : !trace && traceAvant
    ? ' Sa fiche de course est refaite, mais sa trace d’avant n’était pas gardée : redonne-la pour retrouver son profil.'
    : ancienne !== null ? ' Sa fiche de course est refaite, ici et une semaine avant dans Nolio.'
    : ' Sa fiche de course est prête, ici et une semaine avant dans Nolio.';
  const nolio = soucis.length ? ' Dans Nolio, l’ancienne n’a pas pu partir : retire-la à la main.' : '';
  return { ok: true, message: ancienne !== null
    ? `${o.coache ? 'Course modifiée : j’ajuste les jours autour d’elle dans tes prochaines semaines.' : 'Course modifiée : les jours autour d’elle sont ajustés dans tes prochaines semaines.'}${verdict.message ? ` ${verdict.message}` : ''}${surLaFiche}${nolio}`
    : `${o.coache ? 'Course ajoutée : j’ajuste les jours autour d’elle dans tes semaines.' : 'Course ajoutée : les jours autour d’elle sont ajustés dans tes semaines.'}${verdict.message ? ` ${verdict.message}` : ''}${surLaFiche}` };
}

// LA TRACE DE L'OBJECTIF, DONNÉE APRÈS L'ACHAT (Q11, décision coach du 05/11/2026 au soir, « A ») : facultative à
// l'achat, elle s'ajoute ensuite depuis la fiche de course, avec le même champ que pour une course de préparation. Le
// moteur en tire le profil, les tronçons, ses déterminants mécaniques et ses secteurs clés (POST /v1/fiche-course, rien
// n'y est conservé) ; ils remplacent ceux du plan (plans.donnees), et le D- lu sur la trace. La préparation déjà écrite
// ne change pas (ni les paramètres, ni la trame, sauf sous la 9.x : le profil de la trace s'y ajoute, ci-dessous) ; les données refaites chaque nuit (POST /v1/donnees) gardent ce profil.
// La trace est gardée (objectifs/<plan>.gpx), comme celle d'une course de préparation.
export async function ajouterTraceObjectif(planId: string, _e: EtatGeste, form: FormData): Promise<EtatGeste> {
  if (estPlanDeDemonstration(planId)) return { ok: false, message: REFUS_DEMONSTRATION };
  const { compteId, coachId } = await qui();
  const o = await objectifEcrit(planId);
  if (!o || !compteId || (o.compteId !== compteId && o.compteAthlete !== compteId && o.coachId !== coachId)) {
    return { ok: false, message: 'Plan introuvable.' };
  }
  const gpx = form.get('gpx');
  if (!(gpx instanceof File) || gpx.size === 0) return { ok: false, message: 'Choisis le fichier .gpx de ta course.' };
  if (gpx.size >= 4_000_000) return { ok: false, message: 'Cette trace est trop lourde : 4 Mo au plus.' };
  const { course } = o.plan;
  const envoi = new FormData();
  envoi.set('corps', JSON.stringify({ parametres: o.parametres, course: {
    nom: course.nom, date: course.date, distance_km: course.distance_km, dplus_m: course.dplus_m,
    ...(o.tempsH > 0 ? { temps_h: o.tempsH } : {}),
  } }));
  envoi.set('gpx', new File([gpx], 'trace.gpx', { type: 'application/gpx+xml' }));
  type FicheLue = { trace?: boolean; profil?: Record<string, unknown>; ta_course?: { lignes?: [string, string][] };
    determinants?: { mecanique?: unknown; secteurs_cles?: unknown } };
  const r = await fetch(`${API_URL}/v1/fiche-course`, { method: 'POST', body: envoi, cache: 'no-store', headers: enTetesMoteur() }).catch(() => null);
  const fiche = r?.ok ? await r.json().catch(() => null) as FicheLue | null : null;
  if (!fiche) return { ok: false, message: 'Le service ne répond pas : réessaie dans un moment.' };
  // Validé par le coach le 05/11/2026 (1A ; les deux messages).
  if (!fiche.trace || !fiche.profil) {
    return { ok: false, message: o.coache ? 'Je n’ai pas pu utiliser ta trace : exporte-la de nouveau depuis le site de la course, avec son altitude.' : 'Ta trace n’a pas pu être utilisée : exporte-la de nouveau depuis le site de la course, avec son altitude.' };
  }
  const service = clientService();
  const { data: ligne, error } = await service.from('plans').select('donnees').eq('id', planId).maybeSingle();
  const donnees = (ligne?.donnees ?? null) as Record<string, unknown> | null;
  if (error || !donnees) return { ok: false, message: 'L’enregistrement n’a pas abouti. Réessaie dans un moment.' };
  const determinants = (donnees.determinants ?? {}) as Record<string, unknown>;
  const taCourse = (donnees.ta_course ?? {}) as { lignes?: [string, string][] };
  const dMoins = fiche.ta_course?.lignes?.find(([cle, v]) => cle === 'D-' && !/hypoth/i.test(v));
  const maj = {
    ...donnees,
    profil: fiche.profil,
    determinants: { ...determinants, mecanique: fiche.determinants?.mecanique ?? determinants.mecanique ?? null,
      secteurs_cles: fiche.determinants?.secteurs_cles ?? null, sans_trace: null },
    ...(dMoins && taCourse.lignes ? { ta_course: { ...taCourse, lignes: taCourse.lignes.map(([cle, v]) => (cle === 'D-' ? dMoins : [cle, v])) } } : {}),
  };
  if ((await service.from('plans').update({ donnees: maj }).eq('id', planId)).error) {
    return { ok: false, message: 'L’enregistrement n’a pas abouti. Réessaie dans un moment.' };
  }
  await service.storage.from('plans-pdf').upload(`objectifs/${planId}.gpx`, gpx, { contentType: 'application/gpx+xml', upsert: true })
    .catch(() => null);
  // SOUS LE MOTEUR v1 (9.x ; décision du coach, règles 2 et 9 : le profil de la course choisit la forme en côte au spécifique) : la trace passe aussi par POST /v1/trace et son
  // profil s'ajoute aux paramètres du plan (`champs.gpx`) ; rien d'autre n'y change, la semaine suivante le lit. C'est aussi ainsi que le coach redonne la trace d'un plan venu de
  // la 8.x. Un profil que le moteur ne rend pas n'empêche rien : la fiche est faite, le moteur se replie sur la classe de la course. Sous la 8.x, rien de plus.
  let profilGarde = false;
  if (await moteurEstV9()) {
    const profil = await lireLaTraceV9(gpx);
    profilGarde = Boolean(profil) && (await garderLeGpxDuPlan(planId, profil!));
    if (!profilGarde) console.error(`Trace de ${planId} : le profil du moteur v1 n’a pas été gardé avec le plan.`);
  }
  revalidatePath('/app/plan/course');
  revalidatePath('/app/plan');
  // Décision 208 du coach (24/11/2026), sous la 9.x : la trace ajoutée compte pour les semaines qui viennent. Profil non gardé, ou 8.x : le message d'avant, vrai (rien ne change).
  if (profilGarde) return { ok: true, message: MESSAGE_TRACE_AJOUTEE_V9 };
  return { ok: true, message: 'C’est fait : le profil et les tronçons de ta course sont dans ta fiche. Ta préparation, elle, ne change pas.' };
}

// Retirer une course de préparation à venir (décision coach du 20/10/2026 : l'athlète la retire seul, comme il l'ajoute ;
// son coach le peut aussi) : elle quitte les paramètres et sa fiche part ; dans Nolio, sa course et le rappel de sa fiche
// s'ils sont encore à venir. Les semaines déjà écrites gardent leurs jours ajustés ; les suivantes s'écrivent sans elle.
export async function retirerCourse(planId: string, date: string, _e: EtatGeste): Promise<EtatGeste> {
  if (estPlanDeDemonstration(planId)) return { ok: false, message: REFUS_DEMONSTRATION };
  const { compteId, coachId } = await qui();
  const o = await objectifEcrit(planId);
  if (!o || !compteId || (o.compteId !== compteId && o.compteAthlete !== compteId && o.coachId !== coachId)) {
    return { ok: false, message: 'Plan introuvable.' };
  }
  const courses = ((o.parametres.courses_secondaires as { date: string }[] | undefined) ?? []);
  const aujourdhui = new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris' }).format(new Date());
  if (!courses.some((c) => c.date === date) || date <= aujourdhui) return { ok: false, message: 'Cette course n’est plus à venir.' };
  const soucis = await retirerCourseDeNolio(o, date).catch((e) => [e instanceof Error ? e.message : String(e)]);
  if (soucis.length) console.error(`Course du ${date} (${planId}) : restée dans Nolio — ${soucis.join(' ; ')}`);
  const service = clientService();
  await service.from('plans').update({ parametres: { ...o.parametres, courses_secondaires: courses.filter((c) => c.date !== date) }, ...((await moteurEstV9()) ? { trame: null } : {}) }).eq('id', planId);
  const { data: fp, error } = await service.from('plans').select('fiches_preparation').eq('id', planId).maybeSingle();
  if (!error) {
    const fiches = { ...((fp as { fiches_preparation?: Record<string, unknown> } | null)?.fiches_preparation ?? {}) };
    delete fiches[date];
    await service.from('plans').update({ fiches_preparation: fiches }).eq('id', planId);
  }
  await service.storage.from('plans-pdf').remove([cheminTrace(planId, date)]).catch(() => null);
  revalidatePath('/app/plan');
  revalidatePath(`/app/coach/plan/${planId}`);
  // B-AT-22 : retirée par le coaché, son coach le sait tout de suite.
  if (o.coache && !coachId) {
    const nom = (courses.find((c) => c.date === date) as { nom?: string } | undefined)?.nom ?? 'sa course de préparation';
    await prevenirCoach(`Course de préparation retirée : ${nom}`,
      `Ton athlète a retiré ${nom}, prévue le ${date}, de son objectif « ${o.plan.course.nom} ».`, o.coachId).catch(() => null);
  }
  return { ok: true, message: soucis.length
    ? 'Course retirée de ta préparation. Dans Nolio, elle n’a pas pu partir : retire-la à la main.'
    : o.coache ? 'Course retirée : je prépare tes prochaines semaines sans elle.' : 'Course retirée : tes prochaines semaines sont préparées sans elle.' };
}

// « 2h15 », « 2h », « 2:15 », « 135 min », « 2,5 » : des heures ; null illisible.
// T5 : l'acheteur retire son accord de lecture, depuis son Compte.
// « Réessayer » sur une semaine pas partie dans Nolio : réservé au coach de cet objectif.
export async function reessayerLaSemaine(planId: string, _e: EtatGeste): Promise<EtatGeste> {
  const { coachId } = await qui();
  const o = await objectifEcrit(planId);
  if (!coachId || !o || o.coachId !== coachId) return { ok: false, message: 'Réservé au coach de cet objectif.' };
  try {
    const numero = await rattraperLaSemaine(planId);
    revalidatePath('/app/coach');
    return { ok: true, message: `C’est fait : sa semaine ${numero.replace('S', '')} est dans Nolio.` };
  } catch (e) {
    console.error(`Semaine de ${planId} :`, e instanceof Error ? e.message : e);
    return { ok: false, message: await messageAuCoach(e instanceof Error ? e.message : 'La semaine n’est pas partie : réessaie dans un moment.') };
  }
}

// La passe du lundi n'a pas réécrit la semaine (le coach l'avait retouchée dans Nolio) : « Appliquer ce qu'elle aurait écrit »,
// sur la page de l'athlète (lot 0 du 16/11/2026). Un geste du coach quand il le veut, jamais un clic de chaque semaine.
export async function appliquerLaSemaineDuLundiGeste(planId: string, numero: string, _e: EtatGeste): Promise<EtatGeste> {
  const { coachId } = await qui();
  const o = await objectifEcrit(planId);
  if (!coachId || !o || o.coachId !== coachId || !/^S\d+$/.test(numero)) return { ok: false, message: 'Réservé au coach de cet objectif.' };
  try {
    await appliquerLaSemaineDuLundi(planId, numero);
    revalidatePath('/app/coach');
    revalidatePath(`/app/coach/plan/${planId}`);
    return { ok: true, message: `Semaine ${numero.replace('S', '')} réécrite comme la passe du lundi l’aurait écrite.` };
  } catch (e) {
    console.error(`Semaine du lundi de ${planId} ${numero} :`, e instanceof Error ? e.message : e);
    return { ok: false, message: await messageAuCoach(e instanceof Error ? e.message : 'La semaine n’a pas été réécrite : réessaie dans un moment.') };
  }
}

export async function donnerMonAccord(planId: string, _e: EtatGeste): Promise<EtatGeste> {
  if (estPlanDeDemonstration(planId)) return { ok: false, message: REFUS_DEMONSTRATION };
  const { compteId } = await qui();
  const o = await objectifEcrit(planId);
  if (!o || !compteId || o.compteId !== compteId || o.coache) return { ok: false, message: 'Plan introuvable.' };
  try {
    await donnerAccordLecture(planId);
    revalidatePath('/app');
    revalidatePath('/app/compte');
    return { ok: true, message: 'C’est fait : l’app lit maintenant tes séances faites, ton RPE, ton ressenti et ton Hooper. Le questionnaire Hooper s’ajoute dans Nolio à partir de dimanche.' };
  } catch (e) {
    console.error(`Accord de ${planId} :`, e instanceof Error ? e.message : e);
    return { ok: false, message: 'L’accord n’a pas abouti : réessaie dans un moment.' };
  }
}

export async function retirerMonAccord(planId: string, _e: EtatGeste): Promise<EtatGeste> {
  if (estPlanDeDemonstration(planId)) return { ok: false, message: REFUS_DEMONSTRATION };
  const { compteId } = await qui();
  const o = await objectifEcrit(planId);
  if (!o || !compteId || o.compteId !== compteId || o.coache) return { ok: false, message: 'Plan introuvable.' };
  try {
    await retirerAccordLecture(planId);
    revalidatePath('/app');
    revalidatePath('/app/compte');
    return { ok: true, message: 'C’est fait : l’app ne lit plus ton RPE, ton ressenti, ton Hooper ni tes séances test, et ce qu’elle en avait gardé est effacé. Tes repères restent dans « Tes zones », où tu peux les effacer.' };
  } catch (e) {
    console.error(`Retrait de l'accord ${planId} :`, e instanceof Error ? e.message : e);
    return { ok: false, message: 'Le retrait n’a pas abouti : réessaie dans un moment.' };
  }
}

// LA CONFIRMATION DE CHARGE (décision coach du 04/11/2026 au soir, « A » ; lib/app/confirmation.ts) : la réponse de
// l'acheteur sur la carte de son accueil, « Oui » ou sa charge corrigée. Son plan à lui seulement.
export async function confirmerMaCharge(planId: string, _e: EtatGeste, form: FormData): Promise<EtatGeste> {
  if (estPlanDeDemonstration(planId)) return { ok: false, message: REFUS_DEMONSTRATION };
  const { compteId } = await qui();
  const o = await objectifEcrit(planId);
  if (!o || !compteId || o.compteId !== compteId || o.coache) return { ok: false, message: 'Plan introuvable.' };
  const lu = (cle: string) => String(form.get(cle) ?? '').trim().slice(0, 40);
  const charge = form.get('reponse') === 'oui' ? null : {
    volume_hebdo_actuel: lu('volume_hebdo_actuel'), sortie_longue_actuelle: lu('sortie_longue_actuelle'),
  };
  try {
    const r = await enregistrerConfirmation(planId, charge);
    if (r.ok) revalidatePath('/app');
    return r;
  } catch (e) {
    console.error(`Confirmation de ${planId} :`, e instanceof Error ? e.message : e);
    return { ok: false, message: 'Ta réponse n’a pas pu être enregistrée : réessaie dans un moment.' };
  }
}

// E3 (audits du 05/11/2026, lot 1) : « Arrêter cette préparation (remboursée) », dans Chiffres › Plans ; réservé à un
// coach. Le remboursement reste fait dans Stripe (docs/retractation.md).
export async function arreterPreparationRemboursee(planId: string, _e: EtatGeste): Promise<EtatGeste> {
  const { coachId } = await qui();
  if (!coachId) return { ok: false, message: 'Réservé au coach.' };
  try {
    const soucis = await soucisAuCoach(await arreterLaPreparation(planId));
    revalidatePath('/app/coach/chiffres');
    return { ok: true, message: soucis.length
      ? `Arrêtée : plus d’invitation ni de séance écrite. Dans Nolio, à finir à la main : ${soucis.join(' ; ')}`
      : 'Arrêtée : plus d’invitation ni de séance écrite, ce qui était à venir a quitté son Nolio, et il a quitté ton équipe s’il n’y était que pour elle. Le remboursement se fait dans Stripe.' };
  } catch (e) {
    console.error(`Arrêt de la préparation ${planId} :`, e instanceof Error ? e.message : e);
    return { ok: false, message: await messageAuCoach(e instanceof Error ? e.message : 'L’arrêt n’a pas abouti : réessaie dans un moment.') };
  }
}
