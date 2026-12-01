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

test('les liens d’une fiche vers les autres restent dans l’app', () => {
  const src = lire('lib/app/ficheNative.ts');
  assert.ok(src.includes('href="/app/bibliotheque/$1"') && src.includes('href="/app/calculateurs/$1"'));
});
