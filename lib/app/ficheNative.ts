/**
 * Une fiche de la bibliothèque, lue dans la page du site (public/bibliotheque/<slug>.html, la seule source) pour être
 * affichée DANS l'app, avec son habillage (décision du coach, 01/12/2026 : même qualité sur chaque page). On en sort le
 * titre, et le corps, dont les liens vers les autres fiches et calculateurs restent dans l'app. Les pages du site sont
 * écrites par nous : le HTML du corps est de confiance.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';

// Les fiches habillées dans l'app (toutes celles de la bibliothèque) ; une fiche absente de la liste s'ouvrirait dans le cadre du site.
export const FICHES_HABILLEES = [
  'batons', 'cafeine', 'charge-entrainement', 'chaussures', 'descente', 'frequence-cardiaque', 'gut-training', 'hydratation',
  'nutrition-avant-course', 'nutrition-quotidien', 'nutrition', 'pieds', 'piliers-sante', 'recuperation', 'renforcement', 'sodium',
  'test-parole', 'ultra', 'vitesse-critique',
  'checklist', 'rpe', 'zones',
];
// Les fiches dont les tableaux sont du texte, non des chiffres : leur dernière colonne reste à gauche.
export const FICHES_TABLEAUX_TEXTE = ['checklist', 'rpe', 'zones'];

// La photo d'une fiche (photos du coach, public/app/photos/) : entière à l'ordinateur, à côté du texte ; sur téléphone, un
// cadrage choisi (pos = le point du cadre qu'on garde) et vérifié photo par photo.
export type PhotoFiche = { fichier: string; alt: string; format: 'portrait' | 'paysage'; pos: string };
export const PHOTOS_FICHES: Record<string, PhotoFiche> = {
  'hydratation': { fichier: 'romain-boit', alt: 'Un coureur boit à sa gourde souple au coucher du soleil', format: 'portrait', pos: '50% 45%' },
  'descente': { fichier: 'descente-escaliers', alt: 'Un coureur descend un escalier en pierre dans un jardin', format: 'portrait', pos: '50% 62%' },
  'renforcement': { fichier: 'chaise-arbre', alt: 'Une coureuse fait la chaise contre un grand arbre', format: 'portrait', pos: '50% 90%' },
  'nutrition': { fichier: 'gourdes-canal', alt: 'Deux coureurs au bord d’un canal, une gourde souple à la main', format: 'paysage', pos: '50% 50%' },
  'chaussures': { fichier: 'chaussures-paves', alt: 'Deux paires de chaussures de trail sur des pavés', format: 'paysage', pos: '50% 60%' },
  'frequence-cardiaque': { fichier: 'montre-trail', alt: 'Une montre de sport affichant « Course Trail »', format: 'portrait', pos: '50% 50%' },
  'vitesse-critique': { fichier: 'juliette-montre', alt: 'Une coureuse regarde sa montre au coucher du soleil', format: 'portrait', pos: '50% 50%' },
  'test-parole': { fichier: 'rires-gourde', alt: 'Deux coureurs rient au bord du canal', format: 'portrait', pos: '50% 35%' },
  'nutrition-avant-course': { fichier: 'juliette-ville', alt: 'Une coureuse noue ses cheveux dans une rue de ville au coucher du soleil', format: 'portrait', pos: '50% 40%' },
  'recuperation': { fichier: 'escaliers-assis', alt: 'Deux coureurs assis sur des marches', format: 'portrait', pos: '50% 62%' },
  'charge-entrainement': { fichier: 'course-canal-dos', alt: 'Deux coureurs sur un chemin le long d’un canal', format: 'portrait', pos: '50% 100%' },
  'ultra': { fichier: 'vallee-montrer', alt: 'Deux coureurs regardent une vallée, l’une montre le chemin', format: 'paysage', pos: '40% 55%' },
  'piliers-sante': { fichier: 'romain-portrait', alt: 'Un coureur debout, les bras croisés, sur un escalier de pierre', format: 'portrait', pos: '50% 8%' },
};

// retenir : le message clé, mis en tête comme une carte de couleur ; coaching : le bloc « En coaching individualisé » (son titre
// et sa liste), en bande indigo à la fin.
export type FicheLue = { surtitre: string; titre: string; chapeau: string; lecture: string; corps: string; retenir: string; coachingTitre: string; coaching: string };

const texte = (s: string) => s.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').trim();
const premier = (html: string, motif: RegExp) => motif.exec(html)?.[1] ?? '';

export function lireFiche(slug: string): FicheLue | null {
  if (!/^[a-z0-9-]+$/.test(slug)) return null;
  let html: string;
  try { html = readFileSync(path.join(process.cwd(), 'public', 'bibliotheque', `${slug}.html`), 'utf-8'); } catch { return null; }
  const titre = texte(premier(html, /<h1[^>]*>([\s\S]*?)<\/h1>/));
  const corpsBrut = premier(html, /<main[^>]*>([\s\S]*?)<\/main>/);
  if (!titre || !corpsBrut) return null;
  // Les liens restent dans l'app, partout : le corps, « À retenir » et la bande du coaching.
  const sansNote = corpsBrut.replace(/<!--[\s\S]*?-->/g, '')
    .replace(/href="\/bibliotheque(?=["/#?])/g, 'href="/app/bibliotheque')
    .replace(/href="\/(calculateur[a-z-]*)(?=["#?])/g, 'href="/app/calculateurs/$1');
  // Un bloc <div class="…"> sorti du corps, en comptant les <div> imbriqués (un tableau peut s'y trouver).
  const bloc = (classe: string) => {
    const debut = sansNote.indexOf(`<div class="${classe}">`);
    if (debut < 0) return null;
    const ouverture = sansNote.indexOf('>', debut) + 1;
    let profondeur = 1;
    const re = /<(\/?)div\b[^>]*>/g;
    re.lastIndex = ouverture;
    for (let m = re.exec(sansNote); m; m = re.exec(sansNote)) {
      profondeur += m[1] ? -1 : 1;
      if (profondeur === 0) return { interieur: sansNote.slice(ouverture, m.index), debut, fin: m.index + m[0].length };
    }
    return null;
  };
  const blocRetenir = bloc('retenir');
  const blocCoaching = bloc('essentiel');
  const retenir = (blocRetenir ? premier(blocRetenir.interieur, /<p>([\s\S]*?)<\/p>/) : '').replace(/^\s*<strong>À retenir\.?<\/strong>\.?\s*/, '');
  const coaching = blocCoaching?.interieur ?? '';
  const retires = [blocRetenir, blocCoaching].filter((b): b is NonNullable<typeof b> => Boolean(b)).sort((a, b) => b.debut - a.debut);
  let corps = sansNote;
  for (const b of retires) corps = corps.slice(0, b.debut) + corps.slice(b.fin);
  return {
    surtitre: texte(premier(html, /<span class="surtitre">([\s\S]*?)<\/span>/)).replace(/^Fiche\s*·\s*/, ''),
    titre,
    chapeau: texte(premier(html, /<p class="chapeau">([\s\S]*?)<\/p>/)),
    lecture: texte(premier(html, /<p class="lecture">([\s\S]*?)<\/p>/)),
    corps,
    retenir,
    coachingTitre: texte(premier(coaching, /<h2[^>]*>([\s\S]*?)<\/h2>/)),
    coaching: coaching.replace(/<h2[^>]*>[\s\S]*?<\/h2>/, ''),
  };
}
