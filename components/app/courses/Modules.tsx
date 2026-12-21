'use client';

import { useEffect, useLayoutEffect, useState } from 'react';
import clsx from 'clsx';
import s from '../habillage/habillage.module.css';
import { Ic, type PICTOS } from '../habillage/Pieces';

// Les modules d'une page de course (maquette validée par le coach le 21/12/2026) : chacun est une carte, sa tête se clique
// et son détail se déplie sur place ; plusieurs peuvent rester ouverts. Un module vide dit ce qu'il attend ; un module grisé
// attend une autre information et ne se clique pas. Une adresse qui vise une partie (#parcours, #jour-j, #nutrition) déplie
// son module : les liens déjà partagés continuent de mener au bon endroit.
export type ModuleVu = {
  cle: string; ancre: string; picto: keyof typeof PICTOS; titre: string;
  // neutre : un module qui se règle (inscription, place, course), sans état de remplissage.
  etat: 'vide' | 'grise' | 'partiel' | 'complet' | 'neutre';
  fort: string; sous?: string; pastille?: string; manque?: [string, string];
  // D'autres ancres qui déplient ce module (la course d'un plan sans module « Effort » : #jour-j mène à sa nutrition).
  aussi?: string[];
  contenu: React.ReactNode;
};

const avantPeinture = typeof window === 'undefined' ? useEffect : useLayoutEffect;

export default function Modules({ modules, ouverts = [], surOrdinateur = false }: {
  modules: ModuleVu[];
  // Les modules dépliés à l'arrivée ; surOrdinateur : tous dépliés sur un écran large, repliés en une ligne sur téléphone.
  ouverts?: string[]; surOrdinateur?: boolean;
}) {
  const [vus, setVus] = useState<string[]>(ouverts);
  const basculer = (cle: string) => setVus((v) => (v.includes(cle) ? v.filter((x) => x !== cle) : [...v, cle]));
  avantPeinture(() => {
    if (surOrdinateur && window.matchMedia('(min-width: 1024px)').matches) setVus(modules.map((m) => m.cle));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const viser = () => {
      const h = window.location.hash.replace(/^#/, '');
      const m = modules.find((x) => x.ancre === h || (h === 'effort' && x.ancre === 'jour-j')) ?? modules.find((x) => x.aussi?.includes(h));
      if (!m || m.etat === 'grise') return;
      setVus((v) => (v.includes(m.cle) ? v : [...v, m.cle]));
      requestAnimationFrame(() => document.getElementById(m.ancre)?.scrollIntoView({ block: 'start' }));
    };
    viser();
    window.addEventListener('hashchange', viser);
    return () => window.removeEventListener('hashchange', viser);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      {modules.map((m) => {
        const grise = m.etat === 'grise';
        const ouvert = !grise && vus.includes(m.cle);
        return (
          <section key={m.cle} id={m.ancre} className={clsx(s.mod, m.etat === 'vide' && s.vide, grise && s.grise, ouvert && s.ouvert)}>
            <button type="button" className={s.modTete} aria-expanded={grise ? undefined : ouvert} aria-controls={grise ? undefined : `detail-${m.ancre}`}
              aria-disabled={grise || undefined} onClick={grise ? undefined : () => basculer(m.cle)}>
              <span className={s.modPicto}><Ic p={m.picto} /></span>
              <span>
                <span className={s.modNom}>
                  {m.titre}
                  {m.etat === 'partiel' && <span className={clsx(s.mq, s.ambre)}>{m.pastille ?? 'à compléter'}</span>}
                  {m.etat === 'complet' && <span className={s.mq}><Ic p="coche" taille="xs" />fait</span>}
                  {grise && <span className={clsx(s.mq, s.enAttente)}>en attente</span>}
                </span>
                <span className={s.modFort}>{m.fort}</span>
                {m.sous ? <span className={s.modSous}>{m.sous}</span> : null}
              </span>
              <span className={s.modChev}><Ic p={m.etat === 'vide' ? 'plus' : grise ? 'cadenas' : 'bas'} taille="s" /></span>
            </button>
            {m.manque && !grise && (
              <button type="button" className={s.modManque} onClick={() => basculer(m.cle)}>
                <i><Ic p="plus" taille="xs" /></i>
                <span><b>{m.manque[0]}</b><span>{m.manque[1]}</span></span>
              </button>
            )}
            {!grise && <div id={`detail-${m.ancre}`} className={s.modDetail} hidden={!ouvert}>{ouvert ? m.contenu : null}</div>}
          </section>
        );
      })}
    </>
  );
}
