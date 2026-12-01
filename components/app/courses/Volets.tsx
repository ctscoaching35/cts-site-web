'use client';

import { useEffect, useState } from 'react';
import s from '../habillage/habillage.module.css';
import { Ic, type PICTOS } from '../habillage/Pieces';

// Les trois volets d'une fiche de course (maquettes v4 et v5) : Parcours, Effort, Nutrition. Les trois contenus sont rendus
// par la page ; on n'en montre qu'un. Une adresse qui vise une partie (#jour-j, #nutrition) ouvre son volet.
export type Volet = { cle: string; titre: string; picto: keyof typeof PICTOS; ancre: string; contenu: React.ReactNode };

export default function Volets({ volets }: { volets: Volet[] }) {
  const [ouvert, setOuvert] = useState(volets[0]!.cle);
  useEffect(() => {
    const viser = () => {
      const v = volets.find((x) => `#${x.ancre}` === window.location.hash);
      if (v) setOuvert(v.cle);
    };
    viser();
    window.addEventListener('hashchange', viser);
    return () => window.removeEventListener('hashchange', viser);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <div className={s.volets}>
        <div className={s.seg3} role="tablist" aria-label="Les volets de la fiche">
          {volets.map((v) => (
            <button key={v.cle} type="button" role="tab" id={`onglet-${v.cle}`} aria-controls={v.ancre} aria-selected={ouvert === v.cle}
              onClick={() => setOuvert(v.cle)}><Ic p={v.picto} />{v.titre}</button>
          ))}
        </div>
      </div>
      {volets.map((v) => (
        <div key={v.cle} id={v.ancre} role="tabpanel" aria-labelledby={`onglet-${v.cle}`} className={s.volet} hidden={ouvert !== v.cle}>
          {v.contenu}
        </div>
      ))}
    </>
  );
}
