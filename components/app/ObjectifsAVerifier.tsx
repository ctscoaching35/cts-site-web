import Link from 'next/link';
import clsx from 'clsx';
import { PastilleDate } from './Ui';
import { TitreSection } from './habillage/Briques';
import h from './habillage/habillage.module.css';
import type { CourseDePreparation } from './CoursesDePreparation';
import { TEXTE_DANS_LA_RECUPERATION } from '@/lib/app/mineursDesMajeurs';
import { dateAbregee, dateLongue } from '@/lib/app/plan';
import { lienDuPlan, TEXTES_PLAN, type EtatDuBouton, type PlanDUnObjectif } from '@/lib/app/ecranPlanCoaching';
import { gestesDeLObjectif, repereDeLObjectif, TEXTES_PAGE_ATHLETE, type VerifObjectif } from '@/lib/app/pageAthleteSimple';

// « SES COURSES À VENIR » ET « SES PLANS », SUR LA PAGE D'UN ATHLÈTE, SOUS LA 9.x SEULEMENT (maquette validée par le coach le 27/12/2026 ; avant, « Ses objectifs », décision 220 du 24/11/2026).
// À venir : les courses posées dans Nolio ou dans son app (`posees`, leur carte vient de la page) et les objectifs sans plan, dans l'ordre des dates, chacun avec « Générer son plan ».
// Ses plans : ce qui est généré ou envoyé, ce qui est déjà parti semaine par semaine ou en entier, et la course sur route (sans plan). La course mène à la page de son objectif.
// Plus de « + Objectif » ni de « Course secondaire » : une course se pose dans Nolio ou dans son app. Ses courses de préparation et ses objectifs passés sont dans « Réglages ».
// verif : null pour un objectif envoyé en entier (il n'a pas de réponses à vérifier) et pendant la pause. Ce qui manque a son geste, dessous : « Modifier son profil » pour la côte, les critères et le tapis ;
// « Ajouter la trace » et « Modifier l'objectif » mènent au questionnaire de l'objectif. mineures : les courses qui tombent dans sa récupération, dites sous lui (C3).
export type LigneObjectif = { planId: string; nom: string; date: string; principal: boolean; verif: VerifObjectif | null; courses?: CourseDePreparation[] | null; details?: string; mineures?: { planId: string; nom: string; date: string }[];
  // Le plan de coaching de cette course (21/12, 733) : à générer, en brouillon, envoyé, ou « ancien ». Absent : course sur route, rien n'est proposé.
  plan?: EtatDuBouton;
  // Où en est l'envoi (un envoi interrompu se reprend), le nombre de semaines et le jour du clic.
  envoi?: PlanDUnObjectif; semaines?: number; envoyeLe?: string;
  // L'écriture semaine par semaine d'avant (parti le…, ou programmé pour le…), et l'objectif envoyé en entier.
  demarre?: string | null; prevu?: string | null; entier?: boolean };

const GESTE = 'inline-flex items-center min-h-10 px-3.5 rounded-champ border border-vert bg-blanc text-vert text-t-detail font-bold';
// Le geste d'une course à venir : pleine largeur sur téléphone, à droite de la course sur ordinateur.
export const GESTE_PRINCIPAL = 'w-full lg:w-auto shrink-0 inline-flex items-center justify-center min-h-12 px-5 rounded-bouton bg-vert text-blanc text-t-texte font-bold whitespace-nowrap disabled:opacity-45';

// La carte d'une course : sa date, ce qu'on en sait, puis son geste.
export function CarteCourse({ date, href, infos, geste, children }: { date: string; href?: string; infos: React.ReactNode; geste?: React.ReactNode; children?: React.ReactNode }) {
  const contenu = (
    <>
      <PastilleDate iso={date} />
      <span className="flex-1 min-w-0">{infos}</span>
    </>
  );
  const classe = 'flex-1 min-w-0 flex items-start gap-3 text-indigo';
  return (
    <div className="rounded-carte border border-bord bg-blanc p-[var(--dans)] shadow-relief space-y-3">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        {href ? <Link href={href} className={classe}>{contenu}</Link> : <div className={classe}>{contenu}</div>}
        {geste}
      </div>
      {children}
    </div>
  );
}

const ETAT = 'inline-flex items-center gap-1.5 min-h-[26px] px-2.5 rounded-full text-t-note font-bold whitespace-nowrap';
const ETAT_OK = 'bg-sauge text-vert-fonce';
const ETAT_A_REPRENDRE = 'bg-ambre-fond text-ambre-texte border border-ambre-bord';

