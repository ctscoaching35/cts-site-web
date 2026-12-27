import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import clsx from 'clsx';
import { Bandeau, CoinGratuit, Corps, Page, Titre } from '@/components/app/habillage/Bandeau';
import { Bouton, Carte, MessageCle, TitreSection } from '@/components/app/habillage/Briques';
import { Ic } from '@/components/app/habillage/Pieces';
import { pageGratuite } from '@/lib/app/accesGratuit';
import { gratuitOuvert } from '@/lib/app/gratuit';
import { about, offer } from '@/lib/content';
import s from '@/components/app/habillage/habillage.module.css';

// Le titre seulement quand l'app gratuite est ouverte pour cette visite (comme « Aller plus loin »).
export async function generateMetadata(): Promise<Metadata> {
  return (await gratuitOuvert()) ? { title: 'Le coaching CTS' } : {};
}
export const dynamic = 'force-dynamic';

// « Le coaching CTS » (coach, 15/12/2026, option A) : une page, pas un cinquième onglet. Les coachs, ce que contient le suivi
// et le prix, avec les textes du site (lib/content.ts : about, offer), qui restent la seule source. On y vient des encarts « Aller plus
// loin » et du Profil ; le bouton mène au questionnaire (/app/coaching). Aucun plan ici : tant qu'ils ne sont pas en vente, rien
// n'en est dit ; au lancement, cette page rejoindra « Aller plus loin ».
// Les photos (trame, principe 5) : un portrait par coach, montré en entier, à ses proportions (934 × 1400), jamais recadré. Celles
// du site (about.*.photo) montrent les deux coachs de loin : elles ne servent pas ici, le coaching est individuel.
const COACHS = [
  { ...about.juliette, photo: '/app/photos/juliette-marches.jpg', alt: 'Juliette, debout sur des marches, son sac de trail sur le dos' },
  { ...about.romain, photo: '/app/photos/romain-portrait.jpg', alt: 'Romain, debout sur des marches, son sac de trail sur le dos' },
];

export default async function LeCoaching() {
  const acces = await pageGratuite();
  // Un coaché est déjà suivi (coach, 17/12/2026) : l'offre ne lui est plus montrée, comme « Demander le coaching ».
  if (acces.coache) redirect('/app');
  return (
    <Page>
      <Bandeau sousCarte droite={<CoinGratuit cas={acces.cas} email={acces.email} />}>
        <Titre surtitre="Le coaching CTS" titre={offer.title}>
          <p>{about.subtitle}</p>
        </Titre>
      </Bandeau>
      <Corps monte>
        {/* Les deux coachs : leurs cartes montent sur le bandeau. */}
        <div className={s.coachsFiches}>
          {COACHS.map((c) => (
            <article key={c.name} className={clsx(s.carte, s.coachFiche)}>
              <figure>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={c.photo} alt={c.alt} width={934} height={1400} />
              </figure>
              <div>
                <h2 className={s.cH}>{c.name}</h2>
                <p className={s.cT}>{c.role}</p>
                <ul>
                  {c.points.map((p) => <li key={p}>{p}</li>)}
                </ul>
              </div>
            </article>
          ))}
        </div>

        <MessageCle etiquette={about.credential.title} ton="n">{about.credential.body}</MessageCle>

        <TitreSection titre="Ce que contient le suivi" />
        <div className={s.avecCote}>
          <div className={s.principal}>
            <Carte>
              <p className={s.cP}>{offer.subtitle}</p>
              <ul className={s.inclus}>
                {offer.card.features.map((f) => <li key={f}><i aria-hidden><Ic p="coche" taille="xs" /></i><span>{f}</span></li>)}
              </ul>
            </Carte>
          </div>
          <aside className={s.cote}>
            <Carte surtitre="Le coaching individualisé">
              <p className={s.prix}>
                <b>{offer.card.price.replace('€', ' €')} <small>{offer.card.pricePeriod.replace('/ ', 'par ')}</small></b>
                <span>{offer.card.commitment}</span>
                <span>Nombre d’athlètes limité</span>
              </p>
              <Bouton href="/app/coaching">Demander le coaching</Bouton>
              <p className="text-t-note leading-relaxed text-gris">D’abord quelques questions, puis un appel pour voir si on peut travailler ensemble.</p>
            </Carte>
          </aside>
        </div>
      </Corps>
    </Page>
  );
}
