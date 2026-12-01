/**
 * Le dossier d'une course INVENTÉE, pour relire la fiche à l'écran : la réponse est un exemple rangé dans le dépôt
 * (lib/app/exemples/course-demo.json), la stratégie de nutrition inventée. Démonstration seulement : jamais importé en
 * production.
 */
import exemple from './exemples/course-demo.json';
import { ID_DEMONSTRATION } from './demonstrationFiche';
import { reponseSure, type Dossier } from './courseLibre';
import type { Strategie } from './strategiePure';

export const STRATEGIE_INVENTEE: Strategie = {
  entrees: { heures: '2', minutes: '15', niveau: 'int' }, le: '2026-10-20',
  cartes: [
    { nom: 'Glucides', valeur: '45 à 55 g', sous: 'par heure' },
    { nom: 'Boisson', valeur: '500 à 700 mL', sous: 'par heure, à ta soif' },
    { nom: 'Sodium', valeur: 'Rien', sous: 'de systématique sous 3 h' },
    { nom: 'Caféine', valeur: '170 à 200 mg', sous: 'une heure avant' },
  ],
};

export function ficheInventee(): Dossier {
  const apres = (n: number) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
  const reponse = reponseSure({ ...exemple, course: { ...exemple.course, date: apres(118) } })!;
  return {
    id: ID_DEMONSTRATION, reponse, strategie: STRATEGIE_INVENTEE, cree_le: '',
    entrees: { date_course: reponse.course.date, temps_cible: reponse.course.temps_cible, trace: true },
  };
}
