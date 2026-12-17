import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Bandeau, CoinGratuit, Corps, Page, Titre } from '@/components/app/habillage/Bandeau';
import { Carte, Surtitre } from '@/components/app/Ui';
import { pageGratuite } from '@/lib/app/accesGratuit';
import { prixDesFormules } from '@/lib/app/prix';
import { planOuvert } from '@/lib/planAcces';
import { gratuitOuvert } from '@/lib/app/gratuit';
import s from '@/components/app/habillage/habillage.module.css';
import clsx from 'clsx';
import { Bouton, Carte as CarteTrame, TitreSection } from '@/components/app/habillage/Briques';
import { Ic } from '@/components/app/habillage/Pieces';

// Le titre seulement quand l'app gratuite est ouverte pour cette visite : en mode « coupe », la page est introuvable et
// son titre ne transparaît pas (le titre par défaut, comme toute adresse inexistante).
export async function generateMetadata(): Promise<Metadata> {
  return (await gratuitOuvert()) ? { title: 'Aller plus loin' } : {};
}
export const dynamic = 'force-dynamic';

// Retour du coach du 01/12/2026 : tant que les plans ne sont pas en vente (planOuvert faux), cette page ne parle d'aucun
// plan, le coaching seul.
// « ALLER PLUS LOIN » (app gratuite, lot A2 ; maquette « Aller plus loin » validée par le coach le 16/11/2026, qui a demandé de
// mieux valoriser le plan face au coaching : le plan, en tête, sur la carte sombre et grande ; le coaching, plus discret, en
// dessous). Les prix du plan viennent de l'API du moteur (jamais écrits ici) ; sans réponse, la carte s'affiche sans prix. Le
// plan reste fermé jusqu'au lancement (lib/planAcces.ts) : sa carte n'est pas montrée. AUCUN texte du
// plan n'invite à échanger avec le coach. Textes en brouillon, à valider par le coach.
const trait = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

const ATOUTS: { texte: string; icone: React.ReactNode }[] = [
  { texte: 'Il part de ce que tu cours vraiment, et monte d’un cran à la fois.', icone: <path d="M4 20h4v-4h4v-4h4V8h4" {...trait} /> },
  { texte: 'Chaque dimanche, ta semaine suivante est ajustée selon ce que tu as fait.', icone: <><path d="M20 12a8 8 0 1 1-3-6.2" {...trait} /><path d="M20 4v5h-5" {...trait} /></> },
  { texte: 'Construit sur ta course et sur tes zones.', icone: <path d="M3 20 9 9l4 6 3-4 5 9z" {...trait} /> },
  { texte: 'Tes séances dans Nolio, jusqu’à ta montre ; ta préparation dans l’app.', icone: <><rect x="7" y="6" width="10" height="12" rx="3" {...trait} /><path d="M9 6l1-3h4l1 3M9 18l1 3h4l1-3M12 10v2.5l1.5 1" {...trait} /></> },
];

// Le prix de lancement court jusqu'au 28/02/2027 (CLAUDE.md) : la phrase ne se dit plus après.
const FIN_LANCEMENT = '2027-02-28';
const jourParis = () => new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris' }).format(new Date());

