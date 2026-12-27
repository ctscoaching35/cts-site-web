import { moteurEstV9 } from '@/lib/app/moteurEnLigne';
import { redirect } from 'next/navigation';
import { lienDuPlan } from '@/lib/app/ecranPlanCoaching';
import { preparationsDisponibles } from '@/lib/app/cacherSousLaV1';
import { semaineReprise } from '@/lib/app/sesCourses';
import Link from 'next/link';
import { formatRouteDe } from '@/lib/app/route';
import CadreCoach from '@/components/app/CadreCoach';
import ProfilAthlete from '@/components/app/ProfilAthlete';
import Questionnaire from '@/components/plan/Questionnaire';
import { planAchete } from '@/lib/app/acheteurs';
import { exigerCoach } from '@/lib/app/nolio';
import { questionnairePrerempli, reponsesDe } from '@/lib/app/coaching';
import { demandeDuCoach } from '@/lib/app/demandes';
import { courseNolio } from '@/lib/app/coursesNolio';
import { courseDeSonApp } from '@/lib/app/coursesDeSonApp';
import { demandeDeLAthlete } from '@/lib/app/demandesCoaching';
import { courseDeLaDemande } from '@/lib/app/demandePreremplie';
import { lignesDuProfil, profilDeLaFiche } from '@/lib/app/profilEntrainement';
import { clientService } from '@/lib/app/supabase';
import type { Recherche } from '@/lib/app/contexte';

// Toujours calculée à la visite : la page lit la session du coach.
export const dynamic = 'force-dynamic';

