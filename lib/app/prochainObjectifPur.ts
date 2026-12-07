/** La partie pure du prochain objectif de chaque coaché, pour « Mes athlètes » (lib/app/prochainsObjectifs.ts), testée sans base. */
export type ProchainObjectif = { athlete: string; nom: string; date: string };

// Le plus proche à venir de chacun, d'où qu'il vienne (un objectif du coach, une course du calendrier de son app). jour : AAAA-MM-JJ.
export function prochainParAthlete(courses: ProchainObjectif[], jour: string): Map<string, ProchainObjectif> {
  const prochains = new Map<string, ProchainObjectif>();
  for (const c of [...courses].sort((a, b) => a.date.localeCompare(b.date))) {
    if (c.date >= jour && c.nom && !prochains.has(c.athlete)) prochains.set(c.athlete, c);
  }
  return prochains;
}
