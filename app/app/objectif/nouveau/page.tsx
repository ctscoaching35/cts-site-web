import { moteurEstV9 } from '@/lib/app/moteurEnLigne';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Carte, LIEN, Surtitre } from '@/components/app/Ui';
import { BlocSauge, Bouton } from '@/components/app/habillage/Briques';
import { Bandeau, Corps, Page, Titre } from '@/components/app/habillage/Bandeau';
import habillage from '@/components/app/habillage/habillage.module.css';
import { notFound, redirect } from 'next/navigation';
import ProfilAthlete from '@/components/app/ProfilAthlete';
import Questionnaire from '@/components/plan/Questionnaire';
import { questionnairePrerempli, reponsesSansLaCourse } from '@/lib/app/coaching';
import { contexte, lien, plansDuCompte } from '@/lib/app/contexte';
import { demonstrationOuverte } from '@/lib/app/demonstrationPorte';
import { ficheDuCompte } from '@/lib/app/demandes';
import { lignesDuProfil, profilDeLaFiche } from '@/lib/app/profilEntrainement';
import { clientServeur, supabaseConfigure } from '@/lib/app/supabase';
import { planOuvert } from '@/lib/planAcces';

export const dynamic = 'force-dynamic';
// Le chemin d'avant reste écrit : il reviendra peut-être avec les semaines automatiques.
const DEMANDE_DU_COACHE_RETIREE: boolean = true;
// Depuis les plans figés (19/12/2026), un acheteur passe par le questionnaire des plans (/plan) : l'ancien formulaire ne
// s'ouvre plus pour lui.
const ANCIEN_ACHAT_RETIRE: boolean = true;
export const metadata: Metadata = { title: 'Nouvel objectif' };

