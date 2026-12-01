'use client';

import Link from 'next/link';
import { useState } from 'react';
import clsx from 'clsx';
import s from './habillage/habillage.module.css';
import { Ic, type PICTOS } from './habillage/Pieces';
import type { Famille } from '@/lib/app/bibliotheque';

// Toutes les fiches de la bibliothèque, par famille, avec la recherche qui les filtre par titre et par résumé. Maquette v5
// validée par le coach (01/12/2026) : des familles lisibles, en couleur, ouvertes ; des pastilles pour y aller ; plus de
// nombre de fiches (retour du coach du 01/12/2026 : il évoluera).
// La couleur et le dessin de chaque famille, dans l'ordre de la bibliothèque (maquette v5) ; clair : le texte en blanc.
const FAMILLES: { fond: string; clair: boolean; picto: keyof typeof PICTOS }[] = [
  { fond: '#0C6E5F', clair: true, picto: 'pouls' },
  { fond: '#2F2D4E', clair: true, picto: 'haltere' },
  { fond: '#8C86D9', clair: false, picto: 'lune' },
  { fond: '#E0A12E', clair: false, picto: 'nutrition' },
  { fond: '#E57F4E', clair: false, picto: 'sac' },
  { fond: '#8FD1C3', clair: false, picto: 'drapeau' },
];
const teinte = (i: number) => FAMILLES[i % FAMILLES.length]!;
const norme = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export default function ToutesLesFiches({ familles, suite, children }: { familles: Famille[]; suite: string; children?: React.ReactNode }) {
  const [q, setQ] = useState('');
  const cherche = norme(q.trim());
  const trouvees = cherche
    ? familles.flatMap((f) => f.fiches).filter((f) => norme(`${f.titre} ${f.texte}`).includes(cherche))
    : [];
  const ligne = (f: Famille['fiches'][number]) => (
    <Link key={f.slug} href={`/app/bibliotheque/${f.slug}${suite}`}>
      <span><b>{f.titre}</b><span>{f.texte}</span></span><Ic p="chevron" />
    </Link>
  );
  return (
    <>
      <label className={s.rech}>
        <Ic p="loupe" />
        <span className="sr-only">Chercher une fiche</span>
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Chercher une fiche" />
      </label>
      {cherche ? (
        <>
          <div className={s.titreS}><h2 role="status">{trouvees.length ? (trouvees.length > 1 ? 'Les fiches trouvées' : 'La fiche trouvée') : 'Aucune fiche'}</h2></div>
          {trouvees.length > 0 && <div className={s.liste}>{trouvees.map(ligne)}</div>}
        </>
      ) : (
        <>
          <div className={s.biblioTete}>{children}</div>
          <div className={s.titreS}><h2>Les fiches</h2></div>
          <nav className={s.famNav} aria-label="Aller à une famille">
            {familles.map((f, i) => <a key={f.titre} href={`#famille-${i}`}><i style={{ background: teinte(i).fond }} />{f.titre}</a>)}
          </nav>
          <div className={s.famGrille}>
          {familles.map((f, i) => (
            <section key={f.titre} id={`famille-${i}`} className={s.fam}>
              <div className={s.famT} style={{ background: teinte(i).fond, color: teinte(i).clair ? 'var(--blanc)' : 'var(--indigo-nuit)' }}>
                <span className={s.rondF}><Ic p={teinte(i).picto} taille="m" /></span>
                <h3>{f.titre}</h3>
              </div>
              <div className={clsx(s.liste)}>{f.fiches.map(ligne)}</div>
            </section>
          ))}
          </div>
        </>
      )}
    </>
  );
}
