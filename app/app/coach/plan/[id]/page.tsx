import { nomCourt } from '@/lib/app/codeSeance';
import { lienDuPlan, planDeLObjectif, TEXTES_PLAN } from '@/lib/app/ecranPlanCoaching';
import { plansDeCoachingDe } from '@/lib/app/planCoachingStockage';
import Link from 'next/link';
import clsx from 'clsx';
import { notFound } from 'next/navigation';
import BanniereSemaine from '@/components/app/BanniereSemaine';
import CadreCoach from '@/components/app/CadreCoach';
import hab from '@/components/app/habillage/habillage.module.css';
import EnvoiSemaine from '@/components/app/EnvoiSemaine';
import SuiteDeLObjectif from '@/components/app/SuiteDeLObjectif';
import { AjouterCourse, AnnulerSemaine, DemarrerNolio, ModifierCourse, RetirerCourse } from '@/components/app/GestesEcriture';
import { EcartAuPrevu } from '@/components/app/TableauAthletes';
import { ChiffreDeLaMontee, estRoute, Montagne } from '@/components/app/TableauDeBord';
import { Carte, CarteSombre, PastilleDate, Surtitre } from '@/components/app/Ui';
import { garderObjectif, retirerObjectif } from '@/lib/app/actionsCoaching';
import { objectifCoache, verifierEnvois } from '@/lib/app/coaching';
import { courseNolio } from '@/lib/app/coursesNolio';
import { demandesDuCoach } from '@/lib/app/demandes';
import { annonceDepart, continuiteDe, PAS_UN_AJUSTEMENT, recuperationAEcrire, trameDuPlan, type Realise } from '@/lib/app/ecriture';
import { texteProgrammeApres } from '@/lib/app/jonction';
import { moteurEstV9 } from '@/lib/app/moteurEnLigne';
import { motsDuCoach } from '@/lib/app/motsDuCoach';
import { ajustementsAnnulesVisibles, apercuDisponible, preparationsDisponibles, testsLusDisponibles } from '@/lib/app/cacherSousLaV1';
import { legendeDesSemainesLues } from '@/lib/app/semainePasseeSimple';
import { typeCoteCoach } from '@/lib/app/nomsSeances';
import { lienFicheCourse } from '@/lib/app/ficheCourse';
import { exigerCoach } from '@/lib/app/nolio';
import { ajouterJours, dateLongue, jMoins, jourMois } from '@/lib/app/plan';
import { aujourdhuiParis } from '@/lib/app/signauxSuivi';
import { allureDepuisVitesse } from '@/lib/app/allureCoach';
import { lienNolioAthlete } from '@/lib/app/liensNolio';
import { faiteSansRpe } from '@/lib/app/resumeSemaine';
import { clientService, espaceCoachOuvert } from '@/lib/app/supabase';
import { blocsDuPlan, debutDeLObjectif, enHeures, jaugeDuPlan, momentDe } from '@/lib/app/tableau';
import { fichesDePreparation, type CourseSecondaire } from '@/lib/app/tableauDuPlan';

// Toujours calculée à la visite : la page lit la session du coach.
export const dynamic = 'force-dynamic';

const TESTS: Record<string, string> = { parole: 'Test de la parole', vitesse_critique: 'Test de vitesse critique', fc_seuil2: 'FC au seuil 2' };
// Un test que la lecture dans Nolio n'a pas eu à lire : saisi par le coach ou par l'athlète dans l'app.
const SAISI: Record<string, string> = { coach: ', saisi par toi', athlete: ', saisi par l’athlète' };
const STATUTS: Record<string, string> = { illisible: 'illisible dans Nolio', sans_reponse: 'sans réponse au questionnaire du soir', non_fait: 'pas fait' };

// Ce qu'un test lu a donné, en clair.
function resultatTest(r: Record<string, unknown>): string {
  const n = (k: string) => (typeof r[k] === 'number' ? (r[k] as number) : null);
  return [n('fc_seuil1') && `FC au seuil 1 à ${n('fc_seuil1')} bpm`, n('v_seuil1_ms') && `à ${allureDepuisVitesse(n('v_seuil1_ms') as number)}/km`,
    n('vc_ms') && `vitesse critique à ${allureDepuisVitesse(n('vc_ms') as number)}/km`, n('fc_seuil2') && `FC au seuil 2 à ${n('fc_seuil2')} bpm`]
    .filter(Boolean).join(' ');
}

