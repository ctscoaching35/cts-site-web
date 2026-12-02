import clsx from 'clsx';
import { Carte, Surtitre } from './Ui';
import s from './habillage/habillage.module.css';
import { TEXTES_A_COMPLETER, type ElementACompleter } from '@/lib/app/aCompleter';

// « À compléter », en tête de l'onglet Profil d'un coaché (étape 7 du dossier unique, 02/12/2026) : ce que le moteur attend et qui manque,
// chaque élément avec un lien vers son champ. La liste vient de lib/app/aCompleter.ts (vide pour un acheteur ou un compte gratuit) ;
// vide, rien ne s'affiche. La seule zone ambre de la page (docs/TRAME_VISUELLE.md, « Le corps des pages ») : les champs n'ont plus qu'un point.
export default function ACompleter({ elements }: { elements: ElementACompleter[] }) {
  if (!elements.length) return null;
  return (
    <Carte id="a-completer" className={clsx(s.aCompleter, 'space-y-1.5 !border-ambre-bord !bg-ambre-fond scroll-mt-20')}>
      <Surtitre ton="ocre">{TEXTES_A_COMPLETER.titre}</Surtitre>
      <p className="text-t-detail text-indigo">{TEXTES_A_COMPLETER.intro}</p>
      <ul>
        {elements.map((e) => (
          <li key={e.cle}>
            <a href={`#${e.ancre}`} className="inline-flex items-center min-h-11 text-t-detail font-bold text-indigo hover:text-teal">
              {e.libelle}<span aria-hidden>&nbsp;›</span>
            </a>
          </li>
        ))}
      </ul>
    </Carte>
  );
}
