import Link from 'next/link';
import { tableauClair } from '@/lib/app/tronconsClairs';
import { Suspense, type ReactNode } from 'react';
import clsx from 'clsx';
import { BoutonPartager } from './ActionsDossier';
import { EffortDuJourJ, TypeDeLaCourse } from './BlocsCourse';
import { TeteDeFiche } from './DossierCourse';
import Modules, { type ModuleVu } from './Modules';
import { terrainDuJourJ } from '@/lib/app/effortTerrain';
import { AjouterTrace } from '../GestesEcriture';
import ProfilCourse from '../ProfilCourse';
import RepartitionPentes from '../RepartitionPentes';
import StrategieCourse from '../StrategieCourse';
import { Puces, Tableau } from '../Texte';
import { LIEN } from '../Ui';
import EnTeteCourse, { pavesDeCourse, sousTitreDeCourse } from '../EnTeteCourse';
import type { FichePrep } from '../FichePreparation';
import { Demonstration } from '../EnTeteApp';
import { Bandeau, Corps, Page } from '../habillage/Bandeau';
import { BlocSauge, TitreSection } from '../habillage/Briques';
import { Ic } from '../habillage/Pieces';
import s from '../habillage/habillage.module.css';
import { demonstrationOuverte } from '@/lib/app/demonstrationPorte';
import { lien, type Contexte } from '@/lib/app/contexte';
import type { DemandeCourseLibre, ReponseCourseLibre } from '@/lib/app/courseLibre';
import { lireCourseLibre, modeleCarteDuPlan } from '@/lib/app/coursePlan';
import type { PlaceDansLaPreparation } from '@/lib/app/fichesDuPlan';
import { ANCRES, compteDesModules, modulesDuPlan } from '@/lib/app/modulesFiche';
import { joursEntre, type Plan } from '@/lib/app/plan';
import { silhouette } from '@/lib/app/saison';
import type { Strategie } from '@/lib/app/strategie';

// La page de la course d'un PLAN : l'objectif d'un acheteur ou d'un coaché, et ses courses de préparation. Depuis le 21/12/2026
// elle a la trame de la page d'une course de l'app gratuite (maquette validée par le coach, components/app/saison/
// CalendrierSaison.tsx) : la même tête dans le bandeau, « Sa fiche » en modules qui se déplient sur place (Parcours, Effort,
// Nutrition, les mêmes composants), et à droite (en haut, repliés en une ligne, sur téléphone) ce qui accompagne la course.
// Seuls les modules propres au plan s'y ajoutent : ce que la course demande, « Dans ta préparation », la semaine de course.
//
// LA RÈGLE DES DONNÉES : chaque bloc que le plan a déjà (le profil fin et les pentes, les tronçons, le terrain, ce que la course
// demande, les secteurs clés, le jour J et sa nutrition) garde les données et les textes du plan, tels quels. Un bloc de la
// fiche du gratuit que le plan n'a pas (le type de la course, la grille de l'effort du jour J) vient de POST /v1/course-libre,
// appelé d'ici côté serveur (lib/app/coursePlan.ts) : s'il échoue ou tarde, ce bloc ne s'affiche pas et le reste s'affiche
// tout de suite (Suspense : les modules du plan d'abord, puis les mêmes avec ce que le moteur ajoute). Rien d'inventé : un
// bloc sans donnée ne s'affiche pas, et rien de ce que le plan écrit n'est remplacé par un calcul de l'app gratuite.
type Bloc = { titre: string; puces: string[] };
export type FicheDuPlan = {
  surtitre: string; nom: string; date: string; temps: string;
  // Les chiffres de la course, tels que le plan les écrit (ta_course.lignes).
  lignes: [string, string][];
  profil: Plan['profil']; terrain: Plan['terrain'];
  // Ce que la course demande : le titre de la partie (null : un seul bloc, son titre suffit) et ses blocs.
  exigences: { titre: string | null; blocs: Bloc[] };
  jourJ: Plan['jour_j'];
};

