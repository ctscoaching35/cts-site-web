/**
 * Où la personne en est avec chacun des quatre outils de son accueil (lot 2) : seulement ce que les données gardées
 * savent dire. Pur : ni Next ni lecture.
 */
import { profilDesTests, type TestsGratuits } from './profilGratuit';
import { aVenir, type Course } from './saison';
import { profilCoureur } from './zones';

export function etatCalendrier(courses: Course[], jour: string): string {
  const n = aVenir(courses, jour).length;
  return n ? `${n} course${n > 1 ? 's' : ''} à venir` : 'Aucune course à venir';
}

export function etatProfil(tests: TestsGratuits): string {
  const coureur = tests.vc ? profilCoureur(profilDesTests(tests)) : null;
  if (tests.vc) {
    const mesures = tests.parole ? 'seuil 1 et vitesse critique mesurés' : 'vitesse critique mesurée';
    return coureur ? `${coureur.nom} · ${mesures}` : mesures.charAt(0).toUpperCase() + mesures.slice(1);
  }
  if (tests.parole) return 'Seuil 1 mesuré · il reste ta vitesse critique';
  return 'À remplir : ton premier test, 3 et 12 minutes';
}

export const etatDossiers = (n: number) => (n ? `${n} dossier${n > 1 ? 's' : ''} de course créé${n > 1 ? 's' : ''}`
  : 'Importe sa trace GPX : pentes, effort, nutrition.');
