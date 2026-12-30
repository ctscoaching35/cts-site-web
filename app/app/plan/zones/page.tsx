import type { Metadata } from 'next';
import clsx from 'clsx';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Demonstration } from '@/components/app/EnTeteApp';
import { Bandeau, Corps, Page, Titre } from '@/components/app/habillage/Bandeau';
import s from '@/components/app/habillage/habillage.module.css';
import { demonstrationOuverte } from '@/lib/app/demonstrationPorte';
import FormulaireZones from '@/components/app/FormulaireZones';
import { EffacerReperes } from '@/components/app/FormulaireZones';
import { Carte } from '@/components/app/Ui';
import { maFiche } from '@/lib/app/coaching';
import { contexte, lien, type Recherche } from '@/lib/app/contexte';
import { dateLongue, type CleTest } from '@/lib/app/plan';
import { ecartObjectifVc, texteEcartObjectifVc } from '@/lib/app/objectifVc';
import {
  allure, avertissementVc, fcSeuil2HorsPlan, kmh, QUAND_FC_SEUIL2_HORS_PLAN, QUAND_FC_SEUIL2_HORS_PLAN_COACHE, remplir, testFait, testOuvert, testsProposes, texteRecoupement,
  valeursChange, type Profil,
} from '@/lib/app/zones';

export const metadata: Metadata = { title: 'Tes tests' };

// « Tes tests » (cadrage de l'app §7.1, textes validés par le coach le 08/10/2026 ; Q3, décision coach du 05/11/2026 au
// soir : « Tes tests », plus « Tes zones », qui nommait aussi le tableau du Profil) : trois tests de terrain, la saisie,
// leur protocole, ce qu'ils changent au plan et leurs limites. Le RPE prime. Un plan d'avant le moteur v8.311 n'a pas la
// rubrique. Un coaché y saisit aussi ses tests, sur sa fiche, avec l'accord donné à son coach (décision coach du
// 20/10/2026).
// Q13 (« A ») : en tête de chaque test, sa valeur et la saisie, puis le protocole replié (« Comment faire le test › ») ;
// avant, il fallait faire défiler tout le protocole (4 500 px sur téléphone) pour saisir un chiffre. ?protocole= l'ouvre
// (le lien « Comment faire › » de la semaine d'un test). C35 : plus de sources savantes. Q4 : au style de l'app.

function valeurAffichee(cle: CleTest, p: Profil) {
  if (cle === 'parole' && p.fc_seuil1 !== null)
    return { valeur: `${p.fc_seuil1} bpm${p.v_seuil1_ms !== null ? `, à ${allure(p.v_seuil1_ms)}/km` : ''}`, le: p.fc_seuil1_le };
  if (cle === 'vitesse_critique' && p.vc_ms !== null)
    return {
      // D′ n'est plus dite (décision coach du 08/10/2026) : elle ne sert qu'à vérifier les deux efforts.
      valeur: `${kmh(p.vc_ms)} km/h (${allure(p.vc_ms)}/km)`,
      le: p.vc_le,
    };
  if (cle === 'fc_seuil2' && p.fc_seuil2 !== null) return { valeur: `${p.fc_seuil2} bpm`, le: p.fc_seuil2_le };
  return null;
}

