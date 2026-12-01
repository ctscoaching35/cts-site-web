/**
 * La fiche de course de la démonstration locale (développement seulement) : une course INVENTÉE, dont la réponse est rangée
 * dans le dépôt (aucun appel au moteur). Un passage : les données sont chargées par un import sous une condition que
 * `next build` rend fausse, elles ne sont pas dans le paquet servi.
 */
export const ID_DEMONSTRATION = 'demo';

export const ficheDeDemonstration = async () => (process.env.NODE_ENV !== 'production'
  ? (await import('./demonstrationFicheDonnees')).ficheInventee() : null);
