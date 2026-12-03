import Link from 'next/link';
import clsx from 'clsx';
import s from '@/components/app/habillage/habillage.module.css';
import { Bandeau, Corps, Page, Titre } from '@/components/app/habillage/Bandeau';

// La page introuvable de l'app (§8, point 1, audit du 03/11/2026) : en français, dans l'app.
export default function Introuvable() {
  return (
    <Page className={s.etroite}>
      <Bandeau sousCarte>
        <Titre titre="Cette page n’existe pas"><p>Le lien est peut-être ancien. Ton accueil, lui, est toujours là.</p></Titre>
      </Bandeau>
      {/* Rien n'est posé sur le vide (trame, principe 3) : le bouton vit dans une carte, qui monte sur le bandeau. */}
      <Corps monte>
        <section className={s.carte}>
          <Link href="/app" className={clsx(s.btn, s.press)}>Retour à l’accueil</Link>
        </section>
      </Corps>
    </Page>
  );
}
