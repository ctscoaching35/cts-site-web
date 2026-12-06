/**
 * Les déterminants de la réussite, en court (coach, 06/12/2026) : au plus trois lignes, dans l'ordre (l'allure, puis les montées, puis
 * les descentes), chacune un nom, un chiffre de la course et une action. Rien quand une valeur vaut 0 (jamais « 0 % »). L'allure vient
 * des zones de l'athlète quand il a ses tests. La hiérarchie selon l'objectif (ultra, intestin, nuit) est une règle du moteur,
 * pas encore rendue : quand elle arrivera, cette liste suivra son ordre. Les phrases « sans côte raide » sont celles validées
 * par le coach ; celles avec une pente raide reprennent les mots du moteur (la marche, la descente), à faire valider.
 */
import type { ReponseCourseLibre } from './courseLibre';
import { lignesDeZones, nomDeZone, texteAllure } from './dossierTexte';

export type DeterminantCourt = { cle: 'allure' | 'montees' | 'descentes'; nom: string; phrase: string };

const pct = (r: ReponseCourseLibre, cat: string) => r.pentes?.find((p) => p.categorie === cat)?.pct ?? 0;
const entier = (n: number) => Math.round(n).toLocaleString('fr-FR').replace(/ /g, ' ');

export function determinantsCourts(r: ReponseCourseLibre): DeterminantCourt[] {
  const sortie: DeterminantCourt[] = [];
  const e = r.effort_jour_j;
  const zone = e?.plat?.zones?.[0];
  if (zone) {
    const allure = texteAllure(lignesDeZones(r).find((l) => l.zone === zone)?.allure)?.replace(' /km', '');
    sortie.push({ cle: 'allure', nom: 'Ton allure', phrase: `ton ${nomDeZone(zone)}${allure ? `, ${allure} au km` : ''} sur le plat` });
  }
  const dplus = r.course.dplus_m;
  if (dplus > 0) {
    const raide = pct(r, 'montee_raide');
    sortie.push({ cle: 'montees', nom: 'Les montées', phrase: raide > 0
      ? `${entier(dplus)} m de D+, dont ${entier(raide)} % en côte raide : ${e?.cote?.marche ? 'marche dès que cela te coûte moins que courir' : 'garde ton effort, pas ton allure'}`
      : `${entier(dplus)} m de D+${r.pentes ? ', sans côte raide' : ''} : garde ton effort, pas ton allure` });
  }
  const dmoins = r.course.dmoins_m;
  if (dmoins > 0) {
    const raide = pct(r, 'descente_raide');
    sortie.push({ cle: 'descentes', nom: 'Les descentes', phrase: raide > 0
      ? `${entier(dmoins)} m de D-, dont ${entier(raide)} % en pente raide : ${e?.descente ?? 'gère-la au RPE'}`
      : `${entier(dmoins)} m de D-${r.pentes ? ', sans pente raide' : ''} : relâche et laisse rouler` });
  }
  return sortie.slice(0, 3);
}