// « Ajouter un athlète » (CTS_NOLIO_CADRAGE.md, N2) : le coach remplit le questionnaire à la place de son
// athlète ; le plan se génère sans paiement et rejoint son espace coach. « Nouvel objectif » (N9, PO1, PO2) : le
// questionnaire court, son profil repris du dernier objectif ; seules sa charge du moment (préremplie depuis Nolio) et
// la course se demandent. Une course de préparation s'ajoute à son objectif en cours (sous la 8.x : sous la 9.x, la course de préparation n'est pas portée, décision 220 du coach,
// 24/11/2026 ; lib/app/cacherSousLaV1.ts : son onglet n'est plus là).
export default async function NouvelAthlete({ searchParams }: { searchParams: Recherche }) {
  const coach = await exigerCoach();
  // Les mots du questionnaire de la semaine (lib/app/motsDuQuestionnaire.ts) : « Ta semaine prochaine » sous la 8.x, « Ton point du dimanche » sous le moteur 9.0.
  const v9 = await moteurEstV9().catch(() => false);
  const r = await searchParams;
  const suite = typeof r.athlete === 'string' ? await questionnairePrerempli(coach.compteId, r.athlete) : null;
  // OM1 : l'objectif demandé par le coaché, ses réponses à relire ; sa trace part avec la demande.
  const demande = suite && typeof r.demande === 'string' ? await demandeDuCoach(coach.compteId, r.demande) : null;
  // Le questionnaire court pour tout athlète connu, sa demande comprise ; sans profil, son profil d'abord (décision coach
  // du 23/10/2026), prérempli de sa demande s'il en a fait une.
  const court = Boolean(suite?.profilConnu);
  // PLUS DE LONG QUESTIONNAIRE POUR UNE COURSE (coach, 27/12/2026) : profil connu, un trail se génère depuis la page de l'athlète (seul ce qui manque se saisit sur sa carte), et
  // « Modifier » mène à l'écran du plan, où chaque ligne se corrige. Il ne reste que le premier profil, la route, une demande du coaché et un plan acheté.
  if (v9 && suite && court && !demande && r.discipline !== 'route') {
    redirect(typeof r.modifier === 'string' ? lienDuPlan(r.modifier) : `/app/coach/athlete/${suite.athlete.id}#courses-nolio`);
  }
  // « Modifier l'objectif » (décision coach du 22/10/2026) : ses réponses à lui, sa course comprise ; celles que le moteur
  // tient à jour (parametres.champs : sa charge relue au départ) l'emportent sur celles de la création.
  // Un plan acheté (PL6, décision coach du 04/11/2026 au soir, « A ») : depuis « Chiffres › Plans », avant son départ ;
  // sans fiche, le questionnaire entier, ses réponses à lui ; sa formule reste celle de son achat.
  const achete = !suite && typeof r.modifier === 'string' ? await planAchete(r.modifier) : null;
  const aModifier = achete ?? (suite && !demande && typeof r.modifier === 'string' && suite.athlete.objectifs.some((o) => o.plan_id === r.modifier)
    ? (await clientService().from('plans').select('id, intake, parametres, demarre_le, course_nom').eq('id', r.modifier)
      .eq('compte_id', coach.compteId).maybeSingle()).data
    : null);
  const dureeAchetee = achete ? String({ ...achete.intake, ...((achete.parametres.champs ?? {}) as Record<string, unknown>) }.duree_mois ?? '') : '';
  const pm = (aModifier?.parametres ?? null) as Record<string, unknown> | null;
  // Son profil de coureur, modifiable ici (décision coach du 23/10/2026) ; « Modifier l'objectif » le donne à sa
  // préparation en cours, dès la semaine suivante.
  const profilFiche = suite ? await profilDeLaFiche(suite.athlete.id) : {};
  const traceDonnee = Boolean(pm?.plage_dominante || pm?.bande_majeure);
  // Une course de Nolio, depuis sa fiche (« Créer l'objectif », décision coach du 22/10/2026) : la course déjà remplie.
  const usr = suite?.athlete.nolio_athlete_id;
  const courseDemandee = !demande && typeof r.course === 'string' ? r.course : null;
  // Ou une course du calendrier de son app (« app_… »), lue seulement dans le compte de cette fiche.
  const c = courseDemandee?.startsWith('app_')
    ? (suite?.athlete.compte_id ? await courseDeSonApp(suite.athlete.compte_id, courseDemandee).catch(() => null) : null)
    : usr && courseDemandee ? await courseNolio(usr, courseDemandee).catch(() => null) : null;
  const deNolio = c ? {
    course_nom: c.nom, date_course: c.date, ...(c.distance_km ? { distance_km: String(c.distance_km) } : {}),
    ...(c.dplus_m ? { dplus_m: String(c.dplus_m) } : {}), ...(c.dmoins_m ? { dmoins_m: String(c.dmoins_m) } : {}),
    ...(c.chrono ? { temps_cible: c.chrono } : {}),
  } : null;
  // La course de la demande acceptée reliée à sa fiche (dossier unique, étape 6) : le formulaire s'ouvre rempli (nom, date, distance, D+), le coach
  // valide et ajoute le chrono. Rien n'est créé tout seul ; rien sans course (« pas encore de course »), ni quand cet objectif existe déjà.
  const demandeAcceptee = suite && !demande && !c && !aModifier && !achete ? await demandeDeLAthlete(suite.athlete.id) : null;
  const deLaDemande = (() => {
    const course = courseDeLaDemande(demandeAcceptee?.reponses.objectif);
    if (!course || !suite) return null;
    const dejaCree = suite.athlete.objectifs.some((o) => o.course_date === course.date_course || o.course_nom.trim().toLowerCase() === course.course_nom.trim().toLowerCase());
    return dejaCree ? null : course;
  })();
  // La discipline (décision coach du 23/10/2026, « deux entrées ») : demandée (?discipline=route), ou celle de l'objectif
  // modifié, de la demande, de la course de Nolio (10, 21 ou 42 km presque sans dénivelé).
  const formatConnu = String((aModifier ? { ...(aModifier.intake as Record<string, unknown>), ...((pm?.champs as Record<string, unknown>) ?? {}) }
    : demande?.champs ?? {})?.format ?? '');
  const routeNolio = c ? formatRouteDe(c.distance_km, c.dplus_m, c.nom) : null;
  // Le choix du coach l'emporte (« il faut que je puisse choisir route ou trail », 27/11/2026) ; sans choix, ce que la course ou la fiche disent.
  const route = r.discipline !== 'trail' && (r.discipline === 'route' || formatConnu.startsWith('R') || Boolean(routeNolio));
  const lienDiscipline = (d: 'trail' | 'route') => `/app/coach/nouveau?athlete=${suite?.athlete.id}${typeof r.course === 'string' ? `&course=${r.course}` : ''}&discipline=${d}`;
  const discipline: 'trail' | 'route' = route ? 'route' : 'trail';
  const jour = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date());
  const enCours = suite?.athlete.objectifs.find((o) => o.course_date >= jour) ?? null;
  // Sous la 9.x (décision 241) : un nouvel objectif reprend par défaut la semaine de celui en cours (jours, sortie longue, séances), pas celle de la fiche.
  const semaineDeLObjectifEnCours = v9 && suite && enCours && !aModifier && !demande
    ? semaineReprise(((await clientService().from('plans').select('parametres').eq('id', enCours.plan_id).maybeSingle()).data?.parametres as { champs?: Record<string, unknown> } | null)?.champs)
    : {};
  return (
    <CadreCoach actif="athletes" titre={aModifier ? `Modifier ${aModifier.course_nom}` : suite ? `Nouvel objectif ${route ? 'route' : 'trail'} pour ${suite.athlete.nom}` : 'Ajouter un athlète'}
      surtitre={achete ? `Plan acheté${achete.nom ? ` · ${achete.nom}` : ''}` : 'Athlète coaché'}
      retour={{ href: achete ? '/app/coach/chiffres?partie=plans' : aModifier ? `/app/coach/plan/${aModifier.id}` : suite ? `/app/coach/athlete/${suite.athlete.id}` : '/app/coach',
        libelle: achete ? 'Les acheteurs' : aModifier ? String(aModifier.course_nom) : suite ? suite.athlete.nom : 'Mes athlètes' }}>
      <div className="max-w-3xl">
        <div className="mb-6">
          <p className="text-gris">
            {achete
              ? achete.demarre_le
                ? 'Sa préparation est partie dans Nolio : ce plan acheté ne se modifie plus ici (ni sa date ni sa distance). Vois avec lui au cas par cas.'
                : `Plan acheté, pas encore parti : tout se modifie, comme pour un coaché avant son départ. Sa formule${dureeAchetee ? ` de ${dureeAchetee} mois` : ''} reste celle de son achat. Son invitation dans Nolio et son départ suivent la nouvelle date, tout seuls.${traceDonnee ? ' Sa trace est gardée si tu n’en donnes pas d’autre.' : ''}`
              : aModifier
              ? !aModifier.parametres
                ? v9 ? 'Ancien format, envoyé en entier : à l’enregistrement, il passe au format actuel, et tout se modifie comme pour les autres. Ses semaines déjà dans Nolio restent ; génère ensuite son plan.'
                : 'Ancien format, envoyé en entier : à l’enregistrement, il passe au format semaine par semaine, et tout se modifie comme pour les autres. Ses semaines déjà dans Nolio restent ; démarre-le ensuite dans Nolio.'
              : `${aModifier.demarre_le
                ? v9 ? 'Il est en route : les semaines déjà écrites restent. Sa date, sa distance et son format ne changent plus.'
                : 'Il est en route : les semaines déjà écrites restent, les suivantes suivront tes réponses. Sa date, sa distance et son format ne changent plus. Sa charge est celle de son départ : corrige-la seulement si elle était fausse, la suite s’ajuste déjà chaque dimanche sur ce qu’il fait.'
                : v9 ? 'Tout se modifie. Un départ déjà programmé s’annule : tu génèreras son plan.' : 'Tout se modifie. Un départ déjà programmé s’annule : tu redémarreras l’objectif après.'}${traceDonnee ? ' Sa trace est gardée si tu n’en donnes pas d’autre.' : ''}`
              : ''}
            {!aModifier && deNolio ? `${c?.nom} vient ${c?.origine === 'app' ? 'de son app' : 'de Nolio'} : la course est remplie, relis ${routeNolio ? 'sa date et le chrono visé' : 'sa distance, son dénivelé et le temps visé'}. ` : ''}
            {aModifier ? '' : demande
              ? `Sa demande du ${new Date(demande.cree_le).toLocaleDateString('fr-FR')} : ${court ? 'relis ses réponses, corrige si besoin, et lance l’objectif' : 'son profil de coureur d’abord, prérempli de sa demande ; sa course ensuite'}.${demande.gpx_chemin ? ' Sa trace part avec la demande.' : ''}`
              : court
              ? (suite?.initial as Record<string, unknown> | undefined)?.volume_hebdo_actuel && (suite?.initial as Record<string, unknown> | undefined)?.sortie_longue_actuelle
                ? 'Son profil est déjà rempli : seule la course est demandée.'
                : 'Son profil est déjà rempli : il reste la course, et sa charge du moment, que je n’ai pas pu lire.'
              : suite
              ? 'Son profil de coureur d’abord, une seule fois : sa semaine habituelle. Sa course ensuite.'
              : 'Remplis le questionnaire avec ses réponses. L’objectif se crée sans paiement et rejoint ton espace coach.'}
          </p>
          {suite && !aModifier && !demande && (
            <div role="group" aria-label="Trail ou route" className="mt-4 inline-flex p-1 rounded-champ bg-sauge gap-1">
              {(['trail', 'route'] as const).map((d) => (
                <Link key={d} href={lienDiscipline(d)} aria-current={discipline === d ? 'true' : undefined}
                  className={`inline-flex items-center min-h-11 px-5 rounded-champ text-sm ${discipline === d ? 'bg-blanc text-indigo font-bold shadow-sm' : 'text-gris font-semibold'}`}>
                  {d === 'trail' ? 'Trail' : 'Route'}
                </Link>
              ))}
            </div>
          )}
        </div>
        {court && !aModifier && !demande && preparationsDisponibles(v9) && (
          <div role="group" aria-label="Genre d’objectif" className="inline-flex mb-6 p-1 rounded-champ bg-sauge gap-1">
            <span aria-current="true" className="inline-flex items-center min-h-11 px-4 rounded-champ bg-blanc text-indigo text-sm font-bold shadow-sm">Objectif principal</span>
            {enCours ? (
              <Link href={`/app/coach/plan/${enCours.plan_id}#ajouter-course`} className="inline-flex items-center min-h-11 px-4 rounded-champ text-gris text-sm font-semibold">
                Course de préparation
              </Link>
            ) : (
              <span className="inline-flex items-center min-h-11 px-4 text-gris text-sm font-semibold" title="Sans objectif principal en cours">Course de préparation</span>
            )}
          </div>
        )}
        {suite && court && (
          <div className="mb-6 mx-2 bg-blanc rounded-bloc border border-indigo/[0.08] px-4 py-3">
            <div className="text-t-sur font-bold tracking-[0.12em] uppercase text-vert">Son profil de coureur</div>
            <dl className="pt-1">
              {lignesDuProfil(profilFiche, true).map(([cle, valeur]) => (
                <div key={cle} className="grid grid-cols-[112px_1fr] gap-x-3 py-2 border-b last:border-b-0 border-indigo/[0.06] text-t-detail text-indigo">
                  <dt className="font-semibold text-gris">{cle}</dt><dd>{valeur}</dd>
                </div>
              ))}
            </dl>
            {aModifier && <p className="pt-1 text-t-note leading-relaxed text-gris">{v9 ? 'À l’enregistrement de l’objectif, il reprend ce profil.' : 'À l’enregistrement de l’objectif, sa préparation reprend ce profil dès la semaine suivante.'}</p>}
            <details className="pt-1">
              <summary className="cursor-pointer min-h-11 flex items-center text-t-detail font-bold text-vert">Modifier son profil</summary>
              <div className="pt-2 pb-2"><ProfilAthlete athleteId={suite.athlete.id} profil={profilFiche} rafraichir pointDuDimanche={v9} /></div>
            </details>
          </div>
        )}
        {achete?.demarre_le ? null : suite && !court && !aModifier ? (
          <div className="mx-2 bg-blanc rounded-bloc border border-indigo/[0.08] p-5">
            <ProfilAthlete athleteId={suite.athlete.id} rafraichir pointDuDimanche={v9}
              profil={demande ? Object.fromEntries(Object.entries(demande.champs).filter(([k]) => ['terrain', 'jours_disponibles', 'jour_sl', 'freq_hebdo'].includes(k))) as Record<string, string | string[]> : {}} />
          </div>
        ) : <Questionnaire key={`${discipline}:${JSON.stringify(suite?.profil ?? {})}`} coach court={court} emailCoach={coach.email} athleteId={suite?.athlete.id} demandeId={demande?.id}
          modification={aModifier ? { planId: String(aModifier.id), trace: traceDonnee } : undefined}
          vcMs={suite?.athlete.vc_ms ?? null} discipline={discipline} noteCharge={aModifier ? null : suite?.noteCharge ?? null}
          initial={achete ? { ...reponsesDe(achete.intake), ...reponsesDe(pm?.champs), nom: achete.nom || String(achete.intake.nom ?? '') }
            : aModifier ? { ...reponsesDe(aModifier.intake), ...reponsesDe(pm?.champs), ...suite?.profil, nom: suite?.athlete.nom ?? '' }
            : demande ? { ...demande.champs, ...suite?.profil, nom: suite?.athlete.nom ?? '' }
              : deNolio ? { ...suite?.initial, ...semaineDeLObjectifEnCours, ...deNolio, ...(routeNolio ? { format: routeNolio } : {}) } : deLaDemande ? { ...suite?.initial, ...semaineDeLObjectifEnCours, ...deLaDemande } : suite ? { ...suite.initial, ...semaineDeLObjectifEnCours } : undefined} />}
      </div>
    </CadreCoach>
  );
}
