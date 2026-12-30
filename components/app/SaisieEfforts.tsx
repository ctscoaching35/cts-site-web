'use client';

import { useEffect, useRef } from 'react';
import clsx from 'clsx';
import { relireEffort, type RefusTest } from '@/lib/app/zones';
import s from './habillage/habillage.module.css';
import { Ic } from './habillage/Pieces';

const EFFORTS = [{ titre: 'Effort 1', sens: 'le plus court', duree: '3', distance: '1020' }, { titre: 'Effort 2', sens: 'le plus long', duree: '12', distance: '3480' }] as const;

// La saisie des deux efforts du test de vitesse critique, la même dans les trois apps (maquette validée par le coach le
// 30/12/2026 : des tests refusés sans qu'on comprenne pourquoi). La consigne, une relecture sous chaque effort, et le
// refus là où il faut corriger : sous la case illisible, ou sous les deux efforts quand le calcul ne passe pas.
export default function SaisieEfforts({ noms, valeurs, refus, onChange }: {
  // Le nom (et l'identifiant) des cases : [durée, distance] de chaque effort.
  noms: [[string, string], [string, string]];
  valeurs: [[string, string], [string, string]];
  refus: RefusTest | null;
  onChange: (effort: 0 | 1, champ: 0 | 1, valeur: string) => void;
}) {
  const calcul = useRef<HTMLDivElement>(null);
  // Le refus se montre : le curseur va dans la case à corriger.
  useEffect(() => {
    if (!refus) return;
    if ('calcul' in refus) calcul.current?.scrollIntoView({ block: 'nearest' });
    else document.getElementById(noms[refus.effort][refus.champ === 'duree' ? 0 : 1])?.focus();
    // Les noms des cases ne changent pas.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refus]);
  return (
    <>
      <p className={s.consigne}>Pour chaque effort, écris la <b>durée</b> et la <b>distance</b>.<br />Durée : <b>3</b>, <b>3:30</b> ou <b>3 min 30</b>. Distance en mètres : <b>700</b>.</p>
      {([0, 1] as const).map((i) => {
        const e = EFFORTS[i];
        const ici = refus && 'effort' in refus && refus.effort === i ? refus : null;
        const relu = relireEffort(valeurs[i]);
        const champ = (j: 0 | 1) => {
          const faux = ici?.champ === (j ? 'distance' : 'duree');
          return (
            <label className={clsx(s.champ, faux && s.refus)} htmlFor={noms[i][j]}>
              {j ? 'Distance en mètres' : 'Durée'}
              <input id={noms[i][j]} name={noms[i][j]} value={valeurs[i][j]} onChange={(ev) => onChange(i, j, ev.target.value)}
                placeholder={j ? e.distance : e.duree} inputMode={j ? 'decimal' : 'text'} autoComplete="off"
                aria-invalid={faux || undefined} aria-describedby={faux ? `refus${i}` : undefined} />
            </label>
          );
        };
        return (
          <div key={e.titre} className={s.effort} role="group" aria-labelledby={`effort${i}`}>
            <p className={s.effortT} id={`effort${i}`}>{e.titre} <span>· {e.sens}</span></p>
            <div className={s.deux}>{champ(0)}{champ(1)}</div>
            {ici ? <p role="alert" id={`refus${i}`} className={s.err}>{ici.message}</p>
              : relu && <p className={s.compris}><Ic p="coche" taille="xs" />{relu}</p>}
          </div>
        );
      })}
      {refus && 'calcul' in refus && (
        <div ref={calcul} role="alert" className={s.refusCalcul}><b>Ce test ne peut pas être calculé.</b>{refus.calcul}</div>
      )}
      <p className={s.aide}>D’autres durées marchent : chaque effort de 2 à 15 minutes, au moins 5 minutes d’écart entre les deux.</p>
    </>
  );
}
