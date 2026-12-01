/**
 * Une fiche de la bibliothèque dans l'app, avec le même habillage que les autres pages : bandeau, grande carte de lecture,
 * encadrés (attention, coaching, à retenir). Le texte vient de la page du site (lib/app/ficheNative.ts), jamais recopié.
 */
import Link from 'next/link';
import clsx from 'clsx';
import s from './habillage/habillage.module.css';
import f from './habillage/fiche.module.css';
import { Bandeau, Corps, Page, Titre } from './habillage/Bandeau';
import { CoinGratuit } from './habillage/Bandeau';
import type { FicheLue } from '@/lib/app/ficheNative';

export default function FicheHabillee({ fiche, retour, coin }: {
  fiche: FicheLue; retour: { href: string; libelle: string }; coin?: { cas: string; email?: string } | null;
}) {
  return (
    <Page>
      <Bandeau sousCarte retour={retour} droite={coin ? <CoinGratuit cas={coin.cas} email={coin.email} /> : null}>
        <Titre surtitre={fiche.surtitre ? `Fiche · ${fiche.surtitre}` : 'Fiche'} titre={fiche.titre}>
          {fiche.chapeau && <p>{fiche.chapeau}</p>}
          {fiche.lecture && <span className={clsx(s.mq, f.lecture)}>{fiche.lecture}</span>}
        </Titre>
      </Bandeau>
      <Corps monte>
        <article className={clsx(f.fiche, s.press)} dangerouslySetInnerHTML={{ __html: fiche.corps }} />
        <p className={s.note}>Ces repères informent, ils ne remplacent pas un avis médical personnalisé.</p>
        <Link href="/app/bibliotheque" className={clsx(f.retourBiblio, s.press)}>Toutes les fiches</Link>
      </Corps>
    </Page>
  );
}