export default async function TesZones({ searchParams }: { searchParams: Recherche }) {
  const ctx = await contexte(searchParams, { sansObjectif: true });
  const { plan, profil } = ctx;
  const zones = plan.zones;
  if (!zones) notFound();
  const ouvert = (await searchParams).protocole;
  const valeurs = valeursChange(profil, zones) ?? {};
  const consentementDonne = (['parole', 'vitesse_critique', 'fc_seuil2'] as const).some((c) => testFait(c, profil));
  const tests = zones.tests.filter((t) => testsProposes(zones).includes(t.cle));
  // Son accord tient lieu de la case à cocher ; en démonstration, la saisie se montre.
  const accord = !ctx.coache || (ctx.demo ? ctx.demo.accord : Boolean((await maFiche())?.accord));
  return (
    <Page>
      <Bandeau accueil={lien('/app', ctx)} retour={{ href: lien('/app/profil', ctx), libelle: 'Ton profil' }}>
        <Titre titre="Tes tests" />
      </Bandeau>
      {ctx.demonstration && demonstrationOuverte() && <Demonstration ctx={ctx} />}
      {/* Trame, §5 (famille 4) : sur ordinateur, les tests à gauche (ce qui se fait), ce qu'ils sont et la règle à droite (ils restent à
          l'écran) ; sur téléphone, l'ordre d'avant. */}
      <Corps className={clsx(s.avecCote, s.coteDevant, s.suit)}>
        <aside className={s.cote}>
        <Carte className="space-y-2">
          {zones.intro.map((p) => (
            <p key={p} className="text-t-detail text-gris leading-relaxed">{p}</p>
          ))}
        </Carte>
        <p className="bg-blanc rounded-carte border border-bord shadow-relief border-l-4 border-l-vert p-[var(--dans)] text-t-texte text-indigo leading-relaxed font-semibold">{zones.rpe_decide}</p>
        </aside>
        <div className={s.principal}>

        {(() => {
          // Un seul bouton vert par écran (trame, choix du coach du 03/12) : celui du premier test ouvert sans valeur.
          const premier = tests.find((t) => !valeurAffichee(t.cle, profil) && testOuvert(t.cle, zones, profil))?.cle ?? null;
          return tests.map((t) => {
          const fait = valeurAffichee(t.cle, profil);
          const disponible = testOuvert(t.cle, zones, profil);
          const change = t.change.map((m) => remplir(m, valeurs));
          return (
            <Carte key={t.cle} id={t.cle} className="space-y-3 scroll-mt-20">
              <h2 className="text-t-carte font-extrabold text-indigo leading-snug">{t.titre}</h2>
              {fait ? (
                <p className="text-sm font-semibold text-vert-fonce">
                  Ta valeur : {fait.valeur}{fait.le ? ` · le ${dateLongue(fait.le, true)}` : ''}
                </p>
              ) : <p className="text-sm text-gris">Pas encore de valeur.</p>}
              {t.cle === 'vitesse_critique' && avertissementVc(profil.d_prime_m) && <p className={s.refusCalcul}>{avertissementVc(profil.d_prime_m)}</p>}
              {/* C12 (moteur 8.462, revue des plans du 12/11/2026) : sur la route, un objectif à plus de 5 % de ce que sa
                  vitesse critique prédit, dit à l'athlète avec une cible proposée ; il garde son choix (BROUILLON). */}
              {t.cle === 'vitesse_critique' && (() => {
                const e = ecartObjectifVc(plan.course.format, plan.course.temps_cible, profil.vc_ms);
                return e ? <p className="text-sm text-indigo leading-relaxed bg-sauge-clair rounded-bloc p-3">{texteEcartObjectifVc(e)}</p> : null;
              })()}
              {/* Le seuil 1 recoupé (moteur 8.320), comme le calculateur : sans l'allure du palier, une invitation ;
                  avec la vitesse critique, la situation du test et la phrase de transparence. */}
              {t.cle === 'parole' && zones.recoupement && profil.fc_seuil1 !== null && profil.v_seuil1_ms === null && profil.vc_ms === null && (
                <p className="text-sm text-gris leading-relaxed">{zones.recoupement.textes.sans_allure}</p>
              )}
              {t.cle === 'parole' && texteRecoupement(profil, zones) && (
                <p className="text-sm text-indigo leading-relaxed bg-sauge-clair rounded-bloc p-3">{texteRecoupement(profil, zones)}</p>
              )}
              {!accord ? (
                <p className="text-sm text-gris">Ton coach attend encore ton accord pour garder tes repères : réponds oui à son message, puis reviens ici.</p>
              ) : disponible ? (
                <FormulaireZones
                  cle={t.cle}
                  planId={ctx.cle}
                  consentement={zones.consentement}
                  consentementDonne={consentementDonne || ctx.coache}
                  allureActuelle={t.cle === 'parole' && profil.v_seuil1_ms !== null
                    ? (allure(profil.v_seuil1_ms).split(':') as [string, string]) : null}
                  valeurActuelle={t.cle === 'parole' ? (profil.fc_seuil1?.toString() ?? null)
                    : t.cle === 'fc_seuil2' ? (profil.fc_seuil2?.toString() ?? null) : (profil.vc_ms !== null ? 'fait' : null)}
                  demonstration={ctx.demonstration}
                  principal={t.cle === premier}
                />
              ) : (
                <p className="text-sm text-gris">Ce test s’ouvre une fois ta vitesse critique enregistrée.</p>
              )}
              <details open={ouvert === t.cle} className="group border-t border-bord">
                {/* Validé par le coach le 05/11/2026 (1A ; « Comment faire le test › », le texte de la synthèse). */}
                <summary className="cursor-pointer list-none flex items-center justify-between min-h-11 text-t-detail font-bold text-vert">
                  <span>Comment faire le test</span><span aria-hidden className="inline-block transition-transform group-open:rotate-90">›</span>
                </summary>
                <div className="mb-1 p-3 rounded-bloc bg-sauge-clair text-t-texte text-gris leading-relaxed space-y-2">
                  <p><strong className="text-indigo">Ce qu’il mesure.</strong> {t.mesure}</p>
                  <p><strong className="text-indigo">Pour qui.</strong> {t.pour_qui}</p>
                  <p><strong className="text-indigo">Quand.</strong> {t.cle === 'fc_seuil2' && fcSeuil2HorsPlan(zones) ? (ctx.coache ? QUAND_FC_SEUIL2_HORS_PLAN_COACHE : QUAND_FC_SEUIL2_HORS_PLAN) : t.quand}</p>
                  {t.materiel.length > 0 && (
                    <div>
                      <strong className="text-indigo">Ce qu’il te faut.</strong>
                      <ul className="list-disc pl-5 mt-1 space-y-0.5">{t.materiel.map((m) => <li key={m}>{m}</li>)}</ul>
                    </div>
                  )}
                  <div>
                    <strong className="text-indigo">{t.cle === 'fc_seuil2' ? 'Comment.' : 'Le test.'}</strong>
                    <ol className="list-decimal pl-5 mt-1 space-y-1">{t.etapes.map((e) => <li key={e}>{e}</li>)}</ol>
                  </div>
                  {t.duree && <p>{t.duree}</p>}
                  <div>
                    <strong className="text-indigo">Ce que ça change dans ta préparation.</strong>
                    <ul className="list-disc pl-5 mt-1 space-y-0.5">
                      {t.change.map((m, i) => <li key={m}>{change[i] ?? t.change_general[i]}</li>)}
                    </ul>
                  </div>
                  {t.limites && <p><strong className="text-indigo">Ses limites.</strong> {t.limites}</p>}
                </div>
              </details>
            </Carte>
          );
          });
        })()}

        {consentementDonne && !ctx.demonstration && !ctx.coache && <EffacerReperes planId={ctx.cle} libelle={zones.effacer} />}
        </div>
      </Corps>
    </Page>
  );
}
