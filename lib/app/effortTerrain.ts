/**
 * Ce que la carte « Ton effort le jour J » dit du terrain de la course (coach, 15/12/2026 : les deux cartes se répétaient, on n'en garde
 * qu'une). Pour la côte et la descente : le chiffre de la course (D+, D-, part de pente raide) ; en descente, un seul texte, écrit ici
 * (le moteur disait encore « marche dès que cela te coûte moins que courir », contre la décision du 07/12/2026). L'allure et les bornes
 * de FC viennent des zones (EffortDuJourJ). Rien quand une valeur vaut 0 (jamais « 0 % »). La marche en montée suit la pente et
 * la durée, plus la FC (coach, 15/12/2026, audit des conseils : la FC retarde sur l'effort et dérive avec la durée et la chaleur).
 */
import type { ReponseCourseLibre } from './courseLibre';

export type TerrainDuJourJ = { cote: string | null; marche: string | null; descente: string | null };

// Coach, 15/12/2026 : en descente la FC perd son intérêt ; ce qui use, c'est l'effort excentrique (quadriceps) et la technique. Jamais de marche.
export const TEXTE_DESCENTE = 'En descente, la FC perd son intérêt : règle-toi au RPE. Ce qui fatigue, c’est l’effort excentrique des quadriceps et la gestion technique (appuis, regard, relâchement).';

const pct = (r: ReponseCourseLibre, cat: string) => r.pentes?.find((p) => p.categorie === cat)?.pct ?? 0;
const entier = (n: number) => Math.round(n).toLocaleString('fr-FR').replace(/ /g, ' ');

export function terrainDuJourJ(r: ReponseCourseLibre): TerrainDuJourJ {
  const dplus = r.course.dplus_m;
  const dmoins = r.course.dmoins_m;
  const raideMontee = pct(r, 'montee_raide');
  const raideDescente = pct(r, 'descente_raide');
  // La marche (coach, 15/12/2026) : à la pente, pas à la FC ; en ultra, dès les premières côtes raides. Rien sans côte raide.
  const ultra = r.effort_jour_j.duree_h > 8;
  const marche = dplus > 0 && (r.pentes ? raideMontee > 0 : true)
    ? ultra ? 'En ultra, marche dès les premières côtes raides, sans attendre d’être fatigué : tu gardes ton énergie pour la fin.'
      : 'Dans les côtes raides (au-delà de 15 à 20 %), marche : à cette pente, marcher coûte moins d’énergie que courir à la même vitesse.'
    : null;
  return {
    cote: dplus > 0 ? `${entier(dplus)} m de D+${raideMontee > 0 ? `, dont ${entier(raideMontee)} % en côte raide` : r.pentes ? ', sans côte raide' : ''}` : null,
    marche,
    descente: dmoins > 0 ? `${entier(dmoins)} m de D-${raideDescente > 0 ? `, dont ${entier(raideDescente)} % en pente raide` : r.pentes ? ', sans pente raide' : ''}` : null,
  };
}