// Q1 (décision coach du 05/11/2026 au soir, « A ») : des mots de coureur hors des noms de séance.
const enMotsDeCoureur = (t: string) => t.replace(/le déterminant physiologique central de ta préparation/g, 'ce qui compte le plus pour ta course');
const pleins = (blocs: (Bloc | null)[]) => blocs.filter((b): b is Bloc => Boolean(b && b.puces.length));

export function ficheDeLObjectif(plan: Plan, jour: string): FicheDuPlan {
  const d = plan.determinants;
  return {
    surtitre: plan.course.date >= jour ? 'Ton dossier de course · objectif majeur' : 'Ton dossier de course',
    nom: plan.course.nom, date: plan.course.date, temps: plan.course.temps_cible, lignes: plan.ta_course.lignes,
    profil: plan.profil, terrain: plan.terrain, jourJ: plan.jour_j,
    exigences: { titre: d.titre, blocs: pleins([{ ...d.physio, puces: d.physio.puces.map(enMotsDeCoureur) }, d.mecanique, d.secteurs_cles]) },
  };
}

// La fiche d'une course de préparation (PO3, /v1/fiche-course) : les mêmes formes, sans les déterminants physiologiques (ceux
// de la préparation). date : celle de la course, au format AAAA-MM-JJ.
export function ficheDePreparation(f: FichePrep, date: string): FicheDuPlan {
  return {
    surtitre: 'Course de préparation', nom: f.course.nom, date, temps: f.course.temps_cible, lignes: f.ta_course.lignes,
    profil: f.profil, terrain: null, jourJ: f.jour_j, exigences: { titre: null, blocs: pleins([f.determinants.mecanique]) },
  };
}

const ligne = (f: FicheDuPlan, cle: string) => f.lignes.find(([c]) => c === cle)?.[1] ?? null;
const sansDenivele = (dplus: string | null) => !dplus || /^0\s*m\b/.test(dplus);
// La distance et le D+ comme le plan les écrit (« 55,6 km · 3 467 m D+ ») ; une course sur route : sa distance seule.
const mesureDe = (f: FicheDuPlan) =>
  [ligne(f, 'Distance'), sansDenivele(ligne(f, 'D+')) ? null : `${ligne(f, 'D+')} D+`].filter(Boolean).join(' · ') || f.nom;
// Le début d'une puce du plan (« Seuil 1 — l'allure de course… ») : ce qu'elle nomme.
const nomDeLaPuce = (p: string) => (p.includes(' — ') ? p.split(' — ')[0]!.trim() : null);

export type FicheDuPlanLue = {
  ctx: Contexte; fiche: FicheDuPlan;
  // Ce qui se dit, et se fait, tant que le plan n'a pas la trace de la course.
  sansTrace: ReactNode;
  // La personne peut donner elle-même ce qui manque (la trace de l'objectif d'un acheteur). Faux : la fiche se lit (une course
  // écrite par le coach n'attend rien du coaché).
  completer: boolean;
  // Ce qui part au moteur (lib/app/coursePlan.ts, demandeDuPlan) ; null : rien à lui demander, ses blocs ne s'affichent pas.
  demande: DemandeCourseLibre | null;
  // L'objectif seul se partage (sa carte part du plan).
  plan?: Plan | null;
  strategie: Strategie | null; calculateur: string; effacer: () => Promise<void>;
};

const PICTO = { parcours: 'fiche', effort: 'pouls', nutrition: 'nutrition' } as const;
const TITRE = { parcours: 'Parcours', effort: 'Effort', nutrition: 'Nutrition' };
const estSemaineDeCourse = (jour: string, date: string) => {
  const restants = joursEntre(jour, date);
  return restants >= 0 && restants <= 7;
};

