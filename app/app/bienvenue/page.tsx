import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import Installation from '@/components/app/Installation';
import { BOUTON, Carte } from '@/components/app/Ui';
import { Avertissement } from '@/components/app/Texte';
import { BlocSauge } from '@/components/app/habillage/Briques';
import { Bandeau, Corps, Page, Titre } from '@/components/app/habillage/Bandeau';
import s from '@/components/app/habillage/habillage.module.css';
import { entrerDansLePlan } from '@/lib/app/actionsBienvenue';
import { confirmationAVenir } from '@/lib/app/confirmation';
import { confirmationDemandee, invitationAVenir } from '@/lib/app/invitation';
import { contexte, lien, prenom, type Recherche } from '@/lib/app/contexte';
import { dateLongue } from '@/lib/app/plan';
import { donneesTableau } from '@/lib/app/tableauDuPlan';

export const metadata: Metadata = { title: 'Bienvenue' };

// L'écran de bienvenue (cadrage, 2.6), à la première ouverture sur un appareil : la course et
// la date de départ, sur quoi le plan se construit (la couverture du PDF), l'installation sur
// l'écran d'accueil, l'avertissement santé à lire avant d'entrer (un acheteur seulement : les CGV, article 4, y
// renvoient ; un coaché entre directement, décision coach du 20/10/2026).
export default async function Bienvenue({ searchParams }: { searchParams: Recherche }) {
  const ctx = await contexte(searchParams, { sansObjectif: true });
  const { plan } = ctx;
  const entrer = entrerDansLePlan.bind(null, lien('/app', ctx));
  // Un coaché entre directement dans l'app (décision coach du 20/10/2026 : « cette partie n'apporte rien ») ; son
  // installation est dans son Compte.
  if (ctx.coache) redirect(lien('/app', ctx));
  // Un acheteur (décision coach du 20/10/2026, les nuances des plans, point 3 : « l'essentiel », au format de l'app) : sa
  // course et ses chiffres, le début de sa préparation, ce que font Nolio et l'app (décision coach du 21/10/2026),
  // l'installation, l'avertissement santé à lire, « Entrer ». Plus de « fondements » à la première ouverture.
  const nom = prenom(plan.athlete.nom);
  const c = plan.couverture;
  // L'invitation le lundi de la semaine qui précède le départ (décision coach du 04/11/2026 au soir) ; confirmer : ce
  // jour-là, l'app lui demandera si sa charge a changé (un achat fait plus de 3 semaines avant).
  const inviteLe = invitationAVenir(plan.course.date_debut_plan, ctx.jour);
  const confirmer = Boolean(inviteLe && (ctx.demo ? confirmationDemandee(plan.course.date_debut_plan, ctx.demo.achat)
    : await confirmationAVenir(ctx.cle).catch(() => false)));
  // C10 (audits du 05/11/2026) : l'écran revient une fois par appareil (sur iPhone, l'app installée a ses propres cookies :
  // il y redit les consignes d'installation, cadrage 2.6) ; ses deux phrases suivent le moment. La préparation « a
  // commencé » une fois partie ; plus de « Nolio t'écrit dans quelques minutes » une fois l'invitation partie, rien une
  // fois l'athlète dans l'équipe.
  const nolio = (await donneesTableau(ctx).catch(() => null))?.nolio ?? null;
  const commencee = ctx.jour >= plan.course.date_debut_plan;
  return (
    <Page className={s.etroite}>
      {/* C11 : le logo de l'en-tête, sans le disque gris qui n'est pas de la charte. Le nom de l'offre (O1 ; décision coach du 20/10/2026, point 5). */}
      <Bandeau sousCarte accueil={lien('/app', ctx)}>
        <Titre surtitre="Préparation CTS" titre={nom ? `Bienvenue ${nom}` : 'Bienvenue'}>
          <p>{plan.course.nom} · {plan.course.format_clair}</p>
        </Titre>
      </Bandeau>
      <Corps monte>
      <dl className="grid grid-cols-2 gap-2.5">
        {c.reperes.map(([cle, valeur]) => (
          <div key={cle} className="bg-blanc rounded-bloc border border-bord shadow-relief px-3.5 py-3">
            <dt className="text-t-micro font-bold tracking-[0.1em] uppercase text-gris">{cle}</dt>
            <dd className="mt-1 text-t-champ font-extrabold text-indigo leading-snug">{valeur}</dd>
          </div>
        ))}
      </dl>

      <Carte className="text-center">
        {/* Validé par le coach le 05/11/2026 (1A ; « Ta préparation a commencé le … »). */}
        <p className="text-t-fort font-bold text-indigo">{commencee ? `Ta préparation a commencé le ${dateLongue(plan.course.date_debut_plan, true).replace(/^\S+ /, '')}.` : c.debut}</p>
        <p className="mt-1 text-t-detail text-gris">{c.rendez_vous}</p>
      </Carte>

      {/* Le corps des pages (trame, §5) : Nolio et l'app, chacun dans son bloc sauge, côte à côte dès que la place le permet. */}
      <Carte className="text-t-detail text-gris leading-relaxed space-y-2.5">
        <div className="grid gap-2.5 sm:grid-cols-2">
          <BlocSauge titre="Nolio"><p>Tes séances, au jour le jour, jusqu’à ta montre.</p></BlocSauge>
          <BlocSauge titre="L’app CTS"><p>Ta course, ta préparation, tes données et tes fiches.</p></BlocSauge>
        </div>
        {/* B-PL-45 : l'invitation à accepter, dite dès la première ouverture ; une semaine avant le départ pour une
            préparation lointaine. */}
        {nolio !== 'actif' && nolio !== 'sorti' && nolio !== 'arrete' && nolio !== 'coaching' && (
          <p>
            {/* Validé par le coach le 05/11/2026 (1A ; « Nolio t'a écrit »). */}
            {inviteLe ? `Nolio t’écrira le ${dateLongue(inviteLe)}, une semaine avant ta première semaine`
              : nolio === 'invite' || nolio === 'refuse' ? 'Nolio t’a écrit' : 'Nolio t’écrit dans quelques minutes'} :
            accepte son invitation dans l’équipe CTS, ou connecte-toi avec les identifiants reçus. Pense à regarder dans tes indésirables.
            {confirmer && ' Ce jour-là, ton app te demande aussi si ce que tu cours a changé depuis ton achat.'}
          </p>
        )}
      </Carte>

      {/* C11 : sans le titre « Installer l'app », qui redisait le bouton. */}
      <Carte className="space-y-2.5 empty:hidden">
        <Installation />
      </Carte>

      {/* L'avertissement santé : l'encadré d'attention de la trame, la seule zone ambre de la page (le même qu'au compte). */}
      <Avertissement avertissement={plan.avertissement} />

      {/* Q4 : le bouton de l'app ; « Entrer » reste après l'avertissement santé, qui doit être lu (CGV). Dans sa carte : rien sur le vide. */}
      <form action={entrer} className={s.carte}>
        <button type="submit" className={`${BOUTON} w-full`}>Entrer</button>
      </form>
      </Corps>
    </Page>
  );
}
