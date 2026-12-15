/**
 * Ce que la carte « Ton effort le jour J » dit du terrain de la course (coach, 15/12/2026 : les deux cartes se répétaient, on n'en garde
 * qu'une). Pour la côte et la descente : le chiffre de la course (D+, D-, part de pente raide) ; en descente, un seul texte, écrit ici
 * (le moteur disait encore « marche dès que cela te coûte moins que courir », contre la décision du 07/12/2026). L'allure et les bornes
 * de FC viennent des zones (EffortDuJourJ). Rien quand une valeur vaut 0 (jamais « 0 % »). La marche en montée quand la FC s'emballe
 * est celle du 07/12/2026, à confronter à la littérature dans l'audit des conseils.
 */
import type { ReponseCourseLibre } from './courseLibre';
import { lignesDeZones } from './dossierTexte';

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
  // La marche en montée seulement avec ses repères de FC (coach, 07/12/2026).
  const lignes = lignesDeZones(r);
  const avecFc = (r.effort_jour_j?.cote?.zones ?? []).some((z) => {
    const fc = lignes.find((l) => l.zone === z)?.fc;
    return fc && (fc.bas != null || fc.haut != null);
  });
  return {
    cote: dplus > 0 ? `${entier(dplus)} m de D+${raideMontee > 0 ? `, dont ${entier(raideMontee)} % en côte raide` : r.pentes ? ', sans côte raide' : ''}` : null,
    marche: dplus > 0 && avecFc ? `Si la FC s’emballe, marche${raideMontee > 0 ? ' : en côte raide, marcher est souvent plus économique que courir' : ''}.` : null,
    descente: dmoins > 0 ? `${entier(dmoins)} m de D-${raideDescente > 0 ? `, dont ${entier(raideDescente)} % en pente raide` : r.pentes ? ', sans pente raide' : ''}` : null,
  };
}
