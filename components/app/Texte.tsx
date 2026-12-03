import type { ReactNode } from 'react';
import TexteRiche from './TexteRiche';

// Les briques de texte des fiches : une partie titrée, des puces, des lignes clé-valeur, un tableau. Le texte vient du
// moteur (cts_contenu), tel quel ; la forme est celle du reste de l'app (retour du coach du 20/10/2026 : « la fiche est
// restée dans un ancien format ») : une carte aux coins arrondis, son titre en surtitre.

export function Partie({ titre, children, id }: { titre: string; children: ReactNode; id?: string }) {
  return (
    <section id={id} className="bg-white rounded-bloc border border-bord p-4 space-y-3 scroll-mt-20">
      <h2 className="text-t-sur font-bold tracking-[0.14em] uppercase text-teal">{titre}</h2>
      <div className="space-y-3 text-t-texte text-gris leading-relaxed">{children}</div>
    </section>
  );
}

export function Puces({ puces }: { puces: string[] }) {
  return (
    <ul className="space-y-2">
      {puces.map((p, i) => (
        <li key={i} className="flex gap-2.5">
          <span aria-hidden className="mt-[0.55em] w-1.5 h-1.5 rounded-full bg-teal shrink-0" />
          <span>
            <TexteRiche texte={p} />
          </span>
        </li>
      ))}
    </ul>
  );
}

export function Lignes({ lignes }: { lignes: [string, string][] }) {
  return (
    <dl>
      {lignes.map(([cle, valeur]) => (
        <div key={cle} className="grid grid-cols-[minmax(7rem,40%)_1fr] gap-x-3 py-2.5 border-b last:border-b-0 border-sauge text-t-detail">
          <dt className="font-semibold text-gris">{cle}</dt>
          <dd className="text-indigo">{valeur}</dd>
        </div>
      ))}
    </dl>
  );
}

// Un tableau du plan (première ligne : les en-têtes), qui défile à l'horizontale s'il le faut.
export function Tableau({ lignes }: { lignes: string[][] }) {
  const [entetes, ...corps] = lignes;
  return (
    <div className="overflow-x-auto -mx-[18px] px-4">
      <table className="min-w-full text-t-note">
        <thead>
          <tr className="border-b border-indigo/10">
            {entetes.map((e) => (
              <th key={e} className="text-left font-bold text-t-micro tracking-[0.08em] uppercase text-gris px-2 first:pl-0 py-2 whitespace-nowrap">{e}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {corps.map((ligne, i) => (
            <tr key={i} className="border-b last:border-b-0 border-sauge">
              {ligne.map((c, k) => (
                <td key={k} className={k === 0 ? 'pl-0 pr-2 py-2.5 align-top font-semibold text-indigo whitespace-nowrap' : 'px-2 py-2.5 align-top text-gris'}>{c}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// L'avertissement santé : l'encadré d'attention de la trame (fond ambre clair), la seule zone ambre du compte de l'acheteur.
// Avant (C43, audits du 05/11/2026) : une carte blanche comme les autres.
export function Avertissement({ avertissement }: { avertissement: { surtitre: string; paragraphes: string[] } }) {
  return (
    <section className="rounded-carte border border-ambre-bord bg-ambre-fond p-[var(--dans)] space-y-2.5">
      <h2 className="text-t-sur font-bold tracking-[0.14em] uppercase text-ambre-texte">{avertissement.surtitre}</h2>
      {avertissement.paragraphes.map((p, i) => (
        <p key={i} className="text-t-detail text-encre leading-relaxed">{p}</p>
      ))}
    </section>
  );
}
