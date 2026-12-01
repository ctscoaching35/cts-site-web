/**
 * Une fiche de la bibliothèque, lue dans la page du site (public/bibliotheque/<slug>.html, la seule source) pour être
 * affichée DANS l'app, avec son habillage (décision du coach, 01/12/2026 : même qualité sur chaque page). On en sort le
 * titre, et le corps, dont les liens vers les autres fiches et calculateurs restent dans l'app. Les pages du site sont
 * écrites par nous : le HTML du corps est de confiance.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';

// Les fiches déjà habillées dans l'app ; les autres s'ouvrent encore dans le cadre du site, jusqu'à leur tour.
export const FICHES_HABILLEES = ['hydratation'];

export type FicheLue = { surtitre: string; titre: string; chapeau: string; lecture: string; corps: string };

const texte = (s: string) => s.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').trim();
const premier = (html: string, motif: RegExp) => motif.exec(html)?.[1] ?? '';

export function lireFiche(slug: string): FicheLue | null {
  if (!/^[a-z0-9-]+$/.test(slug)) return null;
  let html: string;
  try { html = readFileSync(path.join(process.cwd(), 'public', 'bibliotheque', `${slug}.html`), 'utf-8'); } catch { return null; }
  const titre = texte(premier(html, /<h1[^>]*>([\s\S]*?)<\/h1>/));
  const corpsBrut = premier(html, /<main[^>]*>([\s\S]*?)<\/main>/);
  if (!titre || !corpsBrut) return null;
  const corps = corpsBrut
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/href="\/bibliotheque\/([a-z0-9-]+)"/g, 'href="/app/bibliotheque/$1"')
    .replace(/href="\/(calculateur[a-z-]*)"/g, 'href="/app/calculateurs/$1"');
  return {
    surtitre: texte(premier(html, /<span class="surtitre">([\s\S]*?)<\/span>/)).replace(/^Fiche\s*·\s*/, ''),
    titre,
    chapeau: texte(premier(html, /<p class="chapeau">([\s\S]*?)<\/p>/)),
    lecture: texte(premier(html, /<p class="lecture">([\s\S]*?)<\/p>/)),
    corps,
  };
}
