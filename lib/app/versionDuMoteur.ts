// Sans import : lu par lib/app/moteurEnLigne.ts (la garde de version) et par lib/app/moteurV9.ts (préparé, pas branché).
/**
 * LA VERSION DU MOTEUR : une 9.x (le moteur v1, CONTRAT_API_CTS.md, « MOTEUR v1 ») se reconnaît à `version_moteur` de `GET /v1/config`.
 * Le moteur des étages (10.x, plan d'attaque du 03/12/2026, décision 359) garde le même contrat : il est reconnu de la même façon,
 * sinon le site retomberait sur la chaîne de la 8.x et l'`etat` (palier, remontée) se perdrait à l'écriture du dimanche.
 * La 11.x (moteur des plans figés, strate 7, 21/12/2026) garde ce contrat : reconnue aussi, sinon le site retomberait sur les routes de la 8.x, retirées.
 * Une 8.x, une 12.x ou plus, ou une valeur qui ne se lit pas, n'en est pas une.
 */
export const estMoteurV9 = (versionMoteur: unknown): boolean => typeof versionMoteur === 'string' && /^(9|10|11)(\.|$)/.test(versionMoteur.trim());

// La 9.1 et après (261 et 262 : une séance de course non remontée est manquée, « Séance tenue ? ») ; une valeur qui ne se lit pas n'en est pas une.
export const estAuMoins91 = (versionMoteur: unknown): boolean => {
  const m = /^(\d+)\.(\d+)/.exec(typeof versionMoteur === 'string' ? versionMoteur.trim() : '');
  return Boolean(m) && (Number(m![1]) > 9 || (Number(m![1]) === 9 && Number(m![2]) >= 1));
};
