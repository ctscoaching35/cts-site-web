/**
 * Le tableau tronçon par tronçon ne s'affiche que s'il est clair (747) : chaque montée ou descente a au moins 3 % de pente moyenne
 * dans son sens et au plus 40 % de contre-dénivelé. Le moteur applique la même règle à l'écriture (cts_contenu.troncons_clairs) ;
 * ici, pour les fiches déjà écrites, qui gardent leur ancien tableau. Changer les deux ensemble.
 */
const nombre = (t: string) => Number(t.replace(/[^\d,.+-]/g, '').replace(',', '.'));

export function tableauClair(tableau: string[][] | null | undefined): string[][] | null {
  if (!tableau?.length) return null;
  for (const [, type, , denivele, pente] of tableau.slice(1)) {
    if (type !== 'Montée' && type !== 'Descente') continue;
    const [plus, moins] = String(denivele).split('/').map((x) => Math.abs(nombre(x)));
    const monte = type === 'Montée';
    const sens = monte ? plus : moins;
    const contre = monte ? moins : plus;
    if ((monte ? nombre(pente) : -nombre(pente)) < 3 || contre > 0.4 * Math.max(sens, 1)) return null;
  }
  return tableau;
}
