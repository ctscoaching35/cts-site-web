'use client';
/**
 * Le sélecteur de date de l'app (demande du coach, 01/12/2026) : à la place du calendrier du navigateur, un calendrier aux
 * couleurs de l'app, le même partout. Il garde le format des champs natifs : « AAAA-MM-JJ », ou « AAAA-MM-JJThh:mm » pour
 * la date avec l'heure ; les appelants n'ont rien à changer à ce qu'ils lisent et enregistrent.
 */
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import clsx from 'clsx';
import s from './habillage.module.css';

const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const JOURS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
const deux = (n: number) => String(n).padStart(2, '0');
const iso = (a: number, m: number, j: number) => `${a}-${deux(m + 1)}-${deux(j)}`;

function lire(v: string): { a: number; m: number; j: number; h: number; mn: number } | null {
  const r = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(v);
  if (!r) return null;
  return { a: +r[1]!, m: +r[2]! - 1, j: +r[3]!, h: r[4] ? +r[4] : 12, mn: r[5] ? +r[5] : 0 };
}

function texte(v: string, avecHeure: boolean): string {
  const d = lire(v);
  if (!d) return '';
  const jour = new Date(d.a, d.m, d.j).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  return avecHeure ? `${jour} à ${deux(d.h)} h ${deux(d.mn)}` : jour;
}

