/**
 * Les fiches mises en avant sur les accueils de l'app gratuite (lot 2, maquette v5) : choisies par leur adresse dans la
 * bibliothèque, titres et résumés lus dans la bibliothèque elle-même, jamais recopiés. Une fiche disparue ne s'affiche pas.
 */
import type { Famille, Fiche } from './bibliotheque';

export const VITRINE_VISITEUR = ['test-parole', 'descente', 'nutrition', 'recuperation', 'checklist'];
export const A_LIRE = ['checklist', 'nutrition-avant-course', 'nutrition'];

// La couleur de chaque famille, dans l'ordre de la bibliothèque (maquette v5).
const COULEURS = ['#0C6E5F', '#2F2D4E', '#8C86D9', '#E0A12E', '#E57F4E', '#8FD1C3'];

export type FicheEnAvant = Fiche & { famille: string; couleur: string };

export function fichesEnAvant(familles: Famille[], slugs: string[]): FicheEnAvant[] {
  const toutes = familles.flatMap((f, i) => f.fiches.map((x) => ({ ...x, famille: f.titre, couleur: COULEURS[i % COULEURS.length] })));
  return slugs.flatMap((slug) => toutes.filter((x) => x.slug === slug));
}

export const nombreDeFiches = (familles: Famille[]) => familles.reduce((n, f) => n + f.fiches.length, 0);
