/**
 * Les déterminants de la réussite, en court (coach, 06/12/2026) : au plus trois lignes, dans l'ordre (l'allure, puis les montées, puis
 * les descentes), chacune un nom, un chiffre de la course et une action. Rien quand une valeur vaut 0 (jamais « 0 % »). L'allure vient
 * des zones de l'athlète quand il a ses tests. La hiérarchie selon l'objectif (ultra, intestin, nuit) est une règle du moteur,
 * pas encore rendue : quand elle arrivera, cette liste suivra son ordre. Les phrases « sans côte raide » sont celles validées
 * par le coach ; la révision du 07/12/2026 (coach) donne les bornes de FC, la marche en montée quand la FC s'emballe, et le RPE seul en descente.
 */
import type { ReponseCourseLibre } from './courseLibre';
import { lignesDeZones, nomDeZone, texteAllure } from './dossierTexte';

export type DeterminantCourt = { cle: 'allure' | 'montees' | 'descentes'; nom: string; phrase: string };

const pct = (r: ReponseCourseLibre, cat: string) => r.pentes?.find((p) => p.categorie === cat)?.pct ?? 0;
const entier = (n: number) => Math.round(n).toLocaleString('fr-FR').replace(/ /g, ' ');

// Les bornes de FC d'une ou plusieurs zones (la plus basse à la plus haute) : « FC 157 à 165 ». Rien si l'athlète n'a pas ses tests.
function bornesFc(r: ReponseCourseLibre, zones: string[] | undefined): { texte: string; haut: number | null } | null {
  const lignes = lignesDeZones(r);
  const fcs = (zones ?? []).map((z) => lignes.find((l) => l.zone === z)?.fc).filter((f) => f && (f.bas != null || f.haut != null));
  if (!fcs.length) return null;
  const bas = Math.min(...fcs.map((f) => f!.bas ?? f!.haut!));
  const haut = Math.max(...fcs.map((f) => f!.haut ?? f!.bas!));
  return { texte: `FC ${bas} à ${haut}`, haut };
}

export function determinantsCourts(r: ReponseCourseLibre): DeterminantCourt[] {
  const sortie: DeterminantCourt[] = [];
  const e = r.effort_jour_j;
  // Coach, 07/12/2026 : un trail n'est jamais plat, on donne les bornes de FC du Tempo (et l'allure seulement sans FC).
  const zone = e?.plat?.zones?.[0];
  if (zone) {
    const fc = bornesFc(r, [zone]);
    const allure = texteAllure(lignesDeZones(r).find((l) => l.zone === zone)?.allure)?.replace(' /km', '');
    sortie.push({ cle: 'allure', nom: 'Ton allure', phrase: fc ? `ton ${nomDeZone(zone)}, ${fc.texte}, même en terrain vallonné`
      : `ton ${nomDeZone(zone)}${allure ? `, ${allure} au km` : ''} sur le plat` });
  }
  const dplus = r.course.dplus_m;
  if (dplus > 0) {
    const raide = pct(r, 'montee_raide');
    const fc = bornesFc(r, e?.cote?.zones);
    const zonesCote = e?.cote?.zones ?? [];
    const plafond = zonesCote.length > 1 ? nomDeZone(zonesCote[zonesCote.length - 1]).toLowerCase() : null;
    const debut = `${entier(dplus)} m de D+${raide > 0 ? `, dont ${entier(raide)} % en côte raide` : r.pentes ? ', sans côte raide' : ''}`;
    // Avec ses repères : la FC à viser en côte, le plafond à ne pas trop dépasser, et la marche quand la FC s'emballe (coach, 07/12/2026).
    sortie.push({ cle: 'montees', nom: 'Les montées', phrase: fc
      ? `${debut} : vise ${fc.texte}${plafond ? `, tu peux toucher ton ${plafond} sans le dépasser longtemps` : ''}. Si la FC s’emballe, marche${raide > 0 ? ' : en côte raide, marcher est souvent plus économique que courir' : ''}`
      : `${debut} : garde ton effort, pas ton allure` });
  }
  const dmoins = r.course.dmoins_m;
  if (dmoins > 0) {
    const raide = pct(r, 'descente_raide');
    // En descente, on se règle au RPE, pas au cardio ; jamais de marche conseillée (coach, 07/12/2026).
    sortie.push({ cle: 'descentes', nom: 'Les descentes', phrase: raide > 0
      ? `${entier(dmoins)} m de D-, dont ${entier(raide)} % en pente raide : contrôle-les au RPE, pas à la FC`
      : `${entier(dmoins)} m de D-${r.pentes ? ', sans pente raide' : ''} : relâche, laisse rouler, contrôle au RPE plutôt qu’à la FC` });
  }
  return sortie.slice(0, 3);
}
