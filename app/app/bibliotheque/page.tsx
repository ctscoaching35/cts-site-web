import type { Metadata } from 'next';
import Link from 'next/link';
import clsx from 'clsx';
import s from '@/components/app/habillage/habillage.module.css';
import { Ic, Pastille } from '@/components/app/habillage/Pieces';
import { Bandeau, CoinGratuit, Corps, Page, Titre } from '@/components/app/habillage/Bandeau';
import ToutesLesFiches from '@/components/app/ToutesLesFiches';
import { Demonstration } from '@/components/app/EnTeteApp';
import { ficheParSlug, lireBibliotheque, type Famille } from '@/lib/app/bibliotheque';
import { estGratuit, lireAcces } from '@/lib/app/acces';
import { contexte, initiales, lien, type Recherche } from '@/lib/app/contexte';

export const metadata: Metadata = { title: 'Bibliothèque' };

// La bibliothèque (cadrage, 3.5 ; décisions coach des 07 et 11/10/2026 ; maquette v5 validée le 01/12/2026) : une fiche à la
// une avec sa photo entière, les calculateurs (app gratuite), puis toutes les fiches par famille, avec une recherche. Dans
// l'app payante, toujours ni « Pour ta préparation » en tête ni calculateurs (décisions coach du 20/10/2026 : des doublons ;
// la nutrition se construit depuis Ton jour J, le profil se lit dans l'onglet Profil, et les fiches les ouvrent toujours).
// La fiche à la une : celle de la maquette, avec sa photo ; absente de l'index, elle ne s'affiche pas.
function ALaUne({ familles, suite }: { familles: Famille[]; suite: string }) {
  const fiche = ficheParSlug(familles, 'hydratation');
  if (!fiche) return null;
  return (
    <Link href={`/app/bibliotheque/${fiche.slug}${suite}`} className={clsx(s.une, s.press)}>
      {/* La photo entière, à ses proportions : jamais recadrée. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/app/gourde.jpg" alt="Pause boisson au bord de l’eau, au soleil couchant" width={901} height={1350} />
      <span>
        <span className={s.eyebrow}>À la une</span>
        <b>{fiche.titre}</b>
        <span className={s.d}>{fiche.texte}</span>
      </span>
    </Link>
  );
}

export default async function Bibliotheque({ searchParams }: { searchParams: Recherche }) {
  // L'app gratuite (lot A1) : la même bibliothèque, ouverte au visiteur et au compte gratuit.
  const acces = await lireAcces();
  const familles = lireBibliotheque();
  if (estGratuit(acces)) {
    return (
      <Page>
        <Bandeau sousCarte droite={<CoinGratuit cas={acces.cas} email={acces.email} />}>
          <Titre surtitre="La bibliothèque" titre="Tout pour réussir ta préparation">
            <p>Les fiches de Juliette et Romain, kinés du sport, fondées sur la littérature.</p>
          </Titre>
        </Bandeau>
        <Corps monte>
          <ToutesLesFiches familles={familles} suite="">
            <ALaUne familles={familles} suite="" />
            <div className={s.titreS}><h2>Les calculateurs</h2><span className={s.mq}>avec tes chiffres</span></div>
            <div className={s.duo}>
              <Link href="/app/calculateurs/calculateur" className={clsx(s.pilier, s.v, s.press)}>
                <span className={s.rond}><Ic p="pouls" taille="m" /></span>
                <b>Ton profil de traileur</b>
                <span className={s.t}>Tes tests de terrain donnent ta vitesse critique, ton style et tes zones.</span>
              </Link>
              <Link href="/app/calculateurs/calculateur-nutrition" className={clsx(s.pilier, s.m, s.press)}>
                <span className={s.rond}><Ic p="nutrition" taille="m" /></span>
                <b>Ta nutrition en course</b>
                <span className={s.t}>Tes doses par heure : glucides, sodium, boisson, caféine.</span>
              </Link>
            </div>
          </ToutesLesFiches>
          <p className={s.note}>Chaque fiche s’ouvre dans l’app. Ces repères informent, ils ne remplacent pas un avis médical personnalisé.</p>
        </Corps>
      </Page>
    );
  }
  const ctx = await contexte(searchParams, { sansObjectif: true });
  const params = new URLSearchParams(lien('', ctx).split('?')[1] ?? '').toString();
  const suite = params ? `?${params}` : '';
  return (
    <Page>
      <Bandeau sousCarte accueil={lien('/app', ctx)} droite={<Pastille href={lien('/app/compte', ctx)} initiales={initiales(ctx.plan.athlete.nom)} />}>
        {/* C42 (audits du 05/11/2026) : les prénoms à l'écrit, pour tous ; « tes coachs » contredisait l'avertissement de
            l'acheteur (« sans échange avec un coach »). */}
        <Titre surtitre="La bibliothèque" titre="Tout pour réussir ta préparation">
          <p>Les fiches de Juliette et Romain, kinés du sport, fondées sur la littérature.</p>
        </Titre>
      </Bandeau>
      {ctx.demonstration && <Demonstration ctx={ctx} />}
      <Corps monte={!ctx.demonstration}>
        <ToutesLesFiches familles={familles} suite={suite}>
          <ALaUne familles={familles} suite={suite} />
        </ToutesLesFiches>
      </Corps>
    </Page>
  );
}
