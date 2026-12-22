// Les fiches habillées dans l'app : leur texte vient de la page du site (une seule source), jamais recopié.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const lire = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf-8');

test('chaque fiche habillée a sa page du site, avec un titre et un corps', () => {
  const src = lire('lib/app/ficheNative.ts');
  const liste = /FICHES_HABILLEES = \[([^\]]*)\]/.exec(src)[1].match(/'([a-z0-9-]+)'/g).map((x) => x.slice(1, -1));
  assert.ok(liste.includes('hydratation'));
  for (const slug of liste) {
    assert.ok(existsSync(new URL(`../public/bibliotheque/${slug}.html`, import.meta.url)), slug);
    const html = lire(`public/bibliotheque/${slug}.html`);
    assert.match(html, /<h1[^>]*>[\s\S]+<\/h1>/, slug);
    assert.match(html, /<main[^>]*>[\s\S]+<\/main>/, slug);
  }
});

test('la page d’une fiche ouvre la version habillée, les autres restent dans le cadre du site', () => {
  const page = lire('app/app/bibliotheque/[slug]/page.tsx');
  assert.match(page, /FICHES_HABILLEES\.includes\(fiche\.slug\)/);
  assert.match(page, /<FicheHabillee /);
  assert.match(page, /<CadreSite /);
});

test('les liens d’une fiche vers les autres restent dans l’app : le corps, « À retenir » et la bande du coaching', async () => {
  const { FICHES_HABILLEES, lireFiche } = await import('../lib/app/ficheNative.ts');
  let liens = 0;
  for (const slug of FICHES_HABILLEES) {
    const f = lireFiche(slug);
    const html = `${f.corps}${f.retenir}${f.coaching}`;
    assert.ok(!/href="\/(bibliotheque|calculateur)/.test(html), slug);
    liens += (html.match(/href="\/app\/(bibliotheque|calculateurs)/g) ?? []).length;
  }
  assert.ok(liens > 5);
});

test('chaque photo de fiche existe, et ne sert qu’à une fiche habillée', () => {
  const src = lire('lib/app/ficheNative.ts');
  const photos = [...src.matchAll(/'([a-z0-9-]+)': \{ fichier: '([a-z0-9-]+)'/g)];
  assert.ok(photos.length >= 10);
  const liste = /FICHES_HABILLEES = \[([^\]]*)\]/.exec(src)[1];
  for (const [, slug, fichier] of photos) {
    assert.ok(existsSync(new URL(`../public/app/photos/${fichier}.jpg`, import.meta.url)), fichier);
    assert.ok(liste.includes(`'${slug}'`), `${slug} n'est pas habillée`);
  }
});

test('la page de la trame n’existe pas en production', () => {
  assert.match(lire('app/app/trame/page.tsx'), /NODE_ENV === 'production'\) notFound\(\)/);
});

test('le message clé et le bloc coaching d’une fiche sortent du corps pour être mis en tête et en bande', () => {
  const src = lire('lib/app/ficheNative.ts');
  assert.ok(src.includes('retenir') && src.includes('coaching'));
  const comp = lire('components/app/FicheHabillee.tsx');
  assert.ok(comp.includes('<MessageCle ') && comp.includes('<BandeIndigo '), 'les briques de la trame, pas des classes à part');
});

test('la trame : une seule feuille de jetons, des briques communes, un mode d’emploi', () => {
  const css = lire('components/app/habillage/habillage.module.css');
  for (const jeton of ['--indigo:', '--vert:', '--menthe:', '--rayon:', '--rayon-bandeau:', '--relief:', '--ombre-couleur:', '--halo:', '--t-texte:', '--t-carte:']) {
    assert.equal(css.split(jeton).length - 1, 1, `${jeton} se définit une seule fois`);
  }
  assert.doesNotMatch(lire('components/app/habillage/fiche.module.css'), /#[0-9A-Fa-f]{6}|font-size: [\d.]+px|border-radius: \d\dpx/, 'la carte de lecture ne porte aucune valeur à elle');
  const briques = lire('components/app/habillage/Briques.tsx');
  for (const b of ['TitreSection', 'CarteCouleur', 'MessageCle', 'CarteLecture', 'BandeIndigo', 'Rangee', 'Reperes', 'Carte', 'Champ', 'Bouton', 'PhotoTexte']) {
    assert.match(briques, new RegExp(`export function ${b}\\(`), b);
    assert.ok(lire('docs/TRAME_VISUELLE.md').includes(b), `${b} est au catalogue`);
  }
  assert.ok(lire('docs/TRAME_VISUELLE.md').split('\n').length <= 250);
  assert.match(lire('components/app/AccueilGratuit.tsx'), /<CarteCouleur /);
  assert.match(lire('components/app/habillage/PlaceFixe.tsx'), /<BandeIndigo /);
});

test('le bloc coaching d’une fiche garde son tableau (blocs <div> imbriqués), le reste du texte ne se perd pas', () => {
  const src = lire('lib/app/ficheNative.ts');
  assert.ok(src.includes('profondeur') && !/essentiel">\(\[\\s\\S\]\*\?\)<\\\/div>/.test(src));
  const html = lire('public/bibliotheque/vitesse-critique.html');
  const debut = html.indexOf('<div class="essentiel">');
  const tab = html.indexOf('<div class="tableau">', debut);
  assert.ok(debut > 0 && tab > debut, 'cette fiche a bien un tableau dans son bloc coaching');
});
