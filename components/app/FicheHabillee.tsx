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
import type { FicheLue, PhotoFiche } from '@/lib/app/ficheNative';

export default function FicheHabillee({ fiche, photo, retour, coin }: {
  fiche: FicheLue; photo?: PhotoFiche; retour: { href: string; libelle: string }; coin?: { cas: string; email?: string } | null;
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
        {fiche.retenir && (
          <aside className={f.cle}>
            <span className={f.cleEtiquette}>À retenir</span>
            <p dangerouslySetInnerHTML={{ __html: fiche.retenir }} />
          </aside>
        )}
        <div className={clsx(photo && f.avecPhoto)}>
          {photo && (
            <figure className={clsx(f.photo, photo.format === 'portrait' ? f.portrait : f.paysage)} style={{ '--pos': photo.pos } as React.CSSProperties}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/app/photos/${photo.fichier}.jpg`} alt={photo.alt} loading="eager" />
            </figure>
          )}
          <article className={clsx(f.fiche, s.press)} dangerouslySetInnerHTML={{ __html: fiche.corps }} />
        </div>
        {fiche.coaching && <section className={clsx(f.bande, s.contours)} dangerouslySetInnerHTML={{ __html: fiche.coaching }} />}
        <p className={s.note}>Ces repères informent, ils ne remplacent pas un avis médical personnalisé.</p>
        <Link href="/app/bibliotheque" className={clsx(f.retourBiblio, s.press)}>Toutes les fiches</Link>
      </Corps>
    </Page>
  );
}