// « Nouvel objectif » dans l'app (CTS_NOLIO_CADRAGE.md, OM1, décision coach du 19/10/2026) : le questionnaire,
// prérempli des dernières réponses, la course à remplir. Un acheteur paie sa nouvelle préparation ; un coaché envoie sa
// demande à son coach, qui la relit et lance l'objectif.
export default async function NouvelObjectif({ searchParams }: { searchParams: Promise<{ majeur?: string; discipline?: string }> }) {
  // Les mots du questionnaire de la semaine (lib/app/motsDuQuestionnaire.ts) : « Ta semaine prochaine » sous la 8.x, « Ton point du dimanche » sous le moteur 9.0.
  const v9 = await moteurEstV9().catch(() => false);
  // La démonstration (développement seulement, sans Supabase) : l'aiguillage, dans la version et au jour simulés ; le
  // questionnaire, qui part vers le paiement ou chez le coach, ne s'y ouvre pas.
  if (!supabaseConfigure() && demonstrationOuverte()) return demonstration(searchParams);
  if (!supabaseConfigure()) notFound();
  const supabase = await clientServeur();
  const { data } = await supabase.auth.getClaims();
  const compteId = data?.claims?.sub as string | undefined;
  if (!compteId) redirect('/app/connexion?suite=/app/objectif/nouveau');
  const fiche = await ficheDuCompte(compteId);
  // Un coaché ne propose plus d'objectif (coach, 08/12/2026 : « libres de rentrer leurs objectifs, faire leurs fiches, ils n'ont pas besoin de moi ») : une ancienne adresse mène à « Ajouter une course ».
  if (fiche && DEMANDE_DU_COACHE_RETIREE) redirect('/app/courses?ajout=1');
  if (!fiche && ANCIEN_ACHAT_RETIRE) redirect((await planOuvert()) ? '/plan?depuis=app' : '/app/courses?ajout=1');
  // D'abord l'aiguillage, objectif majeur ou course de préparation ; le questionnaire ensuite (?majeur=1). Un coaché
  // (décision coach du 20/10/2026 : « parle bien d'objectifs majeurs »), et un acheteur, pour qu'il n'achète pas une
  // préparation pour une course qui s'ajoute gratuitement à la sienne (décision coach du 20/10/2026, les nuances des plans).
  const recherche = await searchParams;
  // Un coaché choisit d'emblée trail ou route (décision coach du 23/10/2026, « deux entrées ») ; un acheteur, le trail.
  const route = Boolean(fiche) && recherche.discipline === 'route';
  if (recherche.majeur !== '1') {
    const aujourdhui = new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris' }).format(new Date());
    const enCours = (await plansDuCompte(compteId)).some((p) => p.course_date >= aujourdhui);
    return <Aiguillage enCours={enCours} coache={Boolean(fiche)} />;
  }
  let initial: Record<string, string | string[]>;
  let depuisNolio = false;
  // PO1 : un coaché qui a déjà un objectif garde son profil ; seules sa charge du moment et sa course se demandent.
  let court = false;
  if (fiche) {
    const suite = await questionnairePrerempli(fiche.coach_id, fiche.id);
    initial = suite?.initial ?? { nom: fiche.nom };
    depuisNolio = Boolean(suite?.nolio);
    court = Boolean(suite?.profilConnu);
  } else {
    const dernier = (await plansDuCompte(compteId)).filter((p) => !p.coache).pop();
    const { data: p } = dernier ? await supabase.from('plans').select('intake').eq('id', dernier.id).maybeSingle() : { data: null };
    const { data: compte } = await supabase.from('comptes').select('nom').eq('id', compteId).maybeSingle();
    initial = { ...reponsesSansLaCourse(p?.intake), nom: String(compte?.nom ?? ''), email: String(data?.claims?.email ?? '') };
  }
  return (
    <Cadre retour={{ href: '/app/plan', libelle: 'Ta préparation' }} surtitre={`Nouvel objectif majeur${route ? ' · route' : fiche ? ' · trail' : ''}`}>
      {/* Q3 et Q4 (audits du 05/11/2026) : « ‹ Ta préparation » dans le bandeau, et les titres de l'app. */}
      <Carte className="space-y-2">
        <p className="text-t-texte text-gris leading-relaxed">
            {fiche
              ? court
                ? `Ton profil d’entraînement part avec ta demande (ci-dessous) : seules ta charge du moment${depuisNolio ? ' (reprise de tes séances Nolio : vérifie-la)' : ''} et ta course sont demandées. Je relis ta demande et je lance ta préparation.`
                : 'D’abord ton profil de coureur, une seule fois ; ta course ensuite. Je relis ta demande et je lance ta préparation.'
              : 'Tes réponses du dernier plan sont reprises : mets à jour ce que tu cours en ce moment et saisis ta course.'}
          </p>
          {/* OM4 : un objectif majeur à la fois ; une course avant l'objectif en cours est une course de préparation. */}
          <p className="text-t-texte text-gris">
            Une course avant ton objectif en cours ? Ajoute-la plutôt comme course de préparation, dans ton objectif. Un
            objectif après lui démarre le lundi qui suit ta récupération.
          </p>
      </Carte>
        {/* Son profil d'entraînement, montré (décision coach du 20/10/2026 : « le coureur n'a jamais de visu sur son
            profil ») et modifiable dans son onglet Profil. */}
        {fiche && court && (
          <Carte>
            <Surtitre>Ton profil d’entraînement</Surtitre>
            <dl className="pt-1">
              {lignesDuProfil(await profilDeLaFiche(fiche.id)).map(([cle, valeur]) => (
                <div key={cle} className="grid grid-cols-[112px_1fr] gap-x-3 py-2 border-b last:border-b-0 border-sauge text-t-detail text-indigo">
                  <dt className="font-semibold text-gris">{cle}</dt><dd>{valeur}</dd>
                </div>
              ))}
            </dl>
            <Link href="/app/profil#profil-entrainement" className={LIEN}>Le modifier dans ton onglet Profil ›</Link>
          </Carte>
        )}
        {/* Le profil d'abord (décision coach du 23/10/2026) : sans lui, son formulaire ; une fois enregistré, la page se
            recharge sur le questionnaire court. */}
        {fiche && !court ? (
          <Carte className="space-y-3">
            <Surtitre>Ton profil de coureur, d’abord</Surtitre>
            <p className="text-t-texte text-gris leading-relaxed">
              Une seule fois : ta semaine habituelle. Tes prochains objectifs ne demanderont plus que ta
              course et ta charge du moment. Tu le retrouves dans ton onglet Profil.
            </p>
            <ProfilAthlete profil={await profilDeLaFiche(fiche.id)} pourMoi rafraichir pointDuDimanche={v9} />
          </Carte>
        ) : fiche
          // Son adresse part avec les réponses : le moteur l'exige à la vérification et le questionnaire ne la demande pas à un coaché (08/12/2026) ; la demande ne la garde pas (app/app/objectif/demande/route.ts).
          ? <Questionnaire coach demande emailCoach={String(data?.claims?.email ?? '')} court={court} athleteId={fiche.id} initial={initial} discipline={route ? 'route' : 'trail'} />
          : <Questionnaire initial={initial} />}
    </Cadre>
  );
}