export default async function AllerPlusLoin() {
  const acces = await pageGratuite();
  // Un coaché est déjà suivi (coach, 17/12/2026) : l'offre ne lui est plus montrée.
  if (acces.coache) redirect('/app');
  const [prix, ouvert] = await Promise.all([prixDesFormules(), planOuvert()]);
  const formules = prix ? ['3', '4', '6'].filter((m) => typeof prix[m] === 'number') : [];
  return (
    <Page>
      <Bandeau droite={<CoinGratuit cas={acces.cas} email={acces.email} />}>
        <Titre surtitre="Aller plus loin" titre="Tu sais ce que ta course demande. Maintenant, t’y préparer.">
          <p>{ouvert ? 'Deux façons de t’entraîner avec la méthode CTS : celle de deux kinés, adaptée chaque semaine à ce que tu cours.'
            : 'T’entraîner avec la méthode CTS : celle de deux kinés, adaptée chaque semaine à ce que tu cours.'}</p>
        </Titre>
      </Bandeau>
      <Corps>

        {/* Le plan, en tête et en grand. */}
        {ouvert && (
        <section className="bg-indigo text-white rounded-carte p-5 space-y-4 ring-2 ring-menthe">
          <div className="flex items-center justify-between gap-2">
            <Surtitre ton="clair">Le plan adaptatif</Surtitre>
            <span className="text-t-sur font-bold text-indigo bg-white rounded-full px-2.5 py-1">30 places fondatrices</span>
          </div>
          <h2 className="text-t-bande leading-tight font-extrabold">Ton plan jusqu’à ta course, qui s’adapte chaque semaine à ce que tu as couru.</h2>
          <ul className="space-y-3">
            {ATOUTS.map((a) => (
              <li key={a.texte} className="flex items-start gap-3">
                <span className="w-9 h-9 shrink-0 rounded-champ bg-white/10 text-menthe flex items-center justify-center">
                  <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden>{a.icone}</svg>
                </span>
                <span className="text-t-detail leading-snug pt-1.5">{a.texte}</span>
              </li>
            ))}
          </ul>
          {formules.length > 0 && prix && (
            <>
              <div className="grid grid-cols-3 gap-2">
                {formules.map((m) => (
                  <div key={m} className="bg-white/10 rounded-champ px-2 py-3 text-center">
                    <span className="block text-t-sur font-bold text-sur-indigo-discret">{m} mois</span>
                    <span className="block mt-0.5 text-t-bande font-extrabold">{prix[m]}&nbsp;€</span>
                  </div>
                ))}
              </div>
              <p className="text-xs leading-relaxed text-sur-indigo-discret">
                Paiement unique.{jourParis() <= FIN_LANCEMENT ? ' Prix de lancement jusqu’au 28 février 2027.' : ''} La formule qui colle à ta date est proposée d’office.
              </p>
            </>
          )}
          {formules.length === 0 && <p className="text-xs leading-relaxed text-sur-indigo-discret">Paiement unique, en 3, 4 ou 6 mois : la formule qui colle à ta date est proposée d’office.</p>}
          <Link href="/plan" className="flex items-center justify-center min-h-[52px] rounded-champ bg-white text-indigo text-t-fort font-bold">Construire mon plan</Link>
        </section>
        )}

        {/* Le coaching, plus discret. */}
        {/* Trame, §5 : la photo des coachs, en entier, à ses proportions, jamais recadrée ; à côté sur ordinateur, sa
            section à tiret menthe et sa carte. Sans plan en vente, « Demander le coaching » est le seul bouton de la page : le vert. */}
        <div className={s.photoTexte}>
          <figure className={s.photo}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/app/coachs.jpg" alt="Romain et Juliette rient au bord de l’eau après une sortie" width={1200} height={801} />
          </figure>
          <div>
            <TitreSection titre="Le coaching humain" />
            <CarteTrame>
              <h3 className={s.cH}>Un coach qui te suit : la relation, l’échange et son jugement, semaine après semaine.</h3>
              <p className={s.cP}>Pour un objectif qui compte, une situation particulière, ou quand tu veux un suivi humain.</p>
              <p className={s.prix}><b>89&nbsp;€ <small>par mois</small></b></p>
              <Bouton href="/app/coaching" ton={ouvert ? 'contour' : 'vert'}>Demander le coaching</Bouton>
              <p className="text-t-note leading-relaxed"><Link href="/app/le-coaching" className={s.enLigne}>Découvrir les coachs et le suivi ›</Link></p>
              <p className="text-t-note leading-relaxed text-gris">D’abord quelques questions, puis un appel pour voir si on peut travailler ensemble.</p>
            </CarteTrame>
          </div>
        </div>

        {ouvert && (
          <Carte className="space-y-2">
            <Surtitre>Lequel choisir ?</Surtitre>
            <p className="text-t-detail leading-relaxed text-gris">
              Tu cours régulièrement, sans douleur, et tu veux une préparation qui suit ta vraie vie : le plan. Tu veux un suivi humain, ou tu as une douleur, une maladie, une situation particulière : vois d’abord un professionnel de santé si besoin, puis le coaching.
            </p>
          </Carte>
        )}

        {/* Rien n'est posé sur le vide (trame, principe 3) : la phrase de fin vit dans une rangée, qui mène au compte pour un visiteur. */}
        {acces.cas === 'visiteur' ? (
          <nav className={clsx(s.liste, s.seule)} aria-label="Ton compte">
            <Link href="/app/me-connecter"><span><b>Créer mon compte</b><span>Ton profil et tes courses restent à toi{ouvert ? ', plan ou pas' : ''}.</span></span><Ic p="chevron" /></Link>
          </nav>
        ) : (
          <CarteTrame><p className={s.cP}>Ton profil et tes courses restent à toi{ouvert ? ', plan ou pas' : ''}.</p></CarteTrame>
        )}
      </Corps>
    </Page>
  );
}
