/**
 * Les exercices du renfo, nommés par le moteur, remplacés par leur identifiant Nolio : partagé par l'envoi d'une semaine
 * (lib/app/coaching.ts) et par l'envoi entier d'un plan acheté (lib/app/planVenduEnvoi.ts).
 */
import type { JourTraduit } from './coaching';
import { listeNolio } from './nolio';

type Noeud = Record<string, unknown> & { kind: string };

// La bibliothèque du coach d'abord (ses vidéos), sinon le catalogue de Nolio. Un exercice absent (à filmer) part en étape décrite, sans vidéo.
export async function monterRenfo(seances: { id: string; nolio: Record<string, unknown> }[]): Promise<JourTraduit[]> {
  const exercices = await listeNolio<{ id: string; name: string; scope: string }>('library/exercises/');
  const idDe = (nom: string) => (exercices.find((e) => e.name === nom && e.scope === 'perso') ?? exercices.find((e) => e.name === nom))?.id;
  const monter = (n: Noeud): Noeud => {
    if (n.kind === 'superset') return { ...n, exercises: (n.exercises as Noeud[]).map(monter) };
    if (n.kind !== 'exercise') return n;
    const { exercice_nom: nom, ...reste } = n as Noeud & { exercice_nom: string; sets: Record<string, { value: number }>[] };
    const id = idDe(nom);
    if (id) return { ...reste, exercise: id };
    const series = (n.sets as { reps?: number; duration?: { value: number }; rest: { value: number } }[]);
    const duree = series.reduce((t, x) => t + (x.duration?.value ?? (x.reps ?? 0) * 4) + x.rest.value, 0);
    const dose = `${series.length} × ${series[0]?.reps ?? `${series[0]?.duration?.value}″`}`;
    return { kind: 'step', intensity: 'work', duration: { value: duree, unit: 's' }, targets: [{ type: 'no_target' }],
      comment: [`${nom} : ${dose}`, n.comment].filter(Boolean).join(', ') };
  };
  return seances.map((s) => ({ id: s.id, note: null,
    nolio: { ...s.nolio, workout: (s.nolio.workout as Noeud[]).map(monter) } }));
}
