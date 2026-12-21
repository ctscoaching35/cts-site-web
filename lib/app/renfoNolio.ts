/**
 * Les exercices du renfo, nommés par le moteur, remplacés par leur identifiant Nolio : partagé par l'envoi d'une semaine
 * (lib/app/coaching.ts) et par l'envoi entier d'un plan acheté (lib/app/planVenduEnvoi.ts).
 */
import type { JourTraduit } from './coaching';
import { listeNolio } from './nolio';

import { monterLesNoeuds, type Noeud } from './renfoMonterPur';

// La bibliothèque du coach d'abord (ses vidéos), sinon le catalogue de Nolio.
export async function monterRenfo(seances: { id: string; nolio: Record<string, unknown> }[]): Promise<JourTraduit[]> {
  const exercices = await listeNolio<{ id: string; name: string; scope: string }>('library/exercises/');
  const idDe = (nom: string) => (exercices.find((e) => e.name === nom && e.scope === 'perso') ?? exercices.find((e) => e.name === nom))?.id;
  return seances.map((s) => ({ id: s.id, note: null,
    nolio: { ...s.nolio, workout: monterLesNoeuds(s.nolio.workout as Noeud[], idDe) } }));
}