// « Sa fiche » : les modules de la trame, avec les blocs du plan ; r : ce que le moteur ajoute (null : rien).
function Fiche({ r, ctx, fiche, sansTrace, completer, plan, strategie, calculateur, effacer }: FicheDuPlanLue & { r: ReponseCourseLibre | null }) {
  const { profil, terrain, exigences, jourJ: j } = fiche;
  const t = profil.troncons && { ...profil.troncons, tableau: tableauClair(profil.troncons.tableau) };
  // Une course sur route n'a pas de dénivelé : son Parcours ne réclame pas de trace et ne parle pas de dénivelé.
  const route = sansDenivele(ligne(fiche, 'D+'));
  const resumes = modulesDuPlan({
    mesure: mesureDe(fiche), temps: fiche.temps, trace: !profil.sans_trace, reponse: r, nutrition: strategie?.cartes ?? null,
    completer: completer && !route,
  }).map((m) => (route && m.cle === 'parcours' && !m.manque ? { ...m, sous: '' } : m));
  const compte = compteDesModules(resumes);
  const contenus: Record<'parcours' | 'effort' | 'nutrition', ReactNode> = {
    parcours: (
      <>
        {r && (
          <BlocSauge titre="Le type de ta course" droite={<span className={s.mq}>{Math.round(r.course.densite_mkm)} m D+/km</span>}>
            <TypeDeLaCourse classe={r.course.classe} />
          </BlocSauge>
        )}
        {/* C29 et Q11 (audits du 05/11/2026 ; décision coach du 05/11/2026 au soir, « A ») : sans trace, une phrase de
            coureur à la place des phrases de fichier, et de quoi la donner. Validé par le coach le 05/11/2026 (1A). */}
        <BlocSauge titre={profil.titre}>
          {profil.sans_trace ? sansTrace : (
            <>
              {profil.points && <ProfilCourse points={profil.points} />}
              {profil.pentes && <RepartitionPentes pentes={profil.pentes} />}
            </>
          )}
        </BlocSauge>
        {terrain && <BlocSauge titre={terrain.titre}><p>{terrain.texte}</p></BlocSauge>}
        {t && (t.homogene || t.tableau) && (
          <BlocSauge titre={t.titre}>{t.homogene ? <p>{t.homogene}</p> : t.tableau && <Tableau lignes={t.tableau} />}</BlocSauge>
        )}
      </>
    ),
    effort: r && <BlocSauge titre="Selon le terrain"><EffortDuJourJ effort={r.effort_jour_j} terrain={terrainDuJourJ(r)} /></BlocSauge>,
    nutrition: (
      <BlocSauge titre={j.nutrition.titre}>
        <StrategieCourse lignes={j.nutrition.lignes as [string, string][]} href={calculateur} fiche={(slug) => lien(`/app/bibliotheque/${slug}`, ctx)}
          ultra={Boolean(j.fiche_ultra)} strategie={strategie} effacer={effacer} />
      </BlocSauge>
    ),
  };
  const modules: ModuleVu[] = resumes.map((m) => ({
    ...m, ancre: ANCRES[m.cle], picto: PICTO[m.cle], titre: TITRE[m.cle], contenu: contenus[m.cle],
    // Sans module « Effort » (le moteur n'a rien rendu), l'adresse « Ton jour J » (#jour-j) mène à la nutrition du jour J.
    ...(m.cle === 'nutrition' && !r ? { aussi: [ANCRES.effort] } : {}),
  }));
  // Le module propre au plan : ce que la course demande (ses déterminants, ses secteurs clés), avec les mots du plan.
  if (exigences.blocs.length > 0) {
    const noms = exigences.blocs.flatMap((b) => b.puces.map(nomDeLaPuce));
    const titres = exigences.blocs.map((b) => b.titre);
    const titre = exigences.titre ?? titres[0]!;
    modules.push({
      cle: 'exigences', ancre: 'ce-que-la-course-demande', picto: 'eclair', titre, etat: 'neutre',
      fort: noms.every(Boolean) ? noms.join(' · ') : titres.join(' · '),
      sous: noms.every(Boolean) && exigences.titre ? titres.join(' · ') : undefined,
      contenu: exigences.blocs.map((b) => (
        <BlocSauge key={b.titre} titre={b.titre === titre ? undefined : b.titre}><Puces puces={b.puces} /></BlocSauge>
      )),
    });
  }
  const semaineDeCourse = estSemaineDeCourse(ctx.jour, fiche.date);
  return (
    <>
      <TitreSection titre="Sa fiche"
        droite={completer && !route ? <span className={s.mq}>{compte.complete && <Ic p="coche" taille="xs" />}{compte.texte}</span> : null} />
      {/* En semaine de course, le jour J d'abord : son effort et sa nutrition s'ouvrent. */}
      <Modules ouverts={semaineDeCourse ? ['effort', 'nutrition'] : ['parcours']} modules={modules} />
      {/* La carte de l'objectif seule (celle du lot B) : son type vient du moteur ; sans lui, pas de bouton. */}
      {r && plan && <BoutonPartager modele={modeleCarteDuPlan(plan, r.course.classe)} />}
    </>
  );
}

