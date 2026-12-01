/**
 * Une fiche de la bibliothèque dans l'app, composée avec les briques de la trame (docs/TRAME_VISUELLE.md) : bandeau, message
 * clé, photo, carte de lecture, bande indigo. Le texte vient de la page du site (lib/app/ficheNative.ts), jamais recopié.
 */
import clsx from 'clsx';
import s from './habillage/habillage.module.css';
import f from './habillage/fiche.module.css';
import { Bandeau, CoinGratuit, Corps, Page, Titre } from './habillage/Bandeau';
import { BandeIndigo, Bouton, CarteLecture, MessageCle, Verres } from './habillage/Briques';
import type { FicheLue, PhotoFiche } from '@/lib/app/ficheNative';

export default function FicheHabillee({ fiche, photo, retour, coin, textuel }: {
  fiche: FicheLue; photo?: PhotoFiche; textuel?: boolean; retour: { href: string; libelle: string }; coin?: { cas: string; email?: string } | null;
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
        {fiche.retenir && <MessageCle html={fiche.retenir} />}
        <div className={clsx(photo && f.avecPhoto)}>
          {photo && (
            <figure className={clsx(f.photo, photo.format === 'portrait' ? f.portrait : f.paysage)} style={{ '--pos': photo.pos } as React.CSSProperties}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/app/photos/${photo.fichier}.jpg`} alt={photo.alt} loading="eager" />
            </figure>
          )}
          <CarteLecture html={fiche.corps} textuel={textuel} />
        </div>
        {fiche.coaching && <BandeIndigo surtitre="Aller plus loin" titre={fiche.coachingTitre || 'En coaching individualisé'}><Verres html={fiche.coaching} /></BandeIndigo>}
        <p className={s.note}>Ces repères informent, ils ne remplacent pas un avis médical personnalisé.</p>
        <Bouton href="/app/bibliotheque" ton="contour" court>Toutes les fiches</Bouton>
      </Corps>
    </Page>
  );
}
