/**
 * LA PAGE « TON PLAN » (maquette, décision 679 du coach, 17/12/2026) : la vue d'ensemble d'un plan de trail, avant l'achat (à la place
 * de l'aperçu, components/plan/ApercuTonPlan.tsx) et dans l'app (onglet « Mon plan », la semaine en cours placée). Six parties : la course
 * et le plan en une ligne, la frise des étapes, trois chiffres, les rendez-vous, « Vivre ton plan », « Les mots du plan ».
 * Jamais une séance ni le détail d'une semaine : le plan détaillé vit dans Nolio. Aucun texte n'invite à échanger avec le coach.
 * Les données viennent du moteur (lib/tonPlan.ts) ; les briques et les jetons, de la trame
 * (docs/TRAME_VISUELLE.md). Sans état : sert au serveur comme au navigateur.
 */
import clsx from 'clsx';
import { Bandeau, Corps, Page, Titre } from '@/components/app/habillage/Bandeau';
import { BlocSauge, Carte, Reperes, TitreSection } from '@/components/app/habillage/Briques';
import { VIVRE_TON_PLAN, type RendezVousDuPlan, type VueTonPlan } from '@/lib/tonPlan';
import s from './tonPlan.module.css';
import FriseDuPlan from './FriseDuPlan';
import { jourDeLaSemaine, jourEtMois, lundiDe, moisCourt, plage } from './tonPlanDates';

export type EtatTonPlan = { semaine: number } | null;

