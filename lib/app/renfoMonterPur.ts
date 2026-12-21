/**
 * La traduction pure des exercices du renfo (sans réseau, importable par les tests) ; l'envoi la branche dans renfoNolio.ts.
 */
export type Noeud = Record<string, unknown> & { kind: string };

// Traduit les exercices du moteur (« exercice_nom ») en identifiants Nolio, dans TOUS les blocs qui en portent : les circuits
// (superset, emom, amrap, for_time : tout noeud qui a une liste `exercises`) et les blocs répétés (`repeat`, ses `steps`). Avant le
// 22/12/2026, seuls les superset étaient traduits : Nolio refusait (400) tout renfo qui avait un WOD ou un bloc répété.
// Un circuit ne prend que des exercices de la bibliothèque : un exercice absent y serait refusé, on s'arrête avant d'écrire
// avec le nom de l'exercice. Un exercice absent ailleurs (hors circuit) part en étape décrite, sans vidéo.
export function monterLesNoeuds(workout: Noeud[], idDe: (nom: string) => string | undefined): Noeud[] {
  const monter = (n: Noeud, dansUnCircuit = false): Noeud => {
    if (Array.isArray(n.exercises)) {
      return { ...n, exercises: (n.exercises as Noeud[]).map((e) => monter(e, true)) };
    }
    if (n.kind === 'repeat' && Array.isArray(n.steps)) return { ...n, steps: (n.steps as Noeud[]).map((e) => monter(e, dansUnCircuit)) };
    if (n.kind !== 'exercise') return n;
    const { exercice_nom: nom, ...reste } = n as Noeud & { exercice_nom: string; sets: Record<string, { value: number }>[] };
    const id = idDe(nom);
    if (id) return { ...reste, exercise: id };
    if (dansUnCircuit) throw new Error(`Exercice « ${nom} » absent de ta bibliothèque Nolio, dans un circuit : crée-le dans Nolio sous ce nom exact.`);
    const series = (n.sets as { reps?: number; duration?: { value: number }; rest: { value: number } }[]);
    const duree = series.reduce((t, x) => t + (x.duration?.value ?? (x.reps ?? 0) * 4) + (x.rest?.value ?? 0), 0);
    const dose = `${series.length} × ${series[0]?.reps ?? `${series[0]?.duration?.value}″`}`;
    return { kind: 'step', intensity: 'work', duration: { value: duree, unit: 's' }, targets: [{ type: 'no_target' }],
      comment: [`${nom} : ${dose}`, n.comment].filter(Boolean).join(', ') };
  };
  return workout.map((n) => monter(n));
}

