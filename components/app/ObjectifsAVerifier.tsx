import Link from 'next/link';
import clsx from 'clsx';
import { Carte, PastilleDate, Surtitre } from './Ui';
import CoursesDePreparation, { type CourseDePreparation } from './CoursesDePreparation';
import { TEXTE_DANS_LA_RECUPERATION } from '@/lib/app/mineursDesMajeurs';
import { TEXTES_COURSES } from '@/lib/app/sesCourses';
import { dateAbregee } from '@/lib/app/plan';
import { lienDuPlan, TEXTES_PLAN, type EtatDuBouton } from '@/lib/app/ecranPlanCoaching';
import { gestesDeLObjectif, repereDeLObjectif, TEXTES_PAGE_ATHLETE, type VerifObjectif } from '@/lib/app/pageAthleteSimple';

// « SES OBJECTIFS », SUR LA PAGE D'UN ATHLÈTE, SOUS LA 9.x SEULEMENT (décision 220 du coach, 24/11/2026 : seulement ce qui sert à vérifier que tout est rempli). Pour chaque objectif à
// venir : la course, sa date, un repère (« Complet » ou « Il manque : … ») et ce que le moteur lit : sa côte en minutes, ses deux critères, son tapis, la trace de sa course
// (lib/app/pageAthleteSimple.ts, verifierObjectif). Le lien vers la page de l'objectif reste ; les deux boutons « + Objectif » aussi. Ses courses de préparation et ses objectifs passés
// sont dans « Réglages ». Sous la 8.x, la page garde sa carte d'avant. verif : null pour un objectif envoyé en entier (il n'a pas de réponses à vérifier).
// Ce qui manque a son geste, juste dessous (inventaire du 25/11/2026) : « Modifier son profil » pour la côte, les critères et le tapis (il mène à ces champs de la carte
// « Ce que j'ai besoin de savoir », components/app/CarteSavoir.tsx) ; « Ajouter la trace » et « Modifier l'objectif » mènent au questionnaire de l'objectif. La ligne « Semaine » dit ce que le moteur lit
// pour ses jours, sa sortie longue et son nombre de séances : ceux de l'objectif, pas ceux de sa fiche.
// Sans la saison de fond (troisième simplification, lib/app/cacherSousLaV1.ts) : le moteur v1 n'en écrit pas, son lien « en cours » n'est plus ici.
// courses : ses courses de préparation (`parametres.courses_secondaires`), quand l'objectif s'écrit semaine par semaine (sinon `null` : rien à ajouter) ; jour : aujourd'hui, pour ce qui se modifie encore.
// details : la course en une ligne (lib/app/sesCourses.ts) ; mineures : les courses qui tombent dans sa récupération, dites sous lui avec leur ligne (C3).
export type LigneObjectif = { planId: string; nom: string; date: string; principal: boolean; verif: VerifObjectif | null; courses?: CourseDePreparation[] | null; details?: string; mineures?: { planId: string; nom: string; date: string }[];
  // Le plan de coaching de cette course (21/12, 733) : à générer, en brouillon, envoyé, ou « ancien » (déjà lancé semaine par semaine : pas de génération). Absent : rien n'est proposé.
  plan?: EtatDuBouton };

const GESTE = 'inline-flex items-center min-h-10 px-3.5 rounded-champ border border-vert bg-blanc text-vert text-t-detail font-bold';

