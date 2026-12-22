/**
 * LES CORRECTIONS DU MOTEUR DANS LES PLANS DE COACHING DÉJÀ ENVOYÉS (772, 773) : le dimanche matin (app/api/plans/corrections), et au
 * clic du coach (lib/app/actionsPlanCoaching.ts), quand la version du moteur a changé depuis l'écriture du plan. Le plan est rejoué avec le
 * même questionnaire et le même jour d'écriture ; ce qui part dans Nolio se décide dans planCoachingCorrectionsPur.ts (la règle y est écrite) :
 * à partir du lundi qui suit, jamais sur une retouche, JAMAIS un DELETE, jamais un déplacement. Chaque écriture est notée aussitôt : un quota
 * arrête proprement, le passage suivant reprend. Le coach reçoit un e-mail.
 *
 * LE QUESTIONNAIRE D'UN PLAN D'AVANT (qui ne l'a pas gardé) ne se prend que PROUVÉ : tant que le moteur est à la version du plan, on le rebâtit du
 * dossier du jour, on rejoue, et il n'est gardé que si les semaines rejouées sont celles gardées (rien n'est écrit dans Nolio). Moteur changé sans
 * questionnaire prouvé : rien n'est écrit, le dossier d'aujourd'hui ne sert jamais à corriger.
 */
import { jourParis } from '@/lib/apercu';
import { compteDuCoach, prevenirCoach } from './ecriture';
import { appelNolio, listeNolio, moiNolio, refusNolio } from './nolio';
import { courseDeLObjectif, objectifDuCoach } from './planCoaching';
import { basesDesSeances, canonique, decider, lundiSuivant, type DansNolio, type Decisions, type Vue } from './planCoachingCorrectionsPur';
import type { DonneesCoaching } from './planCoachingDonnees';
import { CADRE_COACHING } from './planCoachingEnvoi';
import { estUnRefus, genererPlanDeCoaching, questionnaireDeCoaching, versionDuMoteur } from './planCoachingMoteur';
import { garderLePlanDeCoaching, lirePlanDeCoaching, plansDeCoachingEnvoyes } from './planCoachingStockage';
import {
  CHEMINS, elementCourse, empreinteDeCibles, empreinteDeTexte, garderLesPoses, lireLesPoses, poser, prendreLeVerrou, rendreLeVerrou, requete,
  type Element, type Pose, type PlanVendu, type SemaineVendue,
} from './planVenduEnvoi';
import { monterRenfo } from './renfoNolio';
import { clientService } from './supabase';
import { envoyerAvecRepli } from './trameNolio';

export const BUDGET_CORRECTIONS_MS = 220_000;

export type Bilan = {
  plan: string; quoi: 'à jour' | 'corrigé' | 'à reprendre' | 'refus du moteur' | 'sans questionnaire' | 'rien à faire' | 'en échec'; message: string;
  corrigees: number; posees: number; laissees: number;
};

// Une date dite au coach.
const dit = (iso: string) => new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' })
  .format(new Date(`${iso}T12:00:00Z`)).replace(/ 1 /, ' 1er ');
const POURQUOI_LAISSEE: Record<Decisions['laissees'][number]['raison'], string> = {
  retouchee: 'modifiée ou déplacée par toi', supprimee: 'absente de Nolio (supprimée ou sortie de la période) : pas reposée',
  improuvable: 'le site ne peut pas prouver qu’elle est intacte', disparue: 'la nouvelle version ne l’écrit plus : elle reste, rien n’est supprimé',
  nouvelle: 'nouvelle dans la version du moteur : pas ajoutée', refusee: 'refusée par Nolio à l’envoi : pas reposée, tu as touché sa semaine',
  incertaine: 'son envoi est resté sans réponse et je ne la retrouve pas : vérifie dans Nolio, elle n’est pas reposée',
};

class Stop extends Error {}

/** Le nom du coaché, pour l'e-mail ; jamais un identifiant de plan. */
async function nomDuCoache(athleteId: string): Promise<string> {
  const { data } = await clientService().from('athletes_coaches').select('nom').eq('id', athleteId).maybeSingle();
  return String(data?.nom ?? '').trim() || 'un coaché';
}