async function FicheAvecLeMoteur({ moteur, ...p }: FicheDuPlanLue & { moteur: Promise<ReponseCourseLibre | null> }) {
  return <Fiche r={await moteur} {...p} />;
}

// Ce qui se lit, à gauche : la semaine de course quand elle est là, puis « Sa fiche ». Sert à /app/plan/course et, pour un
// coaché, à la page de la course dans son calendrier.
export function SaFicheDuPlan(p: FicheDuPlanLue) {
  // L'appel part tout de suite, en même temps que le reste de la page.
  const moteur = p.demande ? lireCourseLibre(p.demande) : null;
  return (
    <>
      {estSemaineDeCourse(p.ctx.jour, p.fiche.date) && (
        // La carte de l'accueil (« Semaine de course » et le titre du jour J), mise en avant ici.
        <div className="bg-vert text-white rounded-carte shadow-couleur p-[var(--dans)]">
          <span className="block text-t-sur font-bold tracking-[0.14em] uppercase text-white/80 mb-1">Semaine de course</span>
          <h2 className="font-bold text-t-carte">{p.fiche.jourJ.titre}</h2>
        </div>
      )}
      {moteur ? <Suspense fallback={<Fiche r={null} {...p} />}><FicheAvecLeMoteur moteur={moteur} {...p} /></Suspense> : <Fiche r={null} {...p} />}
    </>
  );
}

// Ce qui accompagne, à droite : la course (ses chiffres, ceux du plan) et, pour l'objectif, sa place dans la préparation.
// null quand il n'y a rien à y mettre.
export function CoteDuPlan({ ctx, fiche, place = null, preparation = false }: {
  ctx: Contexte; fiche: FicheDuPlan;
  // Le bloc en cours et la semaine en cours sur le total (null : rien à en dire) ; preparation : la course est l'objectif du plan.
  place?: PlaceDansLaPreparation | null; preparation?: boolean;
}) {
  const modules: ModuleVu[] = [];
  if (pavesDeCourse(fiche.lignes).length > 0) {
    modules.push({
      cle: 'course', ancre: 'la-course', picto: 'objectif', titre: 'La course', etat: 'neutre',
      fort: fiche.nom, sous: sousTitreDeCourse(fiche.lignes),
      contenu: <EnTeteCourse surtitre="" nom={fiche.nom} lignes={fiche.lignes} sansTitre />,
    });
  }
  // Ce que le plan ajoute : sa place dans la préparation, et le chemin vers le jour J.
  if (preparation && joursEntre(ctx.jour, fiche.date) >= 0) {
    const construite = 'Ta préparation est construite pour cette course.';
    modules.push({
      cle: 'preparation', ancre: 'preparation', picto: 'drapeau', titre: 'Dans ta préparation', etat: 'neutre',
      fort: place ? `${place.bloc ? `${place.bloc} · semaine` : 'Semaine'} ${place.numero} sur ${place.total}` : construite,
      sous: place ? construite : undefined,
      contenu: (
        <div className="flex flex-col">
          <Link href={lien('/app/plan', ctx)} className={`${LIEN} justify-between`}>Voir ma préparation<span aria-hidden>›</span></Link>
          <a href={`#${ANCRES.effort}`} className={`${LIEN} justify-between`}>Ton jour J et ta semaine de course<span aria-hidden>›</span></a>
        </div>
      ),
    });
  }
  return modules.length > 0 ? <Modules modules={modules} surOrdinateur /> : null;
}