// Le cadre de la page : le bandeau (retour, surtitre, titre « Ta prochaine course »), puis le corps.
function Cadre({ retour, surtitre, titre = 'Ta prochaine course', children }: {
  retour: { href: string; libelle: string }; surtitre: string; titre?: string; children: React.ReactNode;
}) {
  return (
    <Page className={habillage.etroite}>
      <Bandeau retour={retour}><Titre surtitre={surtitre} titre={titre} /></Bandeau>
      <Corps>{children}</Corps>
    </Page>
  );
}

// Objectif majeur ou course de préparation : une définition, puis deux chemins. Sans objectif majeur à venir, une course
// de préparation n'a pas encore où s'ajouter. Un acheteur : ce que chaque chemin lui apporte (une nouvelle préparation,
// ou une course ajoutée gratuitement) ; un coaché : son coach relit.
// liens : en démonstration, les adresses qui gardent son état (sans elle, celles de l'app).
function Aiguillage({ enCours, coache, liens = {} }: {
  enCours: boolean; coache: boolean; liens?: { plan?: string; majeur?: string; route?: string };
}) {
  // Q4 (audits du 05/11/2026) : les boutons de l'app (un seul vert).
  const plan = liens.plan ?? '/app/plan';
  const majeur = liens.majeur ?? '/app/objectif/nouveau?majeur=1';
  const route = liens.route ?? '/app/objectif/nouveau?majeur=1&discipline=route';
  return (
    <Cadre retour={{ href: plan, libelle: 'Ta préparation' }} surtitre="Nouvel objectif majeur">
      <Carte className="space-y-3">
        <p className="text-t-texte text-gris leading-relaxed">
          Un objectif majeur, c’est la course que toute ta préparation vise : une à trois par saison. Les autres courses
          de ta saison sont des courses de préparation : elles se glissent dans ta préparation, sans la changer.
        </p>
        {/* Le corps des pages (trame, §5) : les deux chemins, chacun dans son bloc sauge ; rien n'est posé sur le fond de la page. */}
        <BlocSauge>
          {coache ? (
            <div className={habillage.actions}>
              <Bouton href={majeur}>Un trail</Bouton>
              <Bouton href={route} ton="contour">Une course sur route</Bouton>
            </div>
          ) : (
            <Bouton href={majeur}>C’est mon objectif majeur</Bouton>
          )}
          {coache && <p className="text-t-detail text-gris">C’est mon objectif majeur : un trail, ou un 10 km, un semi ou un marathon.</p>}
          {!coache && <p className="text-t-detail text-gris">Une nouvelle préparation, construite pour cette course.</p>}
        </BlocSauge>
        <BlocSauge>
          {enCours ? (
            <>
              <Bouton href={`${plan}#ajouter-course`} ton="contour">C’est une course de préparation</Bouton>
              {!coache && <p className="text-t-detail text-gris">Elle s’ajoute gratuitement à ta préparation en cours.</p>}
            </>
          ) : (
            <p className="text-t-texte text-gris leading-relaxed">
              {coache ? 'Une course de préparation s’ajoute à ton objectif majeur : propose-le d’abord.'
                : 'Une course de préparation s’ajoute à une préparation : choisis d’abord ton objectif majeur.'}
            </p>
          )}
        </BlocSauge>
        {coache && <p className="text-t-detail text-gris">Je relis chaque objectif majeur avant de le lancer.</p>}
      </Carte>
    </Cadre>
  );
}

// La démonstration : l'aiguillage du plan et de la version simulés ; ?majeur=1, ce que le questionnaire deviendrait.
async function demonstration(searchParams: Promise<Record<string, string | string[] | undefined>>) {
  const ctx = await contexte(searchParams, { sansObjectif: true });
  const r = await searchParams;
  if (r.majeur === '1') {
    return (
      <Cadre retour={{ href: lien('/app/objectif/nouveau', ctx), libelle: 'Nouvel objectif' }} surtitre="Nouvel objectif majeur">
        <Carte>
          <p className="text-t-texte text-gris leading-relaxed">
            Démonstration : le questionnaire d’un nouvel objectif ne s’ouvre qu’avec les comptes ; il part vers le paiement (un
            acheteur) ou chez le coach (un coaché).
          </p>
        </Carte>
      </Cadre>
    );
  }
  return (
    <Aiguillage enCours={!ctx.sansObjectif && ctx.plan.course.date >= ctx.jour} coache={ctx.coache}
      liens={{ plan: lien('/app/plan', ctx), majeur: lien('/app/objectif/nouveau', ctx, { majeur: '1' }),
        route: lien('/app/objectif/nouveau', ctx, { majeur: '1', discipline: 'route' }) }} />
  );
}
