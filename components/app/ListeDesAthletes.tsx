import Link from 'next/link';
import { Carte } from './Ui';
import { dateAbregee } from '@/lib/app/plan';

// « MES ATHLÈTES », COACHING EN PAUSE (coach, 07/12/2026 : « tout voir en un coup d'œil ») : un nom et son prochain objectif, rien s'il n'en a pas ; toute la ligne ouvre sa page, où se lit le reste.
export type LigneAthlete = { id: string; nom: string; objectif: { nom: string; date: string } | null };

export default function ListeDesAthletes({ lignes }: { lignes: LigneAthlete[] }) {
  if (!lignes.length) return <Carte className="!p-5"><p className="text-sm text-gris">Aucun coaché pour l’instant.</p></Carte>;
  return (
    <Carte className="!p-0 overflow-hidden">
      <ul className="divide-y divide-indigo/[0.07]">
        {lignes.map((l) => (
          <li key={l.id}>
            <Link href={`/app/coach/athlete/${l.id}`} className="flex flex-wrap sm:flex-nowrap items-center gap-x-3 gap-y-1 min-h-14 px-4 py-2 hover:bg-creme">
              <span className="min-w-0 flex-auto text-t-fort font-bold text-indigo">{l.nom}</span>
              {l.objectif && <span className="text-t-detail text-gris">{l.objectif.nom} · {dateAbregee(l.objectif.date, false)}</span>}
              <span aria-hidden className="text-gris">›</span>
            </Link>
          </li>
        ))}
      </ul>
    </Carte>
  );
}