// plat : sous la 9.x, dans la carte de « Ses objectifs » de la page épurée (03/12/2026), sous le titre de section : « Toutes ses courses, dans l'ordre ».
export default function ObjectifsAVerifier({ athleteId, lignes, jour, plat = false }: { athleteId: string; lignes: LigneObjectif[]; jour: string; plat?: boolean }) {
  const t = TEXTES_PAGE_ATHLETE;
  // La carte d'avant, ou, dans la carte unique, une simple section : la même adresse « ses-objectifs ».
  const Boite = plat ? 'div' : Carte;
  return (
    <Boite id="ses-objectifs" className={plat ? 'space-y-3 scroll-mt-6' : '!p-5 space-y-3 scroll-mt-6'}>
      <div className="flex flex-wrap justify-between items-center gap-3">
        {plat ? <h3 className="text-sm font-extrabold text-indigo">{TEXTES_COURSES.toutes}</h3> : <Surtitre>{t.objectifs}</Surtitre>}
        {/* Deux entrées (décision coach du 23/10/2026) : le trail ou la route (10 km, semi, marathon). */}
        <Link href={`/app/coach/nouveau?athlete=${athleteId}&discipline=route`} className="inline-flex items-center min-h-10 px-3.5 rounded-champ border border-vert text-vert text-t-detail font-bold">
          + Objectif route
        </Link>
        <Link href={`/app/coach/nouveau?athlete=${athleteId}`} className="inline-flex items-center min-h-10 px-3.5 rounded-champ border border-vert text-vert text-t-detail font-bold">
          + Objectif trail
        </Link>
      </div>
      {lignes.length === 0 && <p className="text-sm text-gris">{t.aucunObjectif}</p>}
      {lignes.map((o) => (
        <div key={o.planId} className="rounded-champ border border-indigo/[0.12] text-indigo">
        <Link href={`/app/coach/plan/${o.planId}`} className="block p-3.5 space-y-2">
          <span className="flex items-center gap-3.5">
            <PastilleDate iso={o.date} />
            <span className="flex-1 min-w-0">
              <span className="block text-t-fort font-bold">{o.nom}{o.principal ? ' · objectif principal' : ''}</span>
              {o.details && <span className="block text-t-note text-gris">{o.details}</span>}
              {o.verif ? (
                <span className={clsx('mt-1 inline-flex items-start gap-1.5 text-t-note font-bold px-2.5 py-1 rounded-champ',
                  // Page épurée (03/12/2026, `plat`) : une seule zone ambre sur la page, « À faire pour lui » ; le repère reste, sans ambre.
                  o.verif.complet ? 'bg-sauge text-vert-fonce' : plat ? 'bg-creme text-indigo' : 'bg-ambre-fond text-ambre-texte')}>
                  <span aria-hidden>{o.verif.complet ? '✓' : '!'}</span>{repereDeLObjectif(o.verif)}
                </span>
              ) : o.plan === 'brouillon' || o.plan === 'envoye' ? (
                <span className="mt-1 inline-flex items-start gap-1.5 text-t-note font-bold px-2.5 py-1 rounded-champ bg-sauge text-vert-fonce">
                  {o.plan === 'envoye' ? TEXTES_PLAN.envoyeCourt : 'Plan généré, pas encore dans Nolio'}
                </span>
              ) : <span className="block text-t-note text-gris">{t.envoyeEnEntier}</span>}
            </span>
            <span aria-hidden>›</span>
          </span>
          {/* Page épurée (`plat`) : ces valeurs sont dans « Ce qui fait tourner le moteur » (sa semaine, choix A, ne s'affiche plus) ; chaque info à un seul endroit. */}
          {o.verif && !plat && (
            <span className="block text-t-note text-gris leading-relaxed">
              {o.verif.items.map((i, k) => (
                <span key={i.cle}>
                  {k > 0 && ' · '}
                  <span className={i.valeur === null ? 'font-bold text-ambre-texte' : undefined}>{i.titre} : {i.valeur ?? t.sansValeur}</span>
                </span>
              ))}
            </span>
          )}
        </Link>
        {o.verif && gestesDeLObjectif(o.verif).length > 0 && (
          <div className="flex flex-wrap gap-2 px-3.5 pb-3.5">
            {gestesDeLObjectif(o.verif).map((g) => g === 'profil'
              ? <a key={g} href="#geste-profil" className={GESTE}>{t.modifierProfil}</a>
              : <Link key={g} href={`/app/coach/nouveau?athlete=${athleteId}&modifier=${o.planId}`} className={GESTE}>{g === 'trace' ? t.gesteTrace : t.gesteObjectif}</Link>)}
          </div>
        )}
        {/* Le plan de coaching de cette course : un seul geste selon son état, en contour (un seul bouton vert par page) ; déjà lancé à l'ancienne, une phrase dit pourquoi il n'y en a pas. */}
        {o.plan && o.plan !== 'ancien' && (
          <div className="flex flex-wrap gap-2 px-3.5 pb-3.5">
            <Link href={lienDuPlan(o.planId)} className={GESTE}>
              {o.plan === 'aucun' ? TEXTES_PLAN.generer : o.plan === 'brouillon' ? TEXTES_PLAN.relireEtEnvoyer : TEXTES_PLAN.relire} ›
            </Link>
          </div>
        )}
        {o.plan === 'ancien' && <p className="px-3.5 pb-3.5 text-t-note leading-relaxed text-gris">{TEXTES_PLAN.ancien}</p>}
        {o.mineures?.map((m) => (
          <div key={m.planId} className="mx-3.5 mb-3.5 rounded-champ bg-sauge-clair border border-bord p-3">
            <Link href={`/app/coach/nouveau?athlete=${athleteId}&modifier=${m.planId}`} className="block text-sm font-bold text-indigo">{dateAbregee(m.date, false)} · {m.nom}</Link>
            <p className="mt-0.5 text-t-note leading-relaxed text-gris">{TEXTE_DANS_LA_RECUPERATION(o.nom)}</p>
          </div>
        ))}
        {o.courses && <CoursesDePreparation planId={o.planId} courses={o.courses} jour={jour} />}
        </div>
      ))}
    </Boite>
  );
}
