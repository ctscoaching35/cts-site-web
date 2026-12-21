import type { Metadata } from 'next';
import { lireAcces } from '@/lib/app/acces';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import clsx from 'clsx';
import { Demonstration } from '@/components/app/EnTeteApp';
import { Bandeau, Corps, Page, Titre } from '@/components/app/habillage/Bandeau';
import { Rangee, TitreSection } from '@/components/app/habillage/Briques';
import { Pastille } from '@/components/app/habillage/Pieces';
import s from '@/components/app/habillage/habillage.module.css';
import { demonstrationOuverte } from '@/lib/app/demonstrationPorte';
import { cookies } from 'next/headers';
import PlanAchete from '@/components/app/PlanAchete';
import { COOKIE_PLAN } from '@/lib/app/planChoisi';
import { planAcheteAffiche } from '@/lib/app/planVenduCompte';
import { AjouterCourse, ModifierCourse, ModifierMaCourse, RetirerCourse } from '@/components/app/GestesEcriture';
import { Carte, LIEN, PastilleDate } from '@/components/app/Ui';
import { choisirPlan } from '@/lib/app/actionsPlan';
import { contexte, initiales, lien, plansDuCompte, type PlanDuCompte, type Recherche } from '@/lib/app/contexte';
import { annulerDemande, demanderRetrait } from '@/lib/app/actionsObjectifs';
import { demandesDeLAthlete, estRetrait, ficheDuCompte } from '@/lib/app/demandes';
import { clientServeur, clientService } from '@/lib/app/supabase';
import { aujourdhuiIso, dateLongue, joursEntre, moment } from '@/lib/app/plan';
import { blocsDuPlan, jaugeDuPlan } from '@/lib/app/tableau';
import { donneesTableau, fichesDePreparation, recuperationAvantLObjectif, semainesDetaillees, type CourseSecondaire } from '@/lib/app/tableauDuPlan';
import { BlocsDeLaSaison } from '@/components/app/SaisonDeFond';
import { datesDesFiches, objectifsDeDemonstration } from '@/lib/app/demonstration';
import { moteurEstV9 } from '@/lib/app/moteurEnLigne';
import SemainesDuPlan from '@/components/app/SemainesDuPlan';
import SelecteurPlan from '@/components/app/SelecteurPlan';
import { CarteMontagne } from '@/components/app/TableauDeBord';

export const metadata: Metadata = { title: 'Ta préparation' };

// « Mes objectifs » (OM2, décision coach du 19/10/2026) : chaque objectif majeur du compte (les siens, ceux que son
// coach lui prépare), en cours, à venir ou passé, et ses courses de préparation ; un toucher l'affiche ; les demandes
// d'un coaché en attente, qu'il peut annuler, et la demande de retrait d'un objectif lancé (décision coach du
// 20/10/2026) ; « Nouvel objectif ».
async function mesObjectifs() {
  const { data } = await (await clientServeur()).auth.getClaims();
  const compteId = String(data?.claims?.sub ?? '');
  const liste = await plansDuCompte(compteId);
  const { data: params } = liste.length
    ? await clientService().from('plans').select('id, parametres').in('id', liste.map((p) => p.id))
    : { data: [] };
  // Les saisons de fond ne sont pas des objectifs (décisions coach du 24/10/2026) : « Mon plan » les montre à part.
  const saisons = new Set((params ?? []).filter((p) => (p.parametres as { fond?: unknown } | null)?.fond).map((p) => p.id as string));
  const prep = new Map((params ?? []).map((p) => [p.id as string,
    (((p.parametres as Record<string, unknown> | null)?.courses_secondaires ?? []) as CourseSecondaire[]).slice().sort((a, b) => a.date.localeCompare(b.date))]));
  // L'heure de Paris, comme le reste de l'app (§8, point 8 : en UTC, l'étiquette se trompait entre minuit et 2 h).
  const aujourdhui = aujourdhuiIso();
  const fiche = await ficheDuCompte(compteId);
  return {
    liste: liste.filter((p) => !saisons.has(p.id)).map((p: PlanDuCompte) => ({ ...p, preparations: prep.get(p.id) ?? [] })),
    // Son coaching d'abord (décision coach du 23/10/2026).
    enCours: (liste.find((p) => p.coache && !saisons.has(p.id) && p.course_date >= aujourdhui)
      ?? liste.find((p) => !saisons.has(p.id) && p.course_date >= aujourdhui))?.id ?? null,
    demandes: fiche ? await demandesDeLAthlete(fiche.id) : [],
  };
}

