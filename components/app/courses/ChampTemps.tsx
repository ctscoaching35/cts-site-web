'use client';

import { useState } from 'react';
import clsx from 'clsx';
import * as Q from '@/lib/questionnairePlan';
import s from '../habillage/habillage.module.css';

// Le temps visé d'une course et ses trois aides, celles du questionnaire du plan (lib/questionnairePlan.ts) : mêmes calculs,
// mêmes mots. Partagé par « Nouvelle course » et par le module « Effort » de la page d'une course (21/12/2026).
// distance, dplus : ceux de la course, tels que saisis ; sans eux, « Choisir ton allure » le dit.
export default function ChampTemps({ temps, onTemps, distance, dplus, sansLibelle = false }: {
  temps: string; onTemps: (t: string) => void; distance: string; dplus: string; sansLibelle?: boolean;
}) {
  const [ref, setRef] = useState({ km: '', dplus: '', h: '', min: '' });
  const champRef = (cle: keyof typeof ref) => (e: React.ChangeEvent<HTMLInputElement>) => setRef((r) => ({ ...r, [cle]: e.target.value }));
  const keCourse = Q.kmEffort(distance, dplus);
  const chronos = keCourse ? Q.quatreChronos(keCourse) : null;
  const chronoRef = Q.chronoDepuisReference({ km: distance, dplus, refKm: ref.km, refDplus: ref.dplus, refHeures: ref.h, refMinutes: ref.min } as never);
  const ecrire = (t: number) => { const c = Q.champsDuChrono(t); return `${c.heures}h${c.minutes.padStart(2, '0')}`; };
  const prendre = (t: number) => onTemps(ecrire(t));
  // Le repli du questionnaire du plan (components/plan/QuestionnairePlan.tsx, « Repli ») : même encadré, même chevron.
  const repli = (titre: string, contenu: React.ReactNode) => (
    <details className="group rounded-bloc border border-bord-champ bg-blanc">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-bloc px-4 py-2 text-t-detail font-semibold text-indigo [&::-webkit-details-marker]:hidden">
        {titre}
        <svg aria-hidden="true" viewBox="0 0 12 12" className="h-3 w-3 shrink-0 text-gris transition-transform group-open:rotate-180"><path d="M2 4.5 6 8.5l4-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </summary>
      <div className="flex flex-col gap-3 border-t border-bord px-4 py-3">{contenu}</div>
    </details>
  );
  const aideCls = 'text-t-detail text-gris leading-relaxed';
  return (
    <>
      <label className={s.champ}>
        {/* Quand le bloc porte déjà ce titre, le libellé reste pour les lecteurs d'écran. */}
        <span className={sansLibelle ? 'sr-only' : undefined}>Temps visé</span>
        <input required value={temps} onChange={(e) => onTemps(e.target.value)} placeholder="2h15" autoComplete="off" inputMode="text" />
      </label>
      <p className={s.aide}>Écris-le comme 5h30, 5:30 ou 90 min.</p>
      <div className="flex flex-col gap-2">
        <p className={aideCls}>Tu ne sais pas ? Trois façons de l’estimer.</p>
        {repli('Une course récente proche', (
          <>
            <p className={aideCls}>Au plus le double de ta course en km-effort (km + D+ / 100).</p>
            <div className={s.deux}>
              <label className={s.champ}>km<input inputMode="decimal" value={ref.km} onChange={champRef('km')} /></label>
              <label className={s.champ}>m D+<input inputMode="numeric" value={ref.dplus} onChange={champRef('dplus')} /></label>
              <label className={s.champ}>h<input inputMode="numeric" value={ref.h} onChange={champRef('h')} /></label>
              <label className={s.champ}>min<input inputMode="numeric" value={ref.min} onChange={champRef('min')} /></label>
            </div>
            {chronoRef !== null && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p role="status" className="text-t-texte text-encre">Sur ta course : <b className="text-indigo">{Q.hm(chronoRef)}</b></p>
                <button type="button" className="min-h-11 cursor-pointer rounded-bouton border border-bord-champ bg-blanc px-4 py-2 text-t-detail font-semibold text-indigo transition-colors" onClick={() => prendre(chronoRef)}>Reprendre ce temps</button>
              </div>
            )}
          </>
        ))}
        {repli('Choisir ton allure', chronos ? (
          <div className="flex flex-col gap-2">
            {chronos.map((t, i) => {
              const choisi = temps === ecrire(t);
              return (
                <button key={Q.NIVEAUX_CHRONO[i]} type="button" aria-pressed={choisi} onClick={() => prendre(t)}
                  className={clsx('flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 rounded-bloc border px-4 py-3 text-left text-t-texte text-encre transition-colors',
                    choisi ? 'border-vert bg-sauge-clair ring-1 ring-vert' : 'border-bord-champ bg-blanc')}>
                  <span>{Q.NIVEAUX_CHRONO[i]}</span>
                  <b className="shrink-0 text-indigo">{Q.hm(t)}</b>
                </button>
              );
            })}
          </div>
        ) : <p className={aideCls}>Indique d’abord les km et le D+ de ta course.</p>)}
        {repli('Regarder du côté de l’ITRA', (
          <p className={aideCls}>
            Compare ta cote ITRA à celles des coureurs des éditions précédentes, et regarde leurs temps.{' '}
            <a href="https://itra.run" target="_blank" rel="noopener" className="font-bold text-vert underline underline-offset-2">itra.run</a>
          </p>
        ))}
      </div>
    </>
  );
}
