'use client';

import Link from 'next/link';
import clsx from 'clsx';
import s from '@/components/app/habillage/habillage.module.css';
import { Bandeau, Corps, Page, Titre } from '@/components/app/habillage/Bandeau';

// La page d'erreur de l'app (B-AT-65, audit du 03/11/2026) : en français, dans l'app, avec « Réessayer » et le retour à
// l'accueil. Avant, la page par défaut de Next, en anglais, sans rien pour revenir.
export default function Erreur({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <Page className={s.etroite}>
      <Bandeau>
        <Titre titre="Cette page n’a pas pu s’afficher">
          <p>Un service ne répond pas pour l’instant. Réessaie dans un moment ; tes séances, elles, sont toujours dans Nolio.</p>
        </Titre>
      </Bandeau>
      <Corps>
        <button type="button" onClick={() => reset()} className={clsx(s.btn, s.press)}>Réessayer</button>
        <Link href="/app" className={clsx(s.btn, s.contour, s.press)}>Retour à l’accueil</Link>
      </Corps>
    </Page>
  );
}
