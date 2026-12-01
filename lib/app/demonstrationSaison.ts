/**
 * Le calendrier de la démonstration locale (développement seulement) : un passage vers ses courses inventées, chargées par
 * un import sous une condition que `next build` rend fausse : elles ne sont pas dans le paquet servi.
 */
export const coursesDeDemonstration = async (jour: string) => (process.env.NODE_ENV !== 'production'
  ? (await import('./demonstrationSaisonDonnees')).coursesInventees(jour) : []);