// La page entière, à son adresse (/app/plan/course) : la tête de la fiche dans le bandeau, puis le corps des pages (§5), ce
// qui se lit à gauche, large, et ce qui accompagne à droite ; sur téléphone, la colonne de droite d'abord, repliée.
export function PageDuPlan({ place = null, preparation = false, ...p }: FicheDuPlanLue & { place?: PlaceDansLaPreparation | null; preparation?: boolean }) {
  const { ctx, fiche } = p;
  const cote = CoteDuPlan({ ctx, fiche, place, preparation });
  const faits = ([['Distance', ligne(fiche, 'Distance')], ['Dénivelé +', sansDenivele(ligne(fiche, 'D+')) ? null : ligne(fiche, 'D+')],
    ['Temps visé', ligne(fiche, 'Temps cible')]] as [string, string | null][])
    .filter((x): x is [string, string] => Boolean(x[1]));
  return (
    <Page>
      <Bandeau accueil={lien('/app', ctx)} retour={{ href: lien('/app/courses', ctx), libelle: 'Tes courses' }}>
        <TeteDeFiche surtitre={fiche.surtitre} nom={fiche.nom} sous={sousTitreDeCourse(fiche.lignes)} jm={joursEntre(ctx.jour, fiche.date)}
          faits={faits} dessin={silhouette(fiche.profil.points)} />
      </Bandeau>
      {ctx.demonstration && demonstrationOuverte() && <Demonstration ctx={ctx} />}
      <Corps className={cote ? clsx(s.avecCote, s.coteDevant) : undefined}>
        {cote && <div className={s.cote}>{cote}</div>}
        <div className={s.principal}><SaFicheDuPlan {...p} /></div>
      </Corps>
    </Page>
  );
}

// Ce que l'objectif dit sans trace, et de quoi la donner (en démonstration, le geste répond que rien ne s'enregistre).
export function SansTraceDeLObjectif({ planId }: { planId: string }) {
  return (
    <>
      <p>Sans la trace GPX de ta course, sa fiche n’a pas encore son profil ni ses tronçons : ta préparation part de son dénivelé total.</p>
      <AjouterTrace planId={planId} />
    </>
  );
}
// C29 (audits du 05/11/2026) : une phrase de coureur ; « Modifier » sa course reprend la trace. Validé par le coach le 05/11/2026 (1A).
export const SANS_TRACE_DE_PREPARATION = (
  <p>Sans la trace GPX de cette course, sa fiche n’a pas son profil ni ses tronçons : donne-la en modifiant ta course, dans « Ta préparation ».</p>
);

// Le dossier de l'objectif d'un acheteur ou d'un coaché (refonte de l'app payante, étape (c) ; maquette « Dossier de course de
// l'objectif » du 16/11/2026), dans la trame du 21/12/2026.
export default function DossierObjectif({ ctx, demande, strategie, calculateur, effacer, place }: {
  ctx: Contexte; demande: DemandeCourseLibre | null; strategie: Strategie | null; calculateur: string; effacer: () => Promise<void>;
  place: PlaceDansLaPreparation | null;
}) {
  return (
    <PageDuPlan ctx={ctx} fiche={ficheDeLObjectif(ctx.plan, ctx.jour)} sansTrace={<SansTraceDeLObjectif planId={ctx.cle} />} completer={!ctx.coache}
      demande={demande} plan={ctx.plan} strategie={strategie} calculateur={calculateur} effacer={effacer} place={place} preparation />
  );
}