// Un objectif d'athlète coaché (CTS_NOLIO_CADRAGE.md, N1 à N9, V4, OM3, RO1 ; maquette validée par le coach le
// 19/10/2026). Écrit semaine par semaine : son départ dans Nolio, puis le journal des semaines écrites (ce qui a été
// fait, les ajustements, que le coach peut annuler, les tests lus), sa montagne, ses courses de préparation. Envoyé en
// entier (avant le 19/10/2026) : ses semaines et leur envoi, comme avant.
// SOUS LA 9.x SEULEMENT (décision 220 du coach, 24/11/2026 : ce que la v1 ne fait pas encore est caché ; lib/app/cacherSousLaV1.ts) : ni l'aperçu du dimanche (le lien « Voir ce
// qu'elle donnerait aujourd'hui »), ni les courses de préparation (leur carte, leurs gestes, leurs fiches), ni les tests lus (leurs lignes et « Ses cibles et ses zones ont suivi »),
// ni mention d'« Ajustements annulés ». Sous la 8.x, rien ne change.
export default async function ObjectifCoache({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ course?: string }>;
}) {
  if (!espaceCoachOuvert()) notFound();
  const coach = await exigerCoach();
  const { id } = await params;
  const o = await objectifCoache(coach.compteId, id);
  if (!o) notFound();
  // Le plan d'un coaching vit à part (plans_coaching) : la ligne de l'objectif garde sa forme d'origine, lue ici comme avant ; son écran est « générer et envoyer ».
  const service = clientService();
  // Sous le moteur v1 : la semaine part vers 21 h (décision 211), « Annuler » n'est plus affiché (décision 213) : le coach corrige la semaine dans Nolio, le moteur repart de sa correction ;
  // et ce que la v1 ne porte pas encore est caché (décision 220, lib/app/cacherSousLaV1.ts).
  const v9 = await moteurEstV9().catch(() => false);
  // Les mots du coach (lib/app/motsDuCoach.ts, décision 220 du coach, 24/11/2026) : sous la 9.x, « semaine tenue à 87 % du prévu », « fatigue déclarée », « dénivelé », « seuil aérobie »… et une ligne
  // d'explication sous les chiffres ; sous la 8.x, les mots d'avant.
  const mots = motsDuCoach(v9);
  const { data: ecriture } = await service.from('plans').select('parametres, demarre_le, depart_prevu').eq('id', id).single();
  const { data: ecrites } = ecriture?.parametres
    ? await service.from('semaines_ecrites').select('numero, journal, bilan, sans_ajustement, ecrite_le, realise, lundi:donnees->>lundi').eq('plan_id', id)
    : { data: null };
  const { data: tests } = ecriture?.parametres && testsLusDisponibles(v9)
    ? await service.from('tests_lus').select('jour_id, cle, statut, resultat, lu_le').eq('plan_id', id).order('lu_le', { ascending: false })
    : { data: null };
  const demandes = await demandesDuCoach(coach.compteId).catch(() => []);
  // La demande de retrait de l'athlète, en attente (décision coach du 20/10/2026).
  const retrait = demandes.find((d) => d.plan_id === id) ?? null;
  const nolio = o.athlete.nolio_athlete_id;
  // Une course B de Nolio, depuis sa fiche (« En préparation ») : le formulaire s'ouvre déjà rempli.
  const { course: courseId } = await searchParams;
  const depuisNolio = nolio && courseId && preparationsDisponibles(v9) ? await courseNolio(nolio, courseId).catch(() => null) : null;
  const envois = nolio ? await verifierEnvois(id, nolio, o.plan, o.envois) : o.envois.map((e) => ({ ...e, retouchees: 0, supprimees: 0 }));
  const jour = aujourdhuiParis();
  const trame = ecriture?.parametres ? await trameDuPlan(id).catch(() => null) : null;
  // PC1 : avant le départ, la date où l'écriture commencera si le coach a déjà posé des séances.
  const annonce = ecriture?.parametres && !ecriture.demarre_le && !ecriture.depart_prevu && nolio ? await annonceDepart(id) : null;
  // Un objectif lointain (décision coach du 22/10/2026) : sa préparation commence plus tard, le départ s'y programme.
  const debutPrepa = o.plan.semaines.find((s) => s.lundi && ajouterJours(s.lundi, 6) >= jour)?.lundi ?? null;
  // Sous le moteur v1, un objectif qui suit une course dont la récupération n'est pas finie partira le lundi d'après cette course : pas de « au plus tôt » d'après son plan d'achat.
  const surRecuperation = v9 && ecriture?.parametres && !ecriture.demarre_le && !ecriture.depart_prevu ? await recuperationAEcrire(id).catch(() => null) : null;
  const lointain = Boolean(!surRecuperation && ecriture?.parametres && !ecriture.demarre_le && !ecriture.depart_prevu && debutPrepa
    && debutPrepa > ajouterJours(jour, 1) && (!annonce || annonce.lundi <= debutPrepa));
  // Le lundi du départ, au choix du coach (décision coach du 22/10/2026) : du premier possible à celui de la semaine de
  // course ; affiché, celui qui s'appliquerait.
  const lundiQuiVient = ajouterJours(jour, 7 - ((new Date(`${jour}T12:00:00Z`).getUTCDay() + 6) % 7));
  const premierLundi = debutPrepa && debutPrepa > lundiQuiVient ? debutPrepa : lundiQuiVient;
  const dernierLundi = [...o.plan.semaines].reverse().find((s) => s.lundi)?.lundi ?? o.plan.course.date;
  const lundiDepart = ecriture?.depart_prevu ? String(ecriture.depart_prevu) : lointain && debutPrepa ? debutPrepa : annonce?.lundi ?? '';
  // LA CONTINUITÉ ENTRE DEUX OBJECTIFS (décisions coach du 08/11/2026) : avant son départ programmé, la récupération d'un
  // objectif précédent après laquelle il part ; couru, sa suite une fois sa récupération finie (le dimanche qui la
  // termine, la veille de son lundi de reprise). Pas pour une saison de fond.
  const continuite = ecriture?.parametres && !o.plan.fond && (ecriture.demarre_le ? o.plan.course.date < jour : ecriture.depart_prevu)
    ? await continuiteDe(id).catch(() => null) : null;
  const suiteFinie = Boolean(ecriture?.demarre_le && continuite && jour >= ajouterJours(continuite.reprise, -1)
    && (continuite.suivant || !continuite.objectifApres));
  const realises = (ecrites ?? []).map((w) => w.realise as Realise | null).filter((r): r is Realise => Boolean(r))
    .sort((a, b) => Number(a.numero.slice(1)) - Number(b.numero.slice(1)));
  // Sa montée part du début de son objectif en cours (lot 2, 12/11/2026), comme dans son app.
  const debutObjectif = debutDeLObjectif({ depart_prevu: (ecriture?.depart_prevu ?? null) as string | null,
    demarre_le: (ecriture?.demarre_le ?? null) as string | null, lundis: (ecrites ?? []).map((w) => (w.lundi ? String(w.lundi) : null)),
    rejoint: o.plan.course.rejoint?.lundi ?? null });
  const jauge = trame ? jaugeDuPlan(trame.semaines, realises, jour, debutObjectif, mots.piliers) : null;
  // Son bloc en cours, sous le chiffre de sa montée, comme dans son app (13/11/2026).
  const blocEnCours = trame
    ? blocsDuPlan(trame.semaines, o.plan, jour, debutObjectif).find((b) => b.moment === 'encours')?.nom ?? null : null;
  const prochaine = trame?.semaines.find((l) => l.lundi && momentDe(l.lundi, jour) === 'avenir') ?? null;
  // Le coaching individualisé dit une semaine par son lundi, pas par son numéro (décision coach du 19/10/2026).
  const lundiDe = new Map((trame?.semaines ?? []).map((l) => [l.numero, l.lundi]));
  // Ce que le site a lu et décidé au départ (lib/app/ecriture.deciderLeDepart).
  type DepartLu = { le: string; lu: boolean; detail: string | null; seances_dures: number | null; sl_semaines: number | null;
    sl_relevee: string | null; fondations_sautees: boolean; allegee_en_charge: boolean;
    // La jonction de deux objectifs (décisions coach du 07/11/2026, « tout A ») : le rythme repris, la sortie longue à 75 %.
    rythme_depuis?: string | null; rythme_apres?: 'reprise' | 'saison'; sl_apres_course?: string | null };
  const depart = ((ecriture?.parametres as Record<string, unknown> | null)?.depart_lu ?? null) as DepartLu | null;
  const preps = (((ecriture?.parametres as Record<string, unknown> | null)?.courses_secondaires ?? []) as CourseSecondaire[])
    .slice().sort((a, b) => a.date.localeCompare(b.date));
  const fichesPrepa = ecriture?.parametres && preparationsDisponibles(v9) ? await fichesDePreparation(id) : new Set<string>();
  const valeurs = [o.athlete.fc_seuil1 && mots.cibles.fc1(String(o.athlete.fc_seuil1)), o.athlete.v_seuil1_ms && mots.cibles.vs1(allureDepuisVitesse(o.athlete.v_seuil1_ms)),
    o.athlete.vc_ms && mots.cibles.vc(allureDepuisVitesse(o.athlete.vc_ms)), o.athlete.fc_seuil2 && mots.cibles.fc2(String(o.athlete.fc_seuil2))].filter(Boolean).join(' · ');
  const { course } = o.plan;
  const ecritesTriees = (ecrites ?? []).slice().sort((a, b) => Number(String(b.numero).slice(1)) - Number(String(a.numero).slice(1)));
  const legendeDesSemaines = legendeDesSemainesLues(mots.semaines.legende, ecritesTriees, v9);
  // Sous la 9.x (25/12, 384) : où en est son plan, généré en entier ; il passe devant « pas encore démarré ».
  const planDe = v9 ? planDeLObjectif((await plansDeCoachingDe([id])).get(id)) : 'aucun';
  const statut = !ecriture?.parametres ? 'envoyé en entier' : planDe === 'envoye' ? 'plan envoyé dans Nolio' : planDe === 'a_reprendre' ? 'plan généré, envoi à reprendre'
    : ecriture.demarre_le ? 'en route dans Nolio'
    : v9 && !ecriture.depart_prevu ? 'plan à générer' : ecriture.depart_prevu ? `démarre le ${dateLongue(String(ecriture.depart_prevu), true)}` : 'pas encore démarré';
  return (
    <CadreCoach actif="athletes" titre={course.nom} surtitre={`Objectif · ${statut}`} retour={{ href: `/app/coach/athlete/${o.athlete.id}`, libelle: o.athlete.nom }}
      phrase={<>
            {dateLongue(course.date, true)} · {Math.round(course.distance_km)} km{course.dplus_m ? ` · ${mots.dplus(course.dplus_m.toLocaleString('fr-FR'))}` : ' sur route'}
            {course.temps_cible ? ` · chrono visé ${course.temps_cible}` : ''}{course.date >= jour ? ` · ${jMoins(jour, course.date)}` : ''}
            <br />
            {nolio ? '' : 'Pas encore associé à Nolio : choisis son nom sur sa fiche. '}{valeurs ? mots.cibles.liste(valeurs) : mots.cibles.sans}
      </>}
      action={<>
          {/* « Modifier l'objectif » (décision coach du 22/10/2026) : tout avant le départ ; en route, sauf sa date et sa distance. */}
          {ecriture && course.date >= jour && !o.plan.fond && (
            <Link href={`/app/coach/nouveau?athlete=${o.athlete.id}&modifier=${id}`} className={clsx(hab.lienClair, hab.press)}>Modifier</Link>
          )}
          {/* Une saison de fond n'a ni course ni questionnaire à refaire (décisions coach du 24/10/2026). */}
          {!o.plan.fond && <a href={lienFicheCourse(id)} target="_blank" rel="noopener" className={clsx(hab.lienClair, hab.press)}>Fiche de course</a>}
          <a href={lienNolioAthlete(nolio)} target="_blank" rel="noopener" className={clsx(hab.lienClair, hab.press)}>Ouvrir dans Nolio</a>
      </>}>
      {retrait && (
        <Carte id="retrait" className="!p-5 space-y-3 border-[1.5px] border-ambre-bord scroll-mt-6">
          <p className="text-sm text-indigo">
            <strong>{o.athlete.nom}</strong> a retiré cet objectif de son calendrier. « Retirer l’objectif » le fait partir de ton espace et,
            dans Nolio, ce qui est encore à venir ; le passé reste. « Le garder » le remet dans son app.
          </p>
          <div className="flex flex-wrap gap-2">
            <form action={retirerObjectif.bind(null, id)}>
              <button type="submit" className="min-h-11 px-4 rounded-champ bg-indigo text-blanc text-sm font-bold">Retirer l’objectif</button>
            </form>
            <form action={garderObjectif.bind(null, retrait.id)}>
              <button type="submit" className="min-h-11 px-4 rounded-champ border border-indigo/25 bg-blanc text-indigo text-sm font-bold">Le garder</button>
            </form>
          </div>
        </Carte>
      )}

      <div className="flex flex-wrap gap-5 items-start">
        <div className="flex-[1_1_460px] min-w-0 space-y-5">
          {ecriture?.parametres && (
            <Carte className="!p-5 space-y-3.5">
              <Surtitre>{v9 && !ecriture.demarre_le ? 'Son plan' : 'Semaine par semaine'}</Surtitre>
              {!ecriture.demarre_le ? (
                <div className="space-y-3">
                  {/* Sous le moteur d'aujourd'hui, plus d'écriture semaine après semaine (384, coach 25/12) : le plan se génère en entier. */}
                  {v9 ? <p className="text-t-detail text-gris leading-relaxed">{planDe === 'envoye' ? TEXTES_PLAN.apresEnvoi : planDe === 'a_reprendre' ? TEXTES_PLAN.generePasParti : TEXTES_PLAN.unSeulGeste}</p> : (<>
                  {/* Coaching individualisé, les objectifs s'enchaînent (décision coach du 22/10/2026) : ni le début
                      calendaire du plan ni la semaine rejointe, seulement ce qui part et quand. */}
                  <p className="text-t-detail text-gris leading-relaxed">
                    Au départ partent ses courses et sa première semaine, avec son bandeau ; ensuite, chaque dimanche, la
                    semaine suivante s’écrit d’après la précédente. Une semaine à la fois : rien d’autre n’est posé d’avance.
                  </p>
                  {lointain && debutPrepa && (
                    <p className="p-3.5 rounded-champ bg-sauge text-t-detail leading-relaxed text-vert-fonce">
                      Sa préparation commence au plus tôt le {dateLongue(debutPrepa, true)}, ou au lundi que tu choisis plus
                      tard : sa première semaine partira la veille au soir, calée sur ce qu’il court alors. D’ici là, rien ne
                      s’écrit pour cet objectif.
                    </p>
                  )}
                  {annonce && !lointain && (
                    <p className="p-3.5 rounded-champ bg-sauge text-t-detail leading-relaxed text-vert-fonce">
                      Tu as déjà posé ses séances jusqu’au {dateLongue(annonce.derniere, true)} : l’écriture commence le{' '}
                      {dateLongue(annonce.lundi, true)}, sa première semaine part la veille au soir. Rien n’est écrasé.
                    </p>
                  )}
                  {ecriture.depart_prevu && (
                    <p className="text-t-detail font-semibold text-vert">
                      {continuite?.precedent ? texteProgrammeApres(String(ecriture.depart_prevu), continuite.precedent.course_nom)
                        : `Programmé : il démarre tout seul le ${dateLongue(String(ecriture.depart_prevu), true)}.`}
                    </p>
                  )}
                  </>)}
                  {v9
                    ? <Link href={lienDuPlan(id)} className="inline-flex items-center min-h-11 px-4 rounded-champ bg-vert text-blanc text-sm font-bold">{planDe === 'envoye' ? TEXTES_PLAN.voir : planDe === 'a_reprendre' ? TEXTES_PLAN.reprendreLEnvoi : TEXTES_PLAN.genererSonPlan} ›</Link>
                    : <DemarrerNolio planId={id} actif={Boolean(nolio)} lundi={lundiDepart} premier={premierLundi} dernier={dernierLundi}
                        programme={Boolean(ecriture.depart_prevu)} />}
                </div>
              ) : (
                <>
                  {/* Coaching en pause (384) : sous la 9.x, aucune semaine n'est annoncée. */}
                  {!v9 && prochaine && (
                    <div className="flex gap-3.5 p-3.5 rounded-champ border border-dashed border-indigo/[0.22]">
                      <span className="w-12 text-t-detail font-extrabold text-gris">{jourMois(prochaine.lundi)}</span>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-bold">{v9 ? 'Sa semaine part' : 'S’écrit'} le {dateLongue(ajouterJours(prochaine.lundi, -1), true)}, vers {v9 ? '21' : '18'} h</p>
                        <p className="mt-1 text-t-detail text-gris leading-relaxed">
                          D’après sa semaine et son questionnaire du matin. {typeCoteCoach(prochaine.type)}
                          {prochaine.seances_cles.length ? ` · ${prochaine.seances_cles.map((c) => nomCourt(c.nom ?? c.seance)).join(' ; ')}` : ''}
                          {prochaine.sl_min ? ` · sortie longue de ${enHeures(prochaine.sl_min)} annoncée` : ''}.
                        </p>
                        {apercuDisponible(v9) && (
                          <Link href={`/app/coach/plan/${id}/apercu`} className="inline-flex items-center min-h-9 mt-1 text-t-detail font-bold text-vert">
                            Voir ce qu’elle donnerait aujourd’hui ›
                          </Link>
                        )}
                      </div>
                    </div>
                  )}
                  {!prochaine && suiteFinie && continuite && (
                    <p className="p-3.5 rounded-champ bg-sauge text-t-detail leading-relaxed text-vert-fonce">
                      <SuiteDeLObjectif suite={continuite.suivant} />
                    </p>
                  )}
                  {/* Une ligne par semaine écrite (décision coach du 04/11/2026) : son lundi, faite x/y, sa charge, sa sortie
                      longue, son Hooper, ses ajustements ; sa note « Ta semaine » s'ouvre au clic. Sa charge (décision coach
                      du 04/11/2026 au soir, « A ») : tenue en %, la mesure de « Mes athlètes » et de l'aperçu, puis faite. */}
                  {/* Sous la 9.x, ce que disent les chiffres de chaque ligne, une fois, au-dessus (lib/app/motsDuCoach.ts) ; seulement si une semaine écrite a un réalisé à montrer : le moteur v1 n'en écrit
                      pas, sa ligne dit « Écrite le … » (sixième étape, décision 220 du coach, 24/11/2026, suite ; lib/app/semainePasseeSimple.ts). */}
                  {mots.semaines.legende.length > 0 && (
                    legendeDesSemaines.length > 0 && (
                      <ul className="space-y-0.5 text-t-note leading-snug text-gris">
                        {legendeDesSemaines.map((t) => <li key={t}>{t}</li>)}
                      </ul>
                    )
                  )}
                  <ul className="space-y-1.5">
                    {ecritesTriees.map((w) => {
                      // Ni les corrections du coach, ni C1 et D6, qui suivent ses retouches (décision coach du 06/11/2026).
                      const journal = ((w.journal ?? []) as { regle?: string }[]).filter((j) => !PAS_UN_AJUSTEMENT.has(j.regle ?? ''));
                      const r = w.realise as Realise | null;
                      const ajuste = journal.length > 0 && !w.sans_ajustement;
                      const lus = (tests ?? []).filter((t) => String(t.jour_id).startsWith(`${w.numero}-`) || String(t.jour_id).startsWith(`${w.numero}:`));
                      // Une semaine de récupération, après la course, n'est pas dans la trame : son lundi est le sien.
                      const lundiW = (lundiDe.get(String(w.numero)) ?? w.lundi) as string | null;
                      const ligne = (
                        <span className="w-full flex flex-wrap items-center gap-x-3 gap-y-1 text-t-detail">
                          <span className={clsx('w-12 font-extrabold', ajuste ? 'text-[#8A2E4A]' : 'text-vert')}>{lundiW ? jourMois(lundiW) : w.numero}</span>
                          <span className="font-bold">{r ? `Faite · ${r.seances_faites}/${r.seances_prevues}` : `Écrite le ${dateLongue(String(w.ecrite_le).slice(0, 10), true)}`}</span>
                          {r && (
                            <span className="text-gris">
                              {/* Des s\u00e9ances faites, aucun RPE not\u00e9 : \u00ab sans RPE \u00bb \u00e0 la place de sa charge tenue. Valid\u00e9 par le coach le 06/11/2026 */}
                              {[faiteSansRpe(r) ? mots.semaines.sansEffort : r.charge_prevue > 0 ? mots.semaines.tenue(Math.round((r.charge_tenue / r.charge_prevue) * 100)) : null,
                                r.rpe_lu && r.charge_faite ? mots.semaines.charge(Math.round(r.charge_faite).toLocaleString('fr-FR')) : null,
                                r.sl_faite_min ? `sortie longue ${enHeures(r.sl_faite_min)}` : null, r.hooper !== null ? mots.semaines.fatigue(r.hooper) : null].filter(Boolean).join(' · ')}
                            </span>
                          )}
                          {ajuste && <span className="text-t-note font-bold px-2 py-0.5 rounded-champ bg-[#F6E3E8] text-[#8A2E4A]">{journal.length} ajustement{journal.length > 1 ? 's' : ''}</span>}
                          {w.bilan && <span aria-hidden className="ml-auto text-gris group-open:rotate-90">›</span>}
                        </span>
                      );
                      return (
                        // L'ancre de la semaine : le signal de « Mes athlètes » y mène (décision 1A du coach, 05/11/2026).
                        <li key={w.numero} id={`semaine-${w.numero}`}
                          className={clsx('px-3.5 py-2.5 rounded-champ space-y-1.5 scroll-mt-6', ajuste ? 'bg-[#FBF3F5] border border-[#EBC9D3]' : 'bg-creme')}>
                          {w.bilan ? (
                            <details className="group">
                              <summary className="cursor-pointer list-none min-h-8 flex items-center">{ligne}</summary>
                              <p className="mt-1.5 text-t-detail leading-relaxed text-indigo whitespace-pre-line">{w.bilan}</p>
                            </details>
                          ) : <div className="min-h-8 flex items-center">{ligne}</div>}
                          {ajustementsAnnulesVisibles(v9) && w.sans_ajustement && <p className="text-xs text-gris">Ajustements annulés.</p>}
                          {lus.map((t) => (
                            <p key={t.jour_id} className="flex items-start gap-2 p-2.5 rounded-champ bg-blanc text-t-detail leading-relaxed text-indigo">
                              <span aria-hidden className={t.statut === 'lu' ? 'text-vert' : 'text-ambre-texte'}>{t.statut === 'lu' ? '✓' : '·'}</span>
                              <span>{TESTS[t.cle] ?? 'Test'} : {t.statut === 'lu' ? `${resultatTest(t.resultat as Record<string, unknown>)}${SAISI[String((t.resultat as Record<string, unknown>)?.saisi)] ?? ''}. Ses cibles et ses zones ont suivi.` : STATUTS[t.statut] ?? t.statut}</span>
                            </p>
                          ))}
                          {/* B-EC-1 : seulement la dernière semaine écrite ; une plus ancienne ferait reculer sa préparation. */}
                          {!v9 && ajuste && w.numero === ecritesTriees.find((x) => /^S\d+$/.test(String(x.numero)))?.numero && <AnnulerSemaine planId={id} numero={w.numero} />}
                        </li>
                      );
                    })}
                  </ul>
                </>
              )}
            </Carte>
          )}

          {!ecriture?.parametres && (
            <Carte className="!p-5 space-y-4">
              {/* L'ancien format ne s'envoie plus en entier (décision coach du 23/10/2026, « que tout se modifie ») :
                  « Modifier » le passe au format semaine par semaine. */}
              <p className="text-sm leading-relaxed text-gris">
                <strong className="text-indigo">Ancien format, envoyé en entier :</strong> {v9 ? 'il ne s’ajuste pas.' : 'ses semaines ne s’écrivent pas le dimanche et ne s’ajustent pas.'}{' '}
                <Link href={`/app/coach/nouveau?athlete=${o.athlete.id}&modifier=${id}`} className="font-bold text-vert underline">Modifier</Link>{' '}
                {v9 ? 'le met au format actuel (ses semaines déjà dans Nolio restent), puis tu génères son plan.' : 'le passe au format semaine par semaine (ses semaines déjà dans Nolio restent), puis tu le démarres dans Nolio.'}
              </p>
              {o.plan.semaines.map((s) => {
                const e = envois.find((x) => x.semaine === s.numero);
                return (
                  <section key={s.numero} className="space-y-2">
                    <BanniereSemaine semaine={s} course={o.plan.course.date} bloc={mots.bloc} />
                    <ul className="bg-blanc divide-y divide-indigo/10 text-sm">
                      {s.jours.map((j) => (
                        <li key={j.id} className="flex gap-3 px-3 py-2">
                          <span className="w-[4.6rem] shrink-0 text-xs text-indigo/55 pt-0.5">{j.date}</span>
                          <span className={j.famille === 'repos' ? 'text-indigo/40' : 'text-indigo font-semibold'}>
                            {j.nom ?? j.seance}
                            {j.famille !== 'repos' && j.duree !== '—' && <span className="font-normal text-indigo/55"> · {j.duree}{j.rpe !== '—' ? ` · ${mots.effortVise(j.rpe)}` : ''}</span>}
                          </span>
                        </li>
                      ))}
                    </ul>
                    {e ? (
                      <div className="space-y-1">
                        <p className="text-sm text-vert font-semibold">
                          Envoyée le {new Date(e.envoye_le).toLocaleDateString('fr-FR')}
                          {(e.retouchees > 0 || e.supprimees > 0) && (
                            <span className="font-normal text-indigo/70">
                              {' · '}{[e.retouchees && `${e.retouchees} retouchée${e.retouchees > 1 ? 's' : ''}`,
                                e.supprimees && `${e.supprimees} supprimée${e.supprimees > 1 ? 's' : ''}`].filter(Boolean).join(', ')} dans Nolio, gardée{e.retouchees + e.supprimees > 1 ? 's' : ''} telle{e.retouchees + e.supprimees > 1 ? 's' : ''} quelle{e.retouchees + e.supprimees > 1 ? 's' : ''}
                            </span>
                          )}
                        </p>
                        <EnvoiSemaine planId={id} numero={s.numero} actif={Boolean(nolio)} envoyee />
                      </div>
                    ) : (
                      <EnvoiSemaine planId={id} numero={s.numero} actif={Boolean(nolio)} />
                    )}
                  </section>
                );
              })}
            </Carte>
          )}
        </div>

        <div className="flex-[1_1_320px] min-w-0 space-y-5">
          {/* Rien à suivre tant que rien n'a démarré (coach, 25/12) : la carte vient avec le suivi. */}
          {jauge && (!v9 || Boolean(ecriture?.demarre_le)) && (
            <CarteSombre className="space-y-2.5">
              <Surtitre ton="clair">Sa préparation</Surtitre>
              {/* La montée et son chiffre, comme l'athlète les voit (lot 2, réponse du coach du 12/11/2026 : plus de verdict des
                  piliers ; version sobre du 13/11/2026), puis, pour le coach seul, l'écart au prévu ; avant deux semaines
                  lues, ni chiffre ni écart. */}
              <Montagne part={jauge.montee?.fait ?? null} neutre={!jauge.montee} route={estRoute(o.plan.course.format)}
                libelle={jauge.montee ? mots.montee.libelle(jauge.montee) : undefined} />
              {jauge.montee && <ChiffreDeLaMontee montee={jauge.montee} coache bloc={blocEnCours ? mots.bloc(blocEnCours) : blocEnCours} mots={v9 ? mots.montee : undefined} />}
              {jauge.montee && <EcartAuPrevu montee={jauge.montee} sombre v9={v9} aide />}
              {jauge.piliers.length > 0 && <p className="text-t-detail text-sur-indigo-discret leading-relaxed">{jauge.piliers.map((p) => p.detail).join(' · ')}</p>}
            </CarteSombre>
          )}

          {/* Sous la 9.x (décision 220 du coach, 24/11/2026) : pas de carte « Son départ ». Ses quatre phrases (échelons, fondations sautées, rythme repris) sont celles du départ de la 8.x, la seule qui
              écrive `depart_lu` (lib/app/ecriture.ts, deciderLeDepart) ; le départ de la 9.x (lib/app/departV9.ts) ne l'écrit pas, et ces mots n'y existent plus. */}
          {depart && mots.carteDepart && (
            <Carte className="!p-5 space-y-2">
              <Surtitre>Son départ</Surtitre>
              {/* Le départ individualisé (décisions coach du 26/10/2026) : ce que le site a lu dans Nolio au départ, et ce que
                  le moteur en fait. */}
              <ul className="space-y-1.5 text-t-detail leading-relaxed text-gris">
                <li>Au rang du plan : ses échelles partent de l’échelon que le plan prévoit à cette date ; le RPE et la fatigue les font redescendre.</li>
                {depart.fondations_sautees && <li>Fondations sautées : il sortait d’un bloc de qualité ({depart.seances_dures} séances dures en 4 semaines), elles deviennent un développement.</li>}
                {depart.allegee_en_charge && <li>Semaine allégée passée en charge : sa dernière semaine était déjà basse.</li>}
                {/* À valider (CTS_TEXTES_A_VALIDER.md, la jonction du 07/11/2026). */}
                {depart.rythme_depuis && (
                  <li>
                    Rythme repris {depart.rythme_apres === 'saison' ? 'de la dernière semaine allégée de sa saison de fond' : 'de sa semaine de reprise'}
                    {' '}(le {dateLongue(depart.rythme_depuis, true)}) : puis 3 semaines de charge et 1 allégée, jusqu’à l’affûtage.
                  </li>
                )}
                {depart.sl_apres_course && <li>Sortie longue de départ à {depart.sl_apres_course} : 75 % de sa plus longue d’avant sa course.</li>}
                {depart.sl_relevee && <li>Plus longue sortie de référence relevée à {depart.sl_relevee} (sur {depart.sl_semaines} semaines).</li>}
                {!depart.lu && <li>Rien lu dans Nolio (pas d’accord de lecture) : ses réponses déclarées servent de départ.</li>}
              </ul>
              {depart.detail && <p className="text-t-note leading-relaxed text-gris">Lu le {dateLongue(depart.le, true)} : {depart.detail}</p>}
            </Carte>
          )}

          {preparationsDisponibles(v9) && ecriture?.parametres && (
            <Carte id="ajouter-course" className="!p-5 space-y-3 scroll-mt-6">
              <Surtitre>Ses courses de préparation</Surtitre>
              {preps.length === 0 && <p className="text-t-detail text-gris">Aucune pour l’instant.</p>}
              {preps.map((c) => (
                <div key={`${c.date}-${c.nom}`}>
                  <div className="flex items-center gap-3">
                    <PastilleDate iso={c.date} />
                    <span className="flex-1 min-w-0"><span className="block text-sm font-bold">{c.nom}</span>
                      <span className="block text-xs text-gris">
                        {c.distance_km} km{c.discipline === 'route' ? ' sur route' : c.dplus_m ? ` · ${c.dplus_m} m D+` : ''}{c.chrono ? ` · ${c.chrono}` : ''}
                        {fichesPrepa.has(c.date) ? ` · fiche de course le ${dateLongue(ajouterJours(c.date, -7) > jour ? ajouterJours(c.date, -7) : jour, true)}` : ''}
                      </span></span>
                    {fichesPrepa.has(c.date) && (
                      <a href={`${lienFicheCourse(id)}?course=${c.date}`} target="_blank" rel="noopener" className="shrink-0 inline-flex items-center min-h-11 text-t-detail font-bold text-vert">Fiche ›</a>
                    )}
                  </div>
                  {c.date > jour && <div className="pl-14 -mt-1 flex flex-wrap gap-x-5"><ModifierCourse planId={id} course={c} /><RetirerCourse planId={id} date={c.date} nom={c.nom} /></div>}
                </div>
              ))}
              {course.date >= jour && !o.plan.fond && (
                <details className="text-sm" open={preps.length === 0 || Boolean(depuisNolio)}>
                  <summary className="cursor-pointer flex items-center justify-center min-h-11 rounded-champ border-[1.5px] border-dashed border-teal/45 text-t-detail font-bold text-vert list-none">
                    + Ajouter une course de préparation
                  </summary>
                  {depuisNolio && <p className="mt-3 text-t-detail text-gris">Reprise de Nolio : relis la distance, le D+ et le chrono visé.</p>}
                  <div className="mt-3"><AjouterCourse planId={id} initial={depuisNolio} /></div>
                </details>
              )}
            </Carte>
          )}

          <details className="bg-blanc rounded-bloc border border-indigo/[0.08] px-5 py-4 text-t-detail text-gris">
            <summary className="cursor-pointer min-h-8 font-bold text-indigo">Retirer cet objectif</summary>
            <p className="mt-2 mb-3 leading-relaxed">
              {ecriture?.parametres
                ? 'Il quitte ton espace coach. Dans Nolio, ce qu’il a posé et qui est encore à venir part aussi (bandeaux, notes, séances, questionnaires, course) ; le passé reste.'
                : 'Il quitte ton espace coach. Les séances déjà envoyées restent dans Nolio.'}
            </p>
            <form action={retirerObjectif.bind(null, id)}>
              <button type="submit" className="min-h-11 px-4 rounded-champ border border-indigo/25 bg-blanc text-indigo font-bold">Retirer {course.nom}</button>
            </form>
          </details>
        </div>
      </div>
    </CadreCoach>
  );
}