export default function TonPlan({ plan, enCours = null, retour = null, tete = null, fiche = null, children = null }: {
  plan: VueTonPlan;
  // Dans l'app : la semaine où il en est. Avant l'achat : null.
  enCours?: EtatTonPlan;
  retour?: { href: string; libelle: string } | null;
  // En tête de page, dans l'app : la revérification ou l'arrêt.
  tete?: React.ReactNode;
  // Dans l'app, pour l'acheteur : l'accès à la fiche de sa course, dans le rendez-vous qui en parle.
  fiche?: React.ReactNode;
  // Ce qui suit la page : avant l'achat, la formule, le prix et le paiement.
  children?: React.ReactNode;
}) {
  const n = plan.semaines.length;
  const { mots } = plan;
  const ici = enCours?.semaine ?? null;
  const lundiEnCours = ici ? lundiDe(plan.debut, ici) : null;
  const tests = plan.rendezVous.filter((r) => r.genre === 'test');
  const suite = plan.rendezVous.filter((r) => r.genre !== 'test');
  const passe = (date: string) => Boolean(lundiEnCours && date < lundiEnCours);
  return (
    <Page>
      <Bandeau sousCarte retour={retour}>
        <Titre surtitre={ici ? `Mon plan · semaine ${ici} sur ${n}` : 'Ton plan'} titre={plan.course.nom}>
          <p>{plan.course.format}, {jourDeLaSemaine(plan.course.date)} {jourEtMois(plan.course.date, true)}. {n} semaines à partir du {jourDeLaSemaine(plan.debut)} {jourEtMois(plan.debut)}, {plan.seancesParSemaine} séances par semaine.</p>
        </Titre>
        <Reperes nuit items={[
          { nom: 'Semaines', valeur: String(n) },
          { nom: 'Séances', valeur: String(plan.recoit.seances) },
          { nom: 'Renfos', valeur: String(plan.recoit.renfos) },
        ]} />
      </Bandeau>
      <Corps monte>
        {tete}
        {plan.faitPourToi.length > 0 && (
          <Carte surtitre="Fait pour toi">
            <ul className={s.pour}>{plan.faitPourToi.map((p) => <li key={p}>{p}</li>)}</ul>
          </Carte>
        )}

        <Carte surtitre="Ta préparation" titre={`${['Une', 'Deux', 'Trois', 'Quatre'][plan.etapes.length - 1] ?? plan.etapes.length} étape${plan.etapes.length > 1 ? 's' : ''} jusqu’à ta course`}>
          <FriseDuPlan plan={plan} enCours={ici} />
          {plan.etapes.some((e) => e.texte) && (
            <ol className={s.etapes}>
              {plan.etapes.map((e, i) => {
                const moment = !ici ? null : e.a < ici ? 'faite' : e.de <= ici ? 'enCours' : 'aVenir';
                return (
                  <li key={e.cle} className={clsx(s.etape, moment && s[moment])}>
                    <i className={s.num} aria-hidden>{i + 1}</i>
                    <div>
                      <h4>{e.nom}{moment === 'enCours' && <em>tu es ici</em>}{moment === 'faite' && <span className="sr-only">, faite</span>}</h4>
                      <p className={s.quand}>
                        {e.de === e.a ? `Semaine ${e.de}` : `Semaines ${e.de} à ${e.a}`} · {plage(lundiDe(plan.debut, e.de), lundiDe(plan.debut, e.a, 6))}
                      </p>
                      {e.texte && <p className={s.dit}>{e.texte}</p>}
                      {e.allegees.map((a) => (
                        <div key={a.semaine} className={s.allegeeBloc}>
                          <div><b>Semaine {a.semaine}, allégée</b>{a.texte && <span>{a.texte}</span>}</div>
                        </div>
                      ))}
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </Carte>

        <TitreSection titre="Tes trois chiffres" />
        <div className={s.chiffres}>
          <div className={s.chiffre}><span>Ton départ</span><b>{plan.chiffres.depart}</b><small>par semaine</small></div>
          <div className={s.chiffre}><span>Ta plus grosse semaine</span><b>{plan.chiffres.plusGrosseSemaine}</b><small>au plus haut du plan</small></div>
          <div className={clsx(s.chiffre, s.large)}>
            <span>Ta sortie longue</span>
            <div className={s.deA}><b>{plan.chiffres.slDepart}</b><u aria-hidden /><span className="sr-only">à</span><b>{plan.chiffres.slPlusLongue}</b></div>
            <small>de la première à la plus longue</small>
          </div>
        </div>

        {plan.rendezVous.length > 0 && (
          <>
            <TitreSection titre="Tes rendez-vous" />
            <Carte>
              <ol className={s.rdv}>
                {tests.map((r) => <RendezVous key={`${r.date} ${r.titre}`} r={r} passe={passe(r.date)} />)}
                {plan.noteTests && <li className={s.noteTests}>{plan.noteTests}</li>}
                {suite.map((r) => <RendezVous key={`${r.date} ${r.titre}`} r={r} passe={passe(r.date)} plus={r.genre === 'fiche' ? fiche : null} />)}
              </ol>
            </Carte>
          </>
        )}
        {fiche && !suite.some((r) => r.genre === 'fiche') && <Carte titre="Ta fiche de course">{fiche}</Carte>}

        <TitreSection titre="Vivre ton plan" />
        <Carte>
          <ol className={s.regles}>
            {VIVRE_TON_PLAN.map((r) => <li key={r.titre}><BlocSauge titre={r.titre} className={r.attention ? s.ambre : undefined}><p>{r.texte}</p></BlocSauge></li>)}
          </ol>
        </Carte>

        {mots.length > 0 && (
          <>
            <TitreSection titre="Les mots du plan" />
            <Carte>
              <dl className={s.mots}>
                {mots.map((m) => <div key={m.mot}><dt>{m.mot}</dt><dd>{m.definition}</dd></div>)}
              </dl>
            </Carte>
          </>
        )}

        {children}
      </Corps>
    </Page>
  );
}

function RendezVous({ r, passe, plus = null }: { r: RendezVousDuPlan; passe: boolean; plus?: React.ReactNode }) {
  const [jour] = jourEtMois(r.date).split(' ');
  return (
    <li className={clsx(passe && s.passe)}>
      <span className={clsx(s.jour, r.genre === 'course' && s.sommet)} aria-hidden><b>{jour}</b><span>{moisCourt(r.date)}</span></span>
      <div className={s.rdvTxt}>
        <b>{r.titre}</b>
        <span>{r.semaine ? `La semaine du ${jourEtMois(r.date)}` : `${jourDeLaSemaine(r.date, true)} ${jourEtMois(r.date)}`}</span>
        {r.texte && <p>{r.texte}</p>}
      </div>
      {passe && <span className={s.fait}>Passé</span>}
      {plus && <div className={s.rdvPlus}>{plus}</div>}
    </li>
  );
}

// Le repère de la page de travail : hors maquette, en pointillés.
export function ReperesDeTravail({ children }: { children: React.ReactNode }) {
  return <aside className={s.travail}>{children}</aside>;
}
