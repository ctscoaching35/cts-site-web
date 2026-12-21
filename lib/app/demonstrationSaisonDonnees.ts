/**
 * Des courses INVENTÉES (celles de la maquette du lot 1), placées autour du jour affiché, pour relire le calendrier à
 * l'écran. Démonstration seulement : jamais importé en production.
 */
import { calculer, SAISIE_VIDE, type TestsGratuits } from './profilGratuit';
import { COURSE_VIDE, type Course } from './saison';

const apres = (jour: string, n: number) => new Date(Date.parse(`${jour}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);

export function coursesInventees(jour: string): Course[] {
  const c = (id: string, nom: string, decalage: number, km: number, dplus: number, principale: boolean, suite: Partial<Course>): Course =>
    ({ ...COURSE_VIDE, cle: `s:${id}`, source: 'saisie', nom, date: apres(jour, decalage), km, dplus, principale, ...suite });
  return [
    c('cote', 'Trail de la Côte sauvage', -169, 32, 1100, true, { tempsS: 14520, rang: 61, partants: 418 }),
    c('ecluses', 'La Ronde des Écluses', -78, 15, 180, false, { tempsS: 4680, rang: 27, partants: 240 }),
    c('landes', 'Trail des Landes Rousses', -43, 24, 650, false, { tempsS: 9060, rang: 48, partants: 312 }),
    c('lavoirs', 'Nocturne des Lavoirs', 68, 14, 320, false, { etat: 'dossard' }),
    c('vallees', 'Trail des Deux Vallées', 118, 16.9, 350, false, { etat: 'ouvertes', lien: 'https://deux-vallees.example/inscription',
      fiche: '/app/courses/demo', nutrition: '/app/courses/demo/nutrition', resume: { classe: 'vallonne', densite: 20.7, temps: '2h15', trace: true,
        duree: '2h15', plat: 'Tempo', cote: 'Seuil 2 touché', descente: null,
        nutrition: [{ nom: 'Glucides', valeur: '45 à 55 g', sous: 'par heure' }, { nom: 'Boisson', valeur: '500 à 700 mL', sous: 'par heure, à ta soif' }] } }),
    c('hetre', 'Trail du Grand Hêtre', 139, 30, 1200, false, { etat: 'paspris' }),
    c('cretes', 'Trail des Crêtes du Lac', 160, 42, 1800, true, { etat: 'avenir', ouverture: `${apres(jour, 15)}T12:00`, lien: 'https://cretes-du-lac.example/inscription' }),
    c('marais', 'La Boucle des Marais', 202, 12, 110, false, { etat: 'attente' }),
    c('combes', 'Grande Traversée des Sept Combes', 271, 80, 4600, true, { etat: 'avenir', ouverture: `${apres(jour, 51)}T10:00`, lien: 'https://sept-combes.example/inscription' }),
  ];
}

// Des tests inventés (vitesse critique en 3 et 12 minutes, test de la parole), calculés comme ceux d'un compte.
export function testsInventes(): TestsGratuits {
  const c = calculer({ ...SAISIE_VIDE, e1t: '3', e1d: '780', e2t: '12', e2d: '2760', fc1: '152', al1: '5:35', fc2: '170' }, '2026-01-01');
  return c.ok ? c.tests : {};
}
