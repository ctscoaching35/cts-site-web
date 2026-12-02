'use client';

import { useState } from 'react';
import { Bouton } from '@/components/app/habillage/Briques';
import c from './carteIdentite.module.css';

// Un bloc de la carte d'identité : sa lecture (passée en `lecture`), le bouton « Modifier » et, ouverts par lui, les champs
// (les formulaires existants, en enfants). essai : l'aperçu avec des données inventées ; les champs s'ouvrent mais restent éteints.
export default function VoletModifier({ lecture, children, essai = false }: { lecture: React.ReactNode; children: React.ReactNode; essai?: boolean }) {
  const [ouvert, setOuvert] = useState(false);
  return (
    <>
      {lecture}
      <div className={c.pied}>
        <Bouton ton="contour" court aria-expanded={ouvert} onClick={() => setOuvert((o) => !o)}>{ouvert ? 'Fermer' : 'Modifier'}</Bouton>
      </div>
      {ouvert && (
        <div className={c.volet}>
          {essai && <p className={c.apercu}>Aperçu avec des données inventées : rien ne s’enregistre ici.</p>}
          <fieldset disabled={essai}>{children}</fieldset>
        </div>
      )}
    </>
  );
}