/** Un plan. `coachId` null : le passage du dimanche (le coach de l'objectif). */
export async function corrigerUnPlan({ planId, coachId = null, aujourdhui = jourParis(), version, budgetMs = BUDGET_CORRECTIONS_MS }:
  { planId: string; coachId?: string | null; aujourdhui?: string; version?: string; budgetMs?: number }): Promise<Bilan> {
  const debut = Date.now();
  const bilan = (quoi: Bilan['quoi'], message: string, plus: Partial<Bilan> = {}): Bilan =>
    ({ plan: planId, quoi, message, corrigees: 0, posees: 0, laissees: 0, ...plus });
  const { data: lien } = await clientService().from('coaching').select('coach_id').eq('plan_id', planId).maybeSingle();
  const coach = (coachId ?? lien?.coach_id ?? null) as string | null;
  const acces = await objectifDuCoach(planId, coach);
  if ('erreur' in acces) return bilan('rien à faire', acces.erreur);
  const garde = await lirePlanDeCoaching(planId);
  if (!garde?.envoi?.etat) return bilan('rien à faire', 'Ce plan n’est pas parti dans Nolio.');
  const enLigne = version ?? await versionDuMoteur();
  if (!garde.version_moteur) return bilan('rien à faire', 'La version du moteur de ce plan n’est pas connue : rien n’est touché.');
  const prevenir = async (sujet: (nom: string) => string, lignes: (nom: string) => string[]) => {
    const nom = await nomDuCoache(acces.athleteId);
    await prevenirCoach(sujet(nom), lignes(nom).join('\n'), coach);
  };

  // Un plan sans questionnaire : il se prend ici, prouvé, tant que la version est la sienne ; sinon plus jamais.
  if (!garde.questionnaire) {
    const nonProuve = async (quoi: Bilan['quoi'], raison: string) => {
      await prevenir((nom) => `Plan de ${nom} : questionnaire non enregistré`, (nom) => [`Coaché : ${nom}.`, raison, 'Rien n’a été écrit dans Nolio.']);
      return bilan(quoi, `${raison} Rien n’a été écrit dans Nolio.`);
    };
    if (garde.version_moteur !== enLigne) {
      return nonProuve('sans questionnaire', `Le moteur est passé de ${garde.version_moteur} à ${enLigne} et le questionnaire de ce plan n’a pas été gardé : `
        + 'les corrections ne peuvent pas être reportées sans risque. Retouche ce plan à la main, dans Nolio.');
    }
    const { questionnaire } = questionnaireDeCoaching({ profil: acces.profil, course: courseDeLObjectif(acces.plan), saisie: (garde.saisie ?? {}) as Record<string, never> });
    const rejoue = await genererPlanDeCoaching(questionnaire, String(garde.genere_le ?? ''));
    if (estUnRefus(rejoue)) return nonProuve('refus du moteur', `Le moteur refuse de rejouer le plan : ${rejoue.texte}`);
    if (rejoue.version !== garde.version_moteur || canonique((rejoue.plan as { semaines?: unknown }).semaines) !== canonique(garde.semaines)) {
      return nonProuve('sans questionnaire', 'Le profil ou l’objectif d’aujourd’hui ne redonne pas le plan envoyé (l’un d’eux a changé depuis) : rien n’est gardé. '
        + 'Au prochain changement du moteur, ce plan ne recevra pas ses corrections.');
    }
    const actuel = (await lirePlanDeCoaching(planId))!;
    const g = await garderLePlanDeCoaching(planId, { ...actuel, questionnaire });
    if (!g.ok) throw new Error(g.message);
    await prevenir((nom) => `Plan de ${nom} : questionnaire enregistré`, (nom) => [`Coaché : ${nom}.`,
      'Le plan rejoué est identique à celui envoyé : son questionnaire est gardé. Les prochaines corrections du moteur pourront être reportées.', 'Rien n’a été écrit dans Nolio.']);
    return bilan('à jour', 'Le moteur n’a pas changé depuis ce plan. Son questionnaire est maintenant enregistré : les prochaines corrections pourront être reportées.');
  }
  if (garde.version_moteur === enLigne) return bilan('à jour', 'Le moteur n’a pas changé depuis ce plan : rien à reporter.');

  const ligne = await CADRE_COACHING.lire(planId);
  if (!ligne || !ligne.nolio_athlete_id) return bilan('rien à faire', 'Ce coaché n’est pas dans ton équipe Nolio.');
  const lundi = lundiSuivant(aujourdhui);
  if (ligne.course_date < lundi) return bilan('rien à faire', 'La course arrive cette semaine ou est passée : plus rien à reporter.');
  const nom = await nomDuCoache(acces.athleteId);
  const refuser = async (raison: string) => {
    await prevenir(() => `Plan de ${nom} : corrections du moteur non reportées`, () => [`Coaché : ${nom}.`, raison, 'Rien n’a été écrit dans Nolio.']);
    return bilan('refus du moteur', `${raison} Rien n’a été écrit dans Nolio.`);
  };

  // Le même questionnaire et le même jour d'écriture : avec la date du jour, le moteur répondrait « départ passé ».
  const r = await genererPlanDeCoaching(garde.questionnaire, String(garde.genere_le ?? ''));
  if (estUnRefus(r)) return refuser(`Le moteur refuse de réécrire le plan : ${r.texte}`);
  const neuf = r.plan as unknown as { date_debut: string; semaines: SemaineVendue[]; course?: Record<string, unknown> };
  const anciennes = garde.semaines as SemaineVendue[];
  const memeCourse = (['date', 'distance_km', 'dplus_m'] as const).every((k) => String((garde.course as Record<string, unknown>)?.[k] ?? '') === String(neuf.course?.[k] ?? ''));
  const datesAvant = basesDesSeances(anciennes);
  const memeTrame = [...basesDesSeances(neuf.semaines)].every(([id, b]) => !datesAvant.has(id)
    || String(datesAvant.get(id)!.nolio.date_start).slice(0, 10) === String(b.nolio.date_start).slice(0, 10));
  if (!memeCourse || !memeTrame || neuf.date_debut !== garde.date_debut) return refuser('Le plan rejoué ne se superpose plus à celui qui est dans Nolio (course, départ ou dates différents).');

  const verrou = (await compteDuCoach()) ?? coach!;
  if (!await prendreLeVerrou(planId, verrou)) return bilan('rien à faire', 'Un envoi est déjà en cours pour ce plan : attends sa fin.');
  const faites: { date: string; nom: string }[] = [];
  const ajoutees: { date: string; nom: string }[] = [];
  const reposees: { date: string; nom: string }[] = [];
  const refus: string[] = [];
  let decisions: Decisions | null = null;
  let arret = '';
  try {
    const usr = ligne.nolio_athlete_id;
    const d = { usr, moi: (await moiNolio()).id === usr };
    const params = new URLSearchParams({ date_from: lundi, date_to: ligne.course_date });
    if (!d.moi) params.set('athlete', usr);
    // Une lecture qui échoue arrête tout : sans elle, rien ne se prouve.
    const dansNolio: DansNolio = {
      seances: await listeNolio<Vue>(`planned/trainings/?${params}&with_revision=true`),
      notes: await listeNolio<Vue>(`planned/notes/?${params}`),
      courses: await listeNolio<Vue>(`planned/competitions/?${params}`),
    };
    const dispo = await CADRE_COACHING.dispo(ligne);
    const poses = await lireLesPoses(planId);
    decisions = decider({ anciennes, nouvelles: neuf.semaines, poses, dansNolio, dispo, lundi, course: elementCourse((garde as unknown as PlanVendu).course) });

    const renfos = [...decisions.corrections.filter((c) => c.champs.workout).map((c) => c.element),
      ...decisions.ajouts.map((a) => a.element), ...decisions.reposes.map((a) => a.element)].filter((e) => e.genre === 'seance' && e.id.endsWith(':renfo'));
    if (renfos.length) {
      const montes = new Map((await monterRenfo(renfos.map((e) => ({ id: e.id, nolio: e.corps })))).map((x) => [x.id, x.nolio as Record<string, unknown>]));
      for (const e of renfos) e.corps = montes.get(e.id) ?? e.corps;
      for (const c of decisions.corrections) if (c.champs.workout && montes.has(c.element.id)) c.champs.workout = c.element.corps.workout;
    }

    const noter = async (cle: string, x: Pose) => {
      const l = poses.get(cle) ?? [];
      const i = l.findIndex((y) => y.jour_id === x.jour_id);
      if (i < 0) l.push(x); else l[i] = x;
      poses.set(cle, l);
      await garderLesPoses(planId, verrou, cle, l);
    };
    const aTemps = () => { if (Date.now() - debut > budgetMs) throw new Stop('temps écoulé'); };

    for (const c of decisions.corrections) {
      aTemps();
      const quoi = { date: String(c.element.corps.date_start).slice(0, 10), nom: String(c.element.corps.name ?? '') };
      const chemin = `${CHEMINS.seance}${c.pose.nolio_id}/${requete(d)}`;
      const rep = await envoyerAvecRepli(c.champs, (corps) => appelNolio('PATCH', chemin, corps, { 'If-Match': String(c.pose.revision) }));
      // Touchée entre la lecture et l'écriture.
      if (rep.statut === 409) { decisions.laissees.push({ ...quoi, raison: 'retouchee' }); continue; }
      if (rep.statut === 429 || rep.statut === 401 || rep.statut === 403 || rep.statut >= 500) throw new Stop(refusNolio(rep, `la séance du ${quoi.date}`));
      if (rep.statut !== 200) { refus.push(refusNolio(rep, `la séance « ${quoi.nom} » du ${dit(quoi.date)}`)); continue; }
      let rendu = rep.corps;
      if (!rendu?.revision) rendu = (await appelNolio('GET', chemin)).corps;
      const voulu = { ...c.element.corps, ...c.champs };
      await noter(c.cle, { ...c.pose, revision: (rendu?.revision as string) ?? null, moteur: c.base, cibles: c.element.metriques ?? [],
        contenu: empreinteDeCibles(rendu && Array.isArray(rendu.workout) ? rendu : voulu),
        texte: empreinteDeTexte(rendu?.description_html || rendu?.description ? rendu : voulu) });
      faites.push(quoi);
    }

    for (const [liste, faits] of [[decisions.reposes, reposees], [decisions.ajouts, ajoutees]] as const) {
      for (const { cle, element: e, base } of liste) {
        aTemps();
        const quoi = { date: e.date, nom: String(e.corps.name ?? '') };
        await noter(cle, { jour_id: e.id, nolio_id: null, tentative: true });
        let pose: Pose | { erreur: string };
        try {
          pose = await poser(d, e as Element);
        } catch (x) {
          if ((x as { tentative?: boolean }).tentative === false) await noter(cle, { jour_id: e.id, nolio_id: null, erreur: true });
          throw new Stop(x instanceof Error ? x.message : String(x));
        }
        if ('jour_id' in pose) {
          await noter(cle, { ...pose, ...(base ? { moteur: base } : {}) });
          if (!pose.deja) faits.push(quoi);
        } else {
          await noter(cle, { jour_id: e.id, nolio_id: null, erreur: true });
          refus.push(pose.erreur);
        }
      }
    }
    for (const { cle, id } of decisions.ecartees) await noter(cle, { jour_id: id, nolio_id: null, ecartee: true });

    // Fini : chaque pose garde ce que Nolio porte vraiment, puis le plan gardé devient la nouvelle version.
    for (const [cle, l] of poses) {
      let change = false;
      for (const x of l) {
        const b = !x.genre && x.nolio_id && !x.moteur ? datesAvant.get(x.jour_id) : undefined;
        if (b) { x.moteur = b; change = true; }
      }
      if (change) await garderLesPoses(planId, verrou, cle, l);
    }
    const actuel = (await lirePlanDeCoaching(planId))!;
    const restent = [...poses.values()].some((l) => l.some((x) => x.erreur || x.tentative));
    const nouveau = { ...neuf, coaching: true, genere_le: garde.genere_le, saisie: garde.saisie, questionnaire: garde.questionnaire,
      version_moteur: r.version ?? enLigne, correction: { le: aujourdhui, version: r.version ?? enLigne },
      // Un envoi arrêté avant la fin (sans refus) reste à reprendre ; des refus tous reposés le closent.
      envoi: restent || !actuel.envoi?.erreurs ? actuel.envoi : { ...actuel.envoi, etat: 'fait', erreurs: undefined } } as unknown as DonneesCoaching;
    const g = await garderLePlanDeCoaching(planId, nouveau);
    if (!g.ok) throw new Error(g.message);
  } catch (x) {
    arret = x instanceof Error ? x.message : String(x);
  } finally {
    await rendreLeVerrou(planId);
  }

  const laissees = decisions?.laissees ?? [];
  const liste = (titre: string, l: { date: string; nom: string }[]) =>
    (l.length ? ['', titre, ...[...l].sort((a, b) => a.date.localeCompare(b.date)).map((x) => `- ${dit(x.date)} : ${x.nom}`)] : []);
  const lignes = [
    `Coaché : ${nom}. Moteur ${garde.version_moteur} → ${r.version ?? enLigne}, à partir du ${dit(lundi)}.`,
    ...liste('Corrigé dans Nolio :', faites), ...liste('Ajouté :', ajoutees), ...liste('Reposé après un refus de Nolio :', reposees),
    ...(laissees.length ? ['', 'Laissé tel quel :', ...[...laissees].sort((a, b) => a.date.localeCompare(b.date)).map((x) => `- ${dit(x.date)} : ${x.nom} (${POURQUOI_LAISSEE[x.raison]})`)] : []),
    ...(refus.length ? ['', 'Refusé par Nolio :', ...refus.map((t) => `- ${t}`)] : []),
    ...(decisions?.notesNonReportees ? ['', `${decisions.notesNonReportees} note(s) ou bandeau(x) changés par le moteur : pas réécrits (le site ne peut pas prouver qu’ils sont intacts).`] : []),
    ...(arret ? ['', `Arrêté avant la fin : ${arret} Rien n’est posé en double ; le reste part au prochain passage (ou avec le bouton).`] : []),
  ];
  const plus = { corrigees: faites.length, posees: ajoutees.length + reposees.length, laissees: laissees.length };
  if (lignes.length > 1) await prevenir(() => `Plan de ${nom} : corrections du moteur`, () => lignes);
  if (arret) return bilan('à reprendre', `Arrêté avant la fin : ${arret} Relance plus tard : rien ne se pose en double.`, plus);
  return bilan('corrigé', `À partir du ${dit(lundi)} : ${plus.corrigees} corrigée(s), ${plus.posees} posée(s), ${plus.laissees} laissée(s).`
    + (lignes.length > 1 ? ' Le détail est dans ton e-mail.' : ''), plus);
}

/** Le passage du dimanche matin : tous les plans envoyés, la version lue une fois ; le temps compté, le reste au passage suivant. */
export async function corrigerLesPlans({ aujourdhui = jourParis(), budgetMs = BUDGET_CORRECTIONS_MS } = {}): Promise<Bilan[]> {
  const debut = Date.now();
  const plans = await plansDeCoachingEnvoyes();
  if (!plans.length) return [];
  const version = await versionDuMoteur();
  const bilans: Bilan[] = [];
  for (const { planId, donnees } of plans) {
    if (donnees.version_moteur === version && donnees.questionnaire) continue;
    const reste = budgetMs - (Date.now() - debut);
    if (reste <= 0) break;
    try {
      bilans.push(await corrigerUnPlan({ planId, aujourdhui, version, budgetMs: reste }));
    } catch (e) {
      bilans.push({ plan: planId, quoi: 'en échec', message: e instanceof Error ? e.message : String(e), corrigees: 0, posees: 0, laissees: 0 });
    }
  }
  return bilans;
}