// « Ta préparation » (CTS_NOLIO_CADRAGE.md dans le dépôt du moteur, T1, AP1 ; maquette validée par le coach le
// 19/10/2026 ; Q3, décision coach du 05/11/2026 au soir : un seul nom, le bouton « Voir ma préparation », le titre « Ta
// préparation », le retour « ‹ Ta préparation ») : ouverte depuis l'accueil, sa fiche de course, sa préparation bloc par
// bloc (ce que chaque bloc développe ; décision coach du 19/10/2026, à la place des semaines, de leurs volumes et de leurs
// sorties longues), ses semaines (pour les deux versions depuis le 07/11/2026), ses courses de préparation (O2) ; puis les
// autres objectifs du compte (OM2). Plus de jalons (Q9, « A ») : la montagne et les piliers disent l'avancée, les badges la
// célèbrent.
export default async function Objectif({ searchParams }: { searchParams: Recherche }) {
  // Un plan acheté (687) : la page « Ton plan », la même qu'avant l'achat, avec la semaine en cours.
  const achete = await planAcheteAffiche((await cookies()).get(COOKIE_PLAN)?.value.split('@')[0], async () => {
    const { data } = await (await clientServeur()).auth.getClaims();
    return (await plansDuCompte(String(data?.claims?.sub ?? ''))).some((p) => !p.coache);
  }, aujourdhuiIso());
  if (achete) return <PlanAchete plan={achete} />;
  // Un coaché voit l'app gratuite (décision du coach du 06/12/2026) : l'ancien écran de préparation n'est plus atteignable ; il reste dans le code.
  const acces = await lireAcces();
  if (acces.coache && acces.cas === 'gratuit') redirect('/app');
  const ctx = await contexte(searchParams, { sansObjectif: true });
  const r = await searchParams;
  // Un coaché sans objectif : son accueil, qui dit aussi qu'une demande est partie.
  if (ctx.sansObjectif) redirect(r.demande === 'envoyee' ? '/app?demande=envoyee' : '/app');
  const { plan, jour } = ctx;
  // Sous la 9.x (décision du coach du 25/11/2026, C5) : les courses de préparation sont celles d'un coaché, sans « Comment tu la cours ? » (la v1 ne le lit pas) ; un acheteur n'en a pas.
  const v9 = await moteurEstV9().catch(() => false);
  const d = await donneesTableau(ctx);
  // En démonstration : l'objectif affiché, et l'objectif suivant demandé (?objectif=demande).
  const objectifs = ctx.demonstration ? await objectifsDeDemonstration(ctx, d.courses) : await mesObjectifs();
  // La montagne (déplacée de l'accueil dans l'onglet Plan, maquette du 16/11/2026) : la même avancée que l'accueil.
  const depuisMontagne = ctx.coache ? d.debut ?? null : plan.course.rejoint?.lundi ?? null;
  const jauge = jaugeDuPlan(d.trame, d.realises, jour, depuisMontagne);
  const courseAVenir = plan.course.date >= jour;
  // Les objectifs à venir d'un côté, les passés rangés de l'autre (rien n'est supprimé).
  const partagesParDate = { aVenir: objectifs?.liste.filter((o) => o.course_date >= jour) ?? [], passes: objectifs?.liste.filter((o) => o.course_date < jour) ?? [] };
  const fichesPrepa = ctx.demonstration ? await datesDesFiches(ctx) : await fichesDePreparation(ctx.cle);
  const { course } = plan;
  // Ses semaines (décision coach du 07/11/2026) : la semaine en cours et la suivante telles qu'elles sont dans Nolio ;
  // ni à la main, ni pour une saison de fond, qui n'a pas de semaines une à une (« jamais semaine N sur M »).
  const semaines = !ctx.aLaMain && !plan.fond ? await semainesDetaillees(ctx, d.trame, jour) : null;
  // Un coaché : ses blocs et ses semaines depuis le début de son objectif en cours, jamais avant (lot 2, décision du coach
  // du 12/11/2026 : tous les cas, un objectif enchaîné, un objectif court qui commence en développement ou en spécifique,
  // un coaché qui rejoint) ; enchaîné après une course, sa récupération en première étape. Un acheteur : tous ses blocs.
  const depuis = ctx.coache ? d.debut ?? null : null;
  const recuperation = !ctx.aLaMain && !plan.fond ? await recuperationAvantLObjectif(ctx, depuis) : null;
  return (
    <Page className={plan.fond ? s.etroite : undefined}>
      <Bandeau accueil={lien('/app', ctx)} droite={<Pastille href={lien('/app/compte', ctx)} initiales={initiales(plan.athlete.nom)} />}>
        {plan.fond ? (
          <Titre surtitre="Ta saison de fond" titre={`Saison ${plan.fond.saison}`}>
            {/* Sous la 9.x, la saison est sans fin et ses tests suivent leur propre calendrier (C6, 248). TEXTE : BROUILLON, à valider par le coach. */}
            <p>
              {v9 ? `Depuis le ${dateLongue(plan.fond.debut, true)} : des blocs de quatre semaines, la dernière allégée. Je prépare tes séances chaque dimanche dans Nolio.`
                : `Du ${dateLongue(plan.fond.debut, true)} au ${dateLongue(plan.fond.fin, true)} · tes tests la semaine du ${dateLongue(plan.fond.tests_le, true)}`}
            </p>
          </Titre>
        ) : (
          /* C25 : après la course, « Ta dernière course », comme l'accueil. */
          <Titre surtitre={courseAVenir ? 'Ta préparation' : 'Ta dernière course'} titre={course.nom}>
            <p>
              {dateLongue(course.date, course.date.slice(0, 4) !== jour.slice(0, 4))} · {course.format_clair}{course.dplus_m ? ` · ${Math.round(course.distance_km)} km · ${course.dplus_m.toLocaleString('fr-FR')} m D+` : ' sur route'}
            </p>
          </Titre>
        )}
      </Bandeau>
      {ctx.demonstration && demonstrationOuverte() && <Demonstration ctx={ctx} />}
      {/* Trame, §5 (famille 4) : sur ordinateur, ce qui se lit semaine après semaine à gauche, la montagne et la fiche de course à droite
          (elles restent à l'écran) ; sur téléphone, l'ordre d'avant. La saison de fond garde une colonne lisible. */}
      <Corps className={plan.fond ? undefined : clsx(s.avecCote, s.coteDevant, s.suit)}>
        <div className={s.avant}>
        {/* L'onglet Plan : « Ta préparation » et « Tes données » (le retour « ‹ Accueil » est remplacé par la barre d'onglets). */}
        <SelecteurPlan actif="preparation" ctx={ctx} />
        </div>
        <aside className={s.cote}>

        {/* Ta montagne (ou ta route), puis ta semaine : la montagne ne se lit plus que de la fiche à l'accueil (étape (d)). Un
            programme à la main n'en a pas (jauge nulle : elle suit la trame du moteur). */}
        {!plan.fond && !ctx.aLaMain && (
          <CarteMontagne plan={plan} restants={joursEntre(jour, plan.course.date)} jauge={jauge} etape={moment(plan, jour)}
            coache={Boolean(ctx.coache)} jour={jour} debut={depuisMontagne ?? d.trame.find((l) => l.lundi)?.lundi ?? null}
            bloc={blocsDuPlan(d.trame, plan, jour, depuisMontagne).find((b) => b.moment === 'encours')?.nom ?? null} />
        )}

        {/* Plus de PDF dans l'app (décision coach du 19/10/2026) : la préparation vit et s'ajuste semaine après semaine ;
            l'acheteur garde celui de l'e-mail de bienvenue. */}
        {/* Ce qu'elle contient vraiment, dans l'ordre de ses parties (retour du coach du 20/10/2026) ; C29 : sans trace, ni profil ni
            tronçons. Validé par le coach le 05/11/2026 (1A ; la version sans trace). */}
        {!plan.fond && <Rangee href={lien('/app/plan/course', ctx)} picto="fiche" ton="v" titre="Ta fiche de course"
          detail={plan.profil.sans_trace
            ? 'Déterminants de la performance, stratégie nutritionnelle ; le profil avec sa trace GPX'
            : 'Profil, tronçons, déterminants de la performance, stratégie nutritionnelle'} />}

        {/* « Modifier ma course » (étape 7, lot 2a, décision du coach du 02/12/2026) : un coaché sous la 9.x, son objectif à venir ; jamais un plan acheté. */}
        {ctx.coache && v9 && courseAVenir && !plan.fond && d.nolio !== 'arrete' && (
          <Carte className="!py-1">
            <ModifierMaCourse planId={ctx.cle} course={{
              nom: course.nom, date: course.date, distance_km: course.distance_km, dplus_m: course.dplus_m,
              // Un D− égal au D+ le suit : vide, il le suit encore.
              dmoins_m: course.dmoins_m && course.dmoins_m !== course.dplus_m ? course.dmoins_m : null,
              temps_cible: course.temps_cible, route: (course.format ?? '').startsWith('R'),
            }} />
          </Carte>
        )}
        </aside>
        <div className={s.principal}>

        {r.demande === 'envoyee' && (
          <Carte className="text-sm text-indigo"><p role="status">Ta demande m’est bien arrivée : je la relis et je lance ta préparation.</p></Carte>
        )}

        {plan.fond && !v9 && <BlocsDeLaSaison trame={d.trame} jour={jour} />}

        {/* Ta semaine, avant les blocs (maquette du 16/11/2026) ; S16 (décision coach du 05/11/2026) : la trame semaine par semaine que promettent les CGV ; pour les deux versions
            depuis le 07/11/2026. */}
        {semaines && <SemainesDuPlan trame={d.trame} jour={jour} course={course.date} realises={d.realises}
          encours={semaines.encours} suivante={semaines.suivante} depuis={depuis} reprises={d.reprises} coache={Boolean(ctx.coache)} />}

        {/* Programmé à la main (décision coach du 20/10/2026) : pas de blocs, qui suivent la trame du moteur. */}
        {!ctx.aLaMain && !plan.fond && <div className={s.groupe}>
          <TitreSection titre="Ta préparation, bloc par bloc" />
          {/* C24 : « tes séances s'écrivent chaque dimanche » une seule fois : sous ses semaines, pour les deux versions depuis
              le 07/11/2026 (avant, ici pour un coaché). */}
          <p className={s.note}>Ce que chaque bloc développe, jusqu’à ton jour J.</p>
          <Carte className="!py-1.5">
          <ol>
            {blocsDuPlan(d.trame, plan, jour, depuis, recuperation).map((b) => (
              <li key={b.du} className={clsx('grid grid-cols-[22px_1fr] gap-x-2.5 py-3 border-t border-bord first:border-t-0',
                b.moment === 'encours' && 'bg-sauge-clair -mx-2.5 px-2.5 rounded-bloc border-t-0')}>
                <span aria-hidden className={clsx('mt-0.5 w-[18px] h-[18px] rounded-full flex items-center justify-center',
                  b.moment === 'fait' ? 'bg-vert' : b.moment === 'encours' ? 'bg-vert-fonce' : 'border-2 border-indigo/25')}>
                  {b.moment === 'fait' && (
                    <svg viewBox="0 0 24 24" className="w-3 h-3" fill="none" stroke="white" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5 10 17 19 7" /></svg>
                  )}
                  {b.moment === 'encours' && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                </span>
                <span className="min-w-0">
                  {/* C24 : « tu es ici » en pastille sous le nom, sans se couper ; C4 : les blocs en dates, le J- restant au
                      compte à rebours. */}
                  <span className={clsx('block text-sm text-indigo', b.moment === 'encours' ? 'font-extrabold' : 'font-bold')}>
                    {b.nom}<span className="sr-only">{b.moment === 'fait' ? ', fait' : b.moment === 'encours' ? ', en cours' : ', à venir'}</span>
                  </span>
                  <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="text-xs font-semibold text-gris">{jourEtMois(b.du)} → {jourEtMois(b.au)}</span>
                    {b.moment === 'encours' && <span className="text-t-sur font-bold text-white bg-vert-fonce rounded-full px-2 py-0.5 whitespace-nowrap">tu es ici</span>}
                  </span>
                  {b.texte && <span className="block mt-1 text-t-detail text-gris leading-snug">{b.texte}</span>}
                  {b.travail.length > 0 && (
                    <span className="block mt-1 text-t-detail text-gris leading-snug">
                      <span className="font-semibold text-indigo">Tu travailles :</span> {b.travail.map(enMotsDeCoureur).join(', ')}
                    </span>
                  )}
                  {b.rappel.length > 0 && (
                    <span className="block mt-0.5 text-t-note text-gris leading-snug">En rappel : {b.rappel.map(enMotsDeCoureur).join(', ')}</span>
                  )}
                </span>
              </li>
            ))}
          </ol>
          </Carte>
        </div>}

        {d.ecrit && !plan.fond && (!v9 || ctx.coache) && (
          <div className={s.groupe}>
          <TitreSection titre="Tes courses de préparation" />
          <Carte id="ajouter-course" className="space-y-3 scroll-mt-20">
            {d.courses.map((c) => (
              <div key={`${c.date}-${c.nom}`}>
                <div className="flex items-center gap-3">
                  <PastilleDate iso={c.date} />
                  <span className="flex-1 min-w-0">
                    <span className="block text-sm font-bold text-indigo">{c.nom}</span>
                    <span className="block text-xs text-gris">{c.distance_km} km{c.discipline === 'route' ? ' sur route' : c.dplus_m ? ` · ${c.dplus_m} m D+` : ''}{c.chrono ? ` · objectif ${c.chrono}` : ''}</span>
                  </span>
                  {fichesPrepa.has(c.date) && (
                    <Link href={lien('/app/plan/course', ctx, { course: c.date })} className="shrink-0 inline-flex items-center min-h-11 text-t-detail font-bold text-vert">Sa fiche ›</Link>
                  )}
                </div>
                {c.date > jour && <div className="pl-14 -mt-1 flex flex-wrap gap-x-5"><ModifierCourse planId={ctx.cle} course={c} sansMode={v9} /><RetirerCourse planId={ctx.cle} date={c.date} nom={c.nom} /></div>}
              </div>
            ))}
            {/* C19 : une préparation arrêtée n'ajoute plus de course (le serveur la refuse aussi). */}
            {courseAVenir && d.nolio !== 'arrete' && (
              <>
                <p className="text-xs text-gris leading-relaxed">
                  {ctx.coache
                    ? 'Une course avant ton objectif ? Ajoute-la : j’ajuste les jours autour d’elle (quelques jours plus légers avant, de la récupération après), sans toucher à la suite de ta préparation.'
                    : 'Une course avant ton objectif ? Ajoute-la : les jours autour d’elle sont ajustés (quelques jours plus légers avant, de la récupération après), sans toucher à la suite de ta préparation.'}
                </p>
                <AjouterCourse planId={ctx.cle} sansMode={v9} />
              </>
            )}
          </Carte>
          </div>
        )}

        {/* Q6-d (décision coach du 05/11/2026 au soir, « A ») : à partir de deux objectifs (avant, un acheteur à un seul
            plan lisait « OCC · Affiché ») ; un coaché la garde, avec ses demandes, le retrait et « Proposer un objectif ». */}
        {objectifs && (objectifs.liste.length >= 2 || objectifs.demandes.length > 0 || ctx.coache) && (
          <div className={s.groupe}>
          {/* « Objectif majeur » (décisions coach du 20/10/2026, coachés puis acheteurs) : à ne pas confondre avec les
              courses de préparation. */}
          <TitreSection titre="Tes objectifs majeurs" />
          <Carte className="space-y-2 !py-1.5">
            <ul className="divide-y divide-bord">
              {partagesParDate.aVenir.map((o) => {
                // Un objectif lancé par son coach, encore à venir : l'athlète en demande le retrait, son coach confirme
                // (décision coach du 20/10/2026) ; sa demande en attente, il peut l'annuler.
                const retrait = objectifs.demandes.find((dm) => dm.plan_id === o.id);
                return (
                  <li key={o.id} className="py-1">
                    <form action={choisirPlan.bind(null, o.id)}>
                      <button type="submit" disabled={o.id === ctx.cle}
                        className="w-full min-h-11 flex justify-between items-center gap-3 text-sm text-left disabled:cursor-default">
                        <span className="font-bold text-indigo">{o.course_nom}</span>
                        <span className={o.id === ctx.cle ? 'text-vert font-semibold' : 'text-gris'}>
                          {/* C26 : « Celui-ci », plus « Affiché ». Validé par le coach le 05/11/2026 (1A). */}
                          {o.id === ctx.cle ? 'Celui-ci' : `${o.id === objectifs.enCours ? 'En cours' : 'À venir'} · ${dateLongue(o.course_date, true)}`}
                        </span>
                      </button>
                    </form>
                    {o.coache && o.course_date >= jour && (retrait ? (
                      <div className="flex items-center justify-between gap-3 text-xs">
                        <span className="text-ambre-texte font-semibold">Retrait demandé à ton coach</span>
                        <form action={annulerDemande.bind(null, retrait.id)}>
                          <button type="submit" className="min-h-11 font-bold text-vert">Annuler la demande</button>
                        </form>
                      </div>
                    ) : (
                      // Un geste qui demande confirmation (§8, point 11, audit du 03/11/2026).
                      <details className="text-xs">
                        <summary className="cursor-pointer min-h-11 flex items-center font-semibold text-gris underline underline-offset-2">Demander le retrait de cet objectif</summary>
                        <div className="pb-2 space-y-1.5">
                          <p className="text-gris">Ton coach reçoit ta demande et retire l’objectif ; ta préparation s’arrête alors.</p>
                          <form action={demanderRetrait.bind(null, o.id)}>
                            <button type="submit" className="min-h-11 px-3 rounded-bouton border border-danger/50 font-bold text-danger">Confirmer la demande de retrait</button>
                          </form>
                        </div>
                      </details>
                    ))}
                  </li>
                );
              })}
              {objectifs.demandes.filter((dm) => !estRetrait(dm)).map((dm) => (
                <li key={dm.id} className="py-1">
                  <div className="min-h-11 flex justify-between items-center gap-3 text-sm">
                    <span className="font-bold text-indigo">{String(dm.champs.course_nom ?? '')}</span>
                    <span className="text-gris">En attente de ton coach</span>
                  </div>
                  <form action={annulerDemande.bind(null, dm.id)}>
                    <button type="submit" className="min-h-11 text-xs font-semibold text-gris underline underline-offset-2">Annuler cette demande</button>
                  </form>
                </li>
              ))}
            </ul>
            {/* Ses objectifs passés, rangés (rien n'est supprimé) : repliés, chacun reste cliquable ; jamais dans la liste. */}
            {partagesParDate.passes.length > 0 && (
              <details className="text-sm">
                <summary className="cursor-pointer min-h-11 flex items-center font-semibold text-gris">Passés ({partagesParDate.passes.length})</summary>
                <ul className="divide-y divide-bord">
                  {partagesParDate.passes.map((o) => (
                    <li key={o.id} className="py-1">
                      <form action={choisirPlan.bind(null, o.id)}>
                        <button type="submit" disabled={o.id === ctx.cle}
                          className="w-full min-h-11 flex justify-between items-center gap-3 text-sm text-left disabled:cursor-default">
                          <span className="font-bold text-indigo">{o.course_nom}</span>
                          <span className={o.id === ctx.cle ? 'text-vert font-semibold' : 'text-gris'}>
                            {o.id === ctx.cle ? 'Celui-ci' : dateLongue(o.course_date, true)}
                          </span>
                        </button>
                      </form>
                    </li>
                  ))}
                </ul>
              </details>
            )}
            {/* Q3 : un seul nom par geste ; l'acheteur « Préparer une nouvelle course » (un achat), le coaché « Proposer un
                objectif ». */}
            <Link href={lien('/app/objectif/nouveau', ctx)} className={LIEN}>{ctx.coache ? 'Proposer un objectif ›' : 'Préparer une nouvelle course ›'}</Link>
          </Carte>
          </div>
        )}
        </div>
      </Corps>
    </Page>
  );
}

// « 21 décembre » (C4, audits du 05/11/2026).
const jourEtMois = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', timeZone: 'UTC' }).replace(/^1 /, '1er ');

// AT5 (décision coach du 04/11/2026) : « mécanique », une famille de coach, se dit « force et terrain » au coureur.
const enMotsDeCoureur = (qualite: string) => qualite.replace(/^m[ée]canique/i, (m) => (m[0] === 'M' ? 'Force et terrain' : 'force et terrain'));