export default function SelecteurDate({ valeur, onValeur, type = 'date', min, max, requis = false, desactive = false, id, className, placeholder = 'Choisir une date' }: {
  valeur: string; onValeur: (v: string) => void; type?: 'date' | 'datetime-local'; min?: string; max?: string;
  requis?: boolean; desactive?: boolean; id?: string; className?: string; placeholder?: string;
}) {
  const avecHeure = type === 'datetime-local';
  const idAuto = useId();
  const racine = useRef<HTMLSpanElement>(null);
  const fenetre = useRef<HTMLDivElement>(null);
  const [ouvert, setOuvert] = useState(false);
  const [enHaut, setEnHaut] = useState(false);
  const actuel = lire(valeur);
  const aujourdhui = new Date();
  const [vue, setVue] = useState({ a: actuel?.a ?? aujourdhui.getFullYear(), m: actuel?.m ?? aujourdhui.getMonth() });
  const [heure, setHeure] = useState({ h: actuel?.h ?? 12, mn: actuel?.mn ?? 0 });

  useEffect(() => {
    if (!ouvert) return;
    const dehors = (e: MouseEvent) => { if (racine.current && !racine.current.contains(e.target as Node)) setOuvert(false); };
    const echap = (e: KeyboardEvent) => { if (e.key === 'Escape') setOuvert(false); };
    document.addEventListener('mousedown', dehors);
    document.addEventListener('keydown', echap);
    return () => { document.removeEventListener('mousedown', dehors); document.removeEventListener('keydown', echap); };
  }, [ouvert]);

  // Ouvre vers le haut quand il manque de la place en bas de l'écran.
  useLayoutEffect(() => {
    if (!ouvert || !racine.current || !fenetre.current) return;
    const r = racine.current.getBoundingClientRect();
    const h = fenetre.current.offsetHeight;
    setEnHaut(window.innerHeight - r.bottom < h + 12 && r.top > h + 12);
  }, [ouvert, vue]);

  const ouvrir = () => {
    if (desactive) return;
    const d = lire(valeur);
    if (d) { setVue({ a: d.a, m: d.m }); setHeure({ h: d.h, mn: d.mn }); }
    setOuvert((o) => !o);
  };

  const hors = (a: number, m: number, j: number) => {
    const k = iso(a, m, j);
    return Boolean((min && k < min.slice(0, 10)) || (max && k > max.slice(0, 10)));
  };
  const poser = (a: number, m: number, j: number, h = heure.h, mn = heure.mn) => {
    onValeur(avecHeure ? `${iso(a, m, j)}T${deux(h)}:${deux(mn)}` : iso(a, m, j));
  };
  const choisir = (j: number) => { poser(vue.a, vue.m, j); if (!avecHeure) setOuvert(false); };
  const changerHeure = (h: number, mn: number) => {
    setHeure({ h, mn });
    const d = lire(valeur);
    if (d) poser(d.a, d.m, d.j, h, mn);
  };
  const mois = (pas: number) => setVue((v) => {
    const n = new Date(v.a, v.m + pas, 1);
    return { a: n.getFullYear(), m: n.getMonth() };
  });

  const premier = (new Date(vue.a, vue.m, 1).getDay() + 6) % 7;
  const nbJours = new Date(vue.a, vue.m + 1, 0).getDate();
  const jourAuj = iso(aujourdhui.getFullYear(), aujourdhui.getMonth(), aujourdhui.getDate());
  const choisi = actuel ? iso(actuel.a, actuel.m, actuel.j) : '';
  const lib = texte(valeur, avecHeure);

  return (
    <span className={s.selDate} ref={racine}>
      <button type="button" id={id} className={clsx(s.selDateBtn, !lib && s.selDateVide, className)} onClick={ouvrir} disabled={desactive}
        aria-haspopup="dialog" aria-expanded={ouvert}>
        <span>{lib || placeholder}</span>
        <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.5" rx="3" /><path d="M3.5 10h17M8 3v4M16 3v4" /></svg>
      </button>
      {requis && <input className={s.selDateRequis} tabIndex={-1} aria-hidden="true" required readOnly value={valeur} onChange={() => {}} />}
      {ouvert && (
        <div className={clsx(s.selDateFenetre, enHaut && s.selDateHaut)} ref={fenetre} role="dialog" aria-label="Choisir une date" id={idAuto}>
          <div className={s.selDateTete}>
            <button type="button" onClick={() => mois(-1)} aria-label="Mois précédent"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 6l-6 6 6 6" /></svg></button>
            <b>{MOIS[vue.m]} {vue.a}</b>
            <button type="button" onClick={() => mois(1)} aria-label="Mois suivant"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 6l6 6-6 6" /></svg></button>
          </div>
          <div className={s.selDateGrille} role="grid">
            {JOURS.map((j, i) => <span key={i} className={s.selDateJs} aria-hidden="true">{j}</span>)}
            {Array.from({ length: premier }, (_, i) => <span key={`v${i}`} />)}
            {Array.from({ length: nbJours }, (_, i) => {
              const j = i + 1;
              const k = iso(vue.a, vue.m, j);
              return (
                <button key={j} type="button" disabled={hors(vue.a, vue.m, j)} onClick={() => choisir(j)}
                  className={clsx(s.selDateJour, k === choisi && s.selDateChoisi, k === jourAuj && s.selDateAuj)}
                  aria-label={new Date(vue.a, vue.m, j).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
                  aria-pressed={k === choisi}>{j}</button>
              );
            })}
          </div>
          {avecHeure && (
            <div className={s.selDateHeure}>
              <span>Heure</span>
              <select value={heure.h} onChange={(e) => changerHeure(+e.target.value, heure.mn)} aria-label="Heure">
                {Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{deux(h)}</option>)}
              </select>
              <b>h</b>
              <select value={heure.mn} onChange={(e) => changerHeure(heure.h, +e.target.value)} aria-label="Minutes">
                {Array.from({ length: 12 }, (_, i) => i * 5).map((m) => <option key={m} value={m}>{deux(m)}</option>)}
              </select>
            </div>
          )}
          <div className={s.selDatePied}>
            {!requis && valeur ? <button type="button" onClick={() => { onValeur(''); setOuvert(false); }}>Effacer</button> : <span />}
            <button type="button" disabled={hors(aujourdhui.getFullYear(), aujourdhui.getMonth(), aujourdhui.getDate())}
              onClick={() => { poser(aujourdhui.getFullYear(), aujourdhui.getMonth(), aujourdhui.getDate()); if (!avecHeure) setOuvert(false); }}>Aujourd’hui</button>
            {avecHeure && <button type="button" className={s.selDateOk} onClick={() => setOuvert(false)}>Valider</button>}
          </div>
        </div>
      )}
    </span>
  );
}
