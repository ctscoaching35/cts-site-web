import s from './habillage/habillage.module.css';
import { CHOIX_TRAIL, POINTS_TRAIL, type ChampTrail, type ValeursTrail } from '@/lib/app/pointsTrail';

const PUCE = 'inline-flex items-center min-h-10 px-2.5 rounded-champ border border-indigo/20 bg-white text-t-detail font-normal text-indigo has-[:checked]:bg-teal has-[:checked]:text-white has-[:checked]:border-teal has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-teal/60 cursor-pointer';

// Ses points forts et faibles en trail : une ligne par point, trois choix (lib/app/pointsTrail.ts). Avec `onChange`, les choix sont tenus par la page (la carte du coach) ; sans lui, par le formulaire (la fiche, le profil de l'athlète).
// trame : dans le profil du coaché, les pastilles de la trame (.chip) et le titre d'un bloc sauge (docs/TRAME_VISUELLE.md, « Le corps des pages »).
export default function ChoixPointsTrail({ titre, valeurs, onChange, trame = false }: {
  titre: string; valeurs: ValeursTrail; onChange?: (champ: ChampTrail, valeur: string) => void; trame?: boolean;
}) {
  return (
    <fieldset className={trame ? 'space-y-2.5' : 'space-y-2'}>
      <legend className={trame ? s.blocTitre : 'text-xs font-semibold text-indigo'}>{titre}</legend>
      {POINTS_TRAIL.map((p) => (
        <div key={p.champ} role="radiogroup" aria-label={p.titre} className={trame ? `${s.chips} items-center` : 'flex flex-wrap items-center gap-1.5'}>
          <span className={trame ? 'w-full sm:w-28 text-t-detail font-semibold text-indigo' : 'w-full sm:w-24 text-xs text-indigo'}>{p.titre}</span>
          {CHOIX_TRAIL.map(([valeur, libelle]) => (
            <label key={valeur} className={trame ? s.chip : PUCE}>
              <input type="radio" name={p.champ} value={valeur} className={trame ? undefined : 'sr-only'}
                {...(onChange ? { checked: valeurs[p.champ] === valeur, onChange: () => onChange(p.champ, valeur) } : { defaultChecked: valeurs[p.champ] === valeur })} />
              {libelle}
            </label>
          ))}
        </div>
      ))}
    </fieldset>
  );
}