export default function ObjectifsAVerifier({ athleteId, lignes, jour, posees = [] }: { athleteId: string; lignes: LigneObjectif[]; jour: string; posees?: { date: string; carte: React.ReactNode }[] }) {
  const t = TEXTES_PAGE_ATHLETE;
  // Dans « Ses plans » : un plan généré, une course déjà partie, envoyée en entier, ou sur route.
  const aUnPlan = (o: LigneObjectif) => !o.plan || o.plan !== 'aucun' || Boolean(o.demarre) || Boolean(o.entier);
  const titreDe = (o: LigneObjectif) => (
    <>
      <span className="block text-t-fort font-bold">{o.nom}{o.principal ? ' · objectif principal' : ''}</span>
      {o.details && <span className="block text-t-detail">{o.details}</span>}
    </>
  );
  // Sous la carte : ce qui manque avec son geste, et les courses de sa récupération.
  const sous = (o: LigneObjectif) => (
    <>
      {o.verif && gestesDeLObjectif(o.verif).length > 0 && (
        <div className="flex flex-wrap gap-2">
          {gestesDeLObjectif(o.verif).map((g) => g === 'profil'
            ? <a key={g} href="#geste-profil" className={GESTE}>{t.modifierProfil}</a>
            : <Link key={g} href={`/app/coach/nouveau?athlete=${athleteId}&modifier=${o.planId}`} className={GESTE}>{g === 'trace' ? t.gesteTrace : t.gesteObjectif}</Link>)}
        </div>
      )}
      {o.mineures?.map((m) => (
        <div key={m.planId} className="rounded-champ bg-sauge-clair border border-bord p-3">
          <Link href={`/app/coach/plan/${m.planId}`} className="block text-sm font-bold text-indigo">{dateAbregee(m.date, false)} · {m.nom}</Link>
          <p className="mt-0.5 text-t-note leading-relaxed text-gris">{TEXTE_DANS_LA_RECUPERATION(o.nom)}</p>
        </div>
      ))}
    </>
  );
  const repere = (o: LigneObjectif) => o.verif && (
    // Une seule zone ambre sur la page, « À faire pour lui » : le repère reste, sans ambre.
    <span className={clsx('mt-1 inline-flex items-start gap-1.5 text-t-note font-bold px-2.5 py-1 rounded-champ', o.verif.complet ? ETAT_OK : 'bg-creme text-indigo')}>
      <span aria-hidden>{o.verif.complet ? '✓' : '!'}</span>{repereDeLObjectif(o.verif)}
    </span>
  );
  const aVenir = [
    ...posees,
    ...lignes.filter((o) => !aUnPlan(o)).map((o) => ({
      date: o.date,
      carte: (
        <CarteCourse key={o.planId} date={o.date} href={`/app/coach/plan/${o.planId}`} infos={<>{titreDe(o)}{repere(o)}</>}
          geste={o.prevu
            ? <p className="text-t-detail font-semibold text-vert">Programmé : il démarre tout seul le {dateLongue(o.prevu, true)}.</p>
            : <Link href={lienDuPlan(o.planId)} className={GESTE_PRINCIPAL}>{TEXTES_PLAN.genererSonPlan} ›</Link>}>
          {sous(o)}
        </CarteCourse>
      ),
    })),
  ].sort((x, y) => x.date.localeCompare(y.date));
  const plans = lignes.filter(aUnPlan);
  return (
    <div id="ses-objectifs" className="space-y-[var(--pas)] scroll-mt-6">
      <section id="courses-nolio" className={clsx(h.groupe, 'scroll-mt-6')}>
        <TitreSection titre="Ses courses à venir" droite={<span className="text-t-detail text-gris">Posées dans Nolio ou dans son app.</span>} />
        {aVenir.length === 0 && <p className="text-sm text-gris">{t.aucunObjectif}</p>}
        {aVenir.map((x) => x.carte)}
      </section>
      {plans.length > 0 && (
        <section className={h.groupe}>
          <TitreSection titre="Ses plans" />
          {plans.map((o) => {
            const genere = o.plan === 'brouillon' || o.plan === 'envoye';
            const aReprendre = genere && o.envoi !== 'envoye';
            const source = genere
              ? aReprendre ? t.departAReprendre
                : [o.semaines ? `${o.semaines} semaines` : null, o.envoyeLe ? `envoyées le ${dateLongue(o.envoyeLe.slice(0, 10), true)}` : null].filter(Boolean).join(', ')
              : !o.plan ? 'Course sur route : le moteur n’écrit que des plans de trail.'
                : o.demarre ? `En route dans Nolio, semaine par semaine, depuis le ${dateLongue(o.demarre.slice(0, 10), true)}.`
                  : o.plan === 'ancien' ? TEXTES_PLAN.ancien : t.envoyeEnEntier;
            return (
              <CarteCourse key={o.planId} date={o.date} href={`/app/coach/plan/${o.planId}`}
                infos={<>{titreDe(o)}{source && <span className="block mt-0.5 text-t-note text-gris">{source}</span>}{!genere && repere(o)}</>}
                geste={(
                  <div className="flex flex-wrap items-center justify-between lg:justify-end gap-x-3 gap-y-2">
                    {genere ? (
                      <>
                        <span className={clsx(ETAT, aReprendre ? ETAT_A_REPRENDRE : ETAT_OK)}>{aReprendre ? 'Envoi à reprendre' : TEXTES_PLAN.envoyeCourt}</span>
                        {aReprendre
                          ? <Link href={lienDuPlan(o.planId)} className={GESTE}>{TEXTES_PLAN.reprendreLEnvoi} ›</Link>
                          : <Link href={lienDuPlan(o.planId)} className="inline-flex items-center min-h-11 text-t-detail font-bold text-vert">Voir le plan ›</Link>}
                      </>
                    ) : o.plan && (
                      <>
                        <Link href={`/app/coach/plan/${o.planId}`} className="inline-flex items-center min-h-11 text-t-detail font-bold text-vert">Voir le plan ›</Link>
                        {o.plan === 'aucun' && o.date >= jour && <Link href={lienDuPlan(o.planId)} className={GESTE}>{TEXTES_PLAN.genererSonPlan} ›</Link>}
                      </>
                    )}
                  </div>
                )}>
                {sous(o)}
              </CarteCourse>
            );
          })}
        </section>
      )}
    </div>
  );
}
