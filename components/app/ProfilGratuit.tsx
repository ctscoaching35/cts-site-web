'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import clsx from 'clsx';
import { enregistrerProfilGratuit } from '@/lib/app/actionsGratuit';
import { brouillonVide, garderBrouillon, lireBrouillon } from '@/lib/app/brouillonGratuit';
import {
  CONSEILS_GRATUITS, SAISIE_VIDE, aDesFc, aDesTests, calculDesTests, calculer, saisieDepuis,
  type Calcul, type Saisie, type TestsGratuits,
} from '@/lib/app/profilGratuit';
import { allure, profilCoureur } from '@/lib/app/zones';
import { profilExemple } from '@/lib/app/coureurExemple';
import { AllerPlusLoin } from './AllerPlusLoin';
import { lienDuTest, pageDuTest, type PageTest, type SlugTest } from '@/lib/app/pagesDesTests';
import s from './habillage/habillage.module.css';
import { Ic } from './habillage/Pieces';
import { Bandeau, CoinGratuit, Corps, Page, Titre } from './habillage/Bandeau';
import { Carte, TitreSection } from './habillage/Briques';
import Zones from './habillage/Zones';

// Le profil de l'app gratuite (maquette « Profil » validée le 16/11/2026, textes mot pour mot) : les
// trois tests, les repères et le style de coureur qui en sortent (les calculs de l'app des acheteurs, lib/app/zones.ts).
// Maquette v5 (écrans 7 et 8, validée le 01/12/2026) : la carte d'identité de coureur, vide puis remplie ; « Tes zones »
// depuis le tableau du moteur (lib/app/zonesDuProfil.ts). Les séances types de la v4 attendent le moteur.
// Un visiteur voit son résultat sans rien enregistrer (le calcul tourne ici, dans son navigateur ; son brouillon ne
// dépasse pas l'onglet) ; un compte gratuit l'enregistre dans son compte.

// Un coaché (07/12/2026) : ses valeurs vont aussi à ses coachs et dans son Nolio (texte à faire valider par le coach).
export const CONSENTEMENT_FC_COACHE = 'J’accepte que City to Summit garde ces valeurs dans mon compte et les partage avec mes coachs et dans mon Nolio, pour établir mes zones et mes repères. Je peux les effacer à tout moment.';
// À la création du compte (09/12/2026) : donné une fois, il couvre les FC de ses tests d'après et leur usage dans ses fiches de course.
export const CONSENTEMENT_FC_COMPTE = 'J’accepte que City to Summit garde mes valeurs de FC dans mon compte, pour établir mes zones et mes repères et les utiliser dans mes fiches de course. Je peux les effacer à tout moment.';
export const CONSENTEMENT_FC = 'J’accepte que City to Summit garde ces valeurs dans mon compte, seulement pour établir mes zones et mes repères. Je peux les effacer à tout moment.';

// test : la page d'un seul test (/app/profil/test/<slug>, retouche du coach du 05/12/2026), son protocole détaillé tiré des
// fiches (lib/app/pagesDesTests.ts) et, en bas, la saisie de son résultat ; une fois enregistré, retour au profil.
export default function ProfilGratuit({ compte, gardee, consentementDonne, ouvrirTest, email, planOuvert = false, test, apres = null }: {
  compte: boolean; gardee: { tests: TestsGratuits } | null; consentementDonne: boolean; ouvrirTest: boolean;
  email?: string; planOuvert?: boolean; test?: SlugTest;
  // Sous les tests : la carte « Ton profil de traileur » d'un coaché (coach, 06/12/2026) ; il n'a alors pas l'invitation au coaching.
  apres?: React.ReactNode;
}) {
  const router = useRouter();
  const depart: Saisie = gardee ? saisieDepuis(gardee.tests) : SAISIE_VIDE;
  const calculDepart = gardee ? calculDesTests(gardee.tests) : null;
  const [saisie, setSaisie] = useState<Saisie>(depart);
  const [calcul, setCalcul] = useState<Calcul | null>(calculDepart?.ok ? calculDepart : null);
  // La carte d'abord, même vide ; « ?test=1 » ouvre la saisie.
  const [etape, setEtape] = useState<'resultat' | 'test'>(ouvrirTest ? 'test' : 'resultat');
  const [consent, setConsent] = useState(false);
  const [erreur, setErreur] = useState('');
  const [statut, setStatut] = useState('');
  const [enCours, setEnCours] = useState(false);

  // Un visiteur qui revient sur son profil dans la même session retrouve ce qu'il avait sous les yeux.
  useEffect(() => {
    if (compte) return;
    const b = lireBrouillon();
    if (brouillonVide(b) || !b) return;
    const c = calculer(b, '');
    setSaisie(b);
    if (c.ok) {
      setCalcul(c);
      if (!ouvrirTest) setEtape('resultat');
    }
  }, [compte, ouvrirTest]);

  const champ = (cle: keyof Saisie) => (e: React.ChangeEvent<HTMLInputElement>) => setSaisie((s) => ({ ...s, [cle]: e.target.value }));
  const ouvrir = () => { setErreur(''); setStatut(''); setEtape('test'); };

  async function valider(e: React.FormEvent) {
    e.preventDefault();
    setErreur('');
    setStatut('');
    const c = calculer(saisie, new Date().toISOString().slice(0, 10));
    if (!c.ok) { setErreur(c.message); return; }
    if (compte) {
      setEnCours(true);
      const r = await enregistrerProfilGratuit({ saisie, consentementFc: consent });
      setEnCours(false);
      if (!r.ok) { setErreur(r.message); return; }
      setStatut(r.message);
      router.refresh();
    } else garderBrouillon(saisie);
    if (test) { router.push('/app/profil'); return; }
    setCalcul(c);
    setEtape('resultat');
  }
  // Une nouvelle vue du profil s'ouvre en haut.
  useEffect(() => { window.scrollTo(0, 0); }, [etape]);

  const coin = <CoinGratuit cas={compte ? 'gratuit' : 'visiteur'} email={email} />;
  const saisieVc = (
        <section className={s.carte}>
          <Numero n="01" titre="La vitesse critique" />
          <p className={s.cP}>
            Sur le plat, le même jour : <strong>3 minutes à fond</strong>, 30 minutes de récupération, puis <strong>12 minutes à fond</strong>. Note la distance de chaque effort. D’autres durées marchent : chaque effort de 2 à 15 minutes, au moins 5 minutes d’écart entre les deux.
          </p>
          <div className={s.deux}>
            <Champ id="e1t" titre="Effort 1 · min" valeur={saisie.e1t} onChange={champ('e1t')} placeholder="3" />
            <Champ id="e1d" titre="Distance · m" valeur={saisie.e1d} onChange={champ('e1d')} placeholder="1020" />
            <Champ id="e2t" titre="Effort 2 · min" valeur={saisie.e2t} onChange={champ('e2t')} placeholder="12" />
            <Champ id="e2d" titre="Distance · m" valeur={saisie.e2d} onChange={champ('e2d')} placeholder="3480" />
          </div>
          <p className={s.aide}>Ce test montre ton style de coureur, ramené à un test de référence.</p>
        </section>
  );
  const saisieParole = (
        <section className={s.carte}>
          <Numero n="02" titre="Le test de la parole" />
          <p className={s.cP}>
            Des paliers de 3 minutes sur le plat, de plus en plus rapides. Les 30 dernières secondes de chaque palier, compte à voix haute de 1 à 30. Au premier palier où ta respiration te coupe, note ta FC et ton allure : c’est ton seuil 1.
          </p>
          <div className={s.deux}>
            <Champ id="fc1" titre="FC au palier · bpm" valeur={saisie.fc1} onChange={champ('fc1')} placeholder="152" />
            <Champ id="al1" titre="Allure · min/km" valeur={saisie.al1} onChange={champ('al1')} placeholder="4:30" inputMode="text" />
          </div>
        </section>
  );
  const saisieFc2 = (
        <section className={s.carte}>
          <Numero n="03" titre="La mesure de ta FC au seuil 2" />
          <p className={s.cP}>
            Une fois ta vitesse critique connue, sur le plat : 15 min d’échauffement, puis 2 blocs de 10 minutes à 95 % de ta vitesse critique. Note ta FC en fin de second bloc.
          </p>
          <Champ id="fc2" titre="FC en fin de bloc · bpm" valeur={saisie.fc2} onChange={champ('fc2')} placeholder="facultatif" />
        </section>
  );
  const basDuFormulaire = (
    <>
          {compte && !consentementDonne && aDesFc(saisie) && (
            <label className="flex gap-2.5 items-start text-sm text-gris cursor-pointer">
              <input type="checkbox" className="mt-1 w-4 h-4 accent-teal" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
              <span>{apres ? CONSENTEMENT_FC_COACHE : CONSENTEMENT_FC}</span>
            </label>
          )}
          {erreur && <p role="alert" className={s.err}>{erreur}</p>}
          <button type="submit" disabled={enCours} className={clsx(s.btn, s.press)}>Calculer mes zones</button>
          <p className={s.aide}>Ces repères informent, ils ne remplacent pas un avis médical personnalisé.</p>
    </>
  );

  const page = test ? pageDuTest(test) : undefined;
  if (page) {
    const vcConnue = Boolean(calcul?.ok && calcul.profil.vc_ms != null) || [saisie.e1t, saisie.e1d, saisie.e2t, saisie.e2d].every((v) => v.trim() !== '');
    return (
      <Page className={s.etroite}>
        <Bandeau retour={{ href: '/app/profil', libelle: 'Retour à mon profil' }}>
          <Titre surtitre={`Test ${page.no} · ta carte d’identité de coureur`} titre={page.titre}>
            <p>{page.accroche}</p>
          </Titre>
        </Bandeau>
        <Corps>
          <DetailDuTest page={page} vcMs={calcul?.ok ? calcul.profil.vc_ms : null} />
          <TitreSection titre="Ton résultat" />
          {page.slug === 'fc-seuil-2' && !vcConnue ? (
            <Carte>
              <p className={s.cP}>Cette séance se cale sur ta vitesse critique : fais d’abord le test 01.</p>
              <Link href={lienDuTest('vitesse-critique')} className={clsx(s.btn, s.press)}>Le test 01</Link>
            </Carte>
          ) : (
            <form onSubmit={valider} className="flex flex-col gap-3.5">
              {page.slug === 'vitesse-critique' ? saisieVc : page.slug === 'parole' ? saisieParole : saisieFc2}
              {basDuFormulaire}
            </form>
          )}
          <p className={s.note}><Link href={`/app/bibliotheque/${page.fiche}`}>La fiche complète ›</Link></p>
        {apres}
        </Corps>
      </Page>
    );
  }
  if (etape === 'test') {
    return (
      <Page className={s.etroite}>
        <header className={clsx(s.bandeau, s.court, s.contours)}>
          <div className={s.heroTop}>
            <button type="button" className={clsx(s.lienClair, s.retour, s.press)} onClick={() => { setErreur(''); setEtape('resultat'); }}>
              <Ic p="chevron" />Retour à mon profil
            </button>
            {coin}
          </div>
          <Titre surtitre="Ta carte d’identité de coureur" titre="Tes tests de terrain">
            <p>Remplis ce que tu as : ton profil se complète test après test.</p>
          </Titre>
        </header>
        <Corps>
          <form onSubmit={valider} className="flex flex-col gap-3.5">
            {saisieVc}

            {saisieParole}

            {saisieFc2}

            {basDuFormulaire}
          </form>
        {apres}
        </Corps>
      </Page>
    );
  }

  const c = calcul && calcul.ok ? calcul : null;
  const profil = c?.profil;
  const coureur = profil ? profilCoureur(profil) : null;
  const conseils = coureur && coureur.coefficient < 0.9 ? CONSEILS_GRATUITS.rapide : CONSEILS_GRATUITS.endurant;
  const tests = c?.tests ?? {};
  const reperes: [string, string | null, string, string, SlugTest][] = [
    ['Seuil 1', profil?.fc_seuil1 != null ? String(profil.fc_seuil1) : null, 'bpm · test de la parole', 'test de la parole', 'parole'],
    ['Vitesse critique', profil?.vc_ms != null ? allure(profil.vc_ms) : null, 'min/km · ton seuil 2 en allure', '3 et 12 minutes', 'vitesse-critique'],
    ['Seuil 2', profil?.fc_seuil2 != null ? String(profil.fc_seuil2) : null, 'bpm · mesurée en séance', 'en séance, sur le plat', 'fc-seuil-2'],
  ];
  const cartes = (
    <div className={s.reperes}>
      {reperes.map(([titre, valeur, unite, test, slug]) => valeur ? (
        <div key={titre} className={s.repere}><span>{titre}</span><b>{valeur}</b><small>{unite}</small></div>
      ) : (
        <Link key={titre} href={lienDuTest(slug)} className={clsx(s.repere, titre === 'Seuil 2' ? s.ens : s.am, s.press)}><span>{titre}</span><b>{titre === 'Seuil 2' ? 'ensuite' : 'à mesurer'}</b><small>{test} ›</small></Link>
      ))}
    </div>
  );
  const listeDesTests = (
    <ul className={s.tests}>
      <LigneTest no="01" titre="La vitesse critique" detail={profil?.vc_ms != null ? `${allure(profil.vc_ms)} /km` : '3 minutes puis 12 minutes à fond, sur le plat'} fait={profil?.vc_ms != null} etat="à faire" href={lienDuTest('vitesse-critique')} />
      <LigneTest no="02" titre="Le test de la parole" detail={tests.parole ? `${tests.parole.fc_seuil1} bpm` : 'des paliers de 3 minutes : ton seuil 1'} fait={Boolean(tests.parole)} etat="à faire" href={lienDuTest('parole')} />
      <LigneTest no="03" titre="La mesure de ta FC au seuil 2" detail={tests.fc2 ? `${tests.fc2.fc_seuil2} bpm` : 'en séance, une fois le test 01 fait'} fait={Boolean(tests.fc2)} etat={profil?.vc_ms != null ? 'à mesurer' : 'ensuite'} href={lienDuTest('fc-seuil-2')} />
    </ul>
  );
  const visiteur = !compte && aDesTests(tests) && (
    <p className={s.cP}>
      Sans compte, tu testes et tu vois tes résultats le temps de ta visite. Avec ton e-mail, sans mot de passe, tu les gardes et tu ajoutes tes courses à ton calendrier.{' '}
      <Link href="/app/me-connecter" className={s.enLigne}>Créer mon compte ›</Link>
    </p>
  );
  return (
    <Page className={s.profilCote}>
      <Bandeau droite={coin}>
        <div className={s.styleC}>
          <span className={s.eyebrow}>Ta carte d’identité de coureur</span>
          <h1>{!c ? 'Trois repères à mesurer' : coureur ? coureur.nom : profil?.vc_ms != null ? 'Tes repères' : 'Il reste ta vitesse critique'}</h1>
          {coureur && (
            <>
              <div className={s.curseur} role="img" aria-label={`Entre rapide et endurant, tu es ${coureur.nom.toLowerCase()}`}>
                <i style={{ left: `${Math.max(0, Math.min(100, ((coureur.coefficient - 0.8) / 0.2) * 100))}%` }} />
              </div>
              <div className={s.curseurL} aria-hidden="true">
                <span className={clsx(coureur.coefficient < 0.9 && s.ici)}>plutôt rapide</span>
                <span className={clsx(coureur.coefficient >= 0.9 && s.ici)}>plutôt endurant</span>
              </div>
            </>
          )}
          <p>
            {!c ? 'Deux tests de terrain et une mesure en séance, sur le plat, sans laboratoire.'
              : coureur ? coureur.texte
              : profil?.vc_ms != null ? 'Ton style de coureur, plutôt rapide ou plutôt endurant, se lit sur les deux efforts du test de vitesse critique : entre-les pour le voir.'
                : 'Il se tire de ton test de vitesse critique : plutôt rapide ou plutôt endurant.'}
          </p>
          {cartes}
          {!c && <button type="button" onClick={ouvrir} className={clsx(s.btn, s.clair, s.press)}>Entrer mon premier test</button>}
        </div>
      </Bandeau>
      <Corps>
        {statut && <p role="status" className={s.mq}>{statut}</p>}
        {!c ? (
          <>
            <section className={s.carte}>
              <h2 className={s.cT}>Ce que tes tests t’apportent</h2>
              <ul className={s.points}>
                <Apport picto="zones" titre="Tes zones" texte="Sept zones, de la récupération au sprint, avec ta FC et ton allure pour chacune." />
                <Apport picto="pouls" titre="Ton style de coureur" texte="Plutôt rapide ou plutôt endurant : où est ta marge de progrès." />
                <Apport picto="fiche" titre="L’effort à tenir en course" texte="Tes fiches de course se lisent avec tes FC et tes allures, pas avec des moyennes." />
              </ul>
            </section>
            <div className={s.titreS}><h2>Les tests</h2></div>
            <section className={s.carte}>{listeDesTests}</section>
            {/* Retouche 3 du coach (05/12/2026) : avant le premier test, les zones d'un coureur exemple ; dès qu'un test a une valeur, les siennes. */}
            <Zones profil={profilExemple()} exemple sansSeances={Boolean(apres)} />
            {apres}
          </>
        ) : (
          <>
            <p className={s.note}>Tes repères, tirés de tes tests. Ils règlent tes zones, et la façon de gérer ta course.</p>
            {coureur && (
              <section className={s.carte}>
                <ul className={s.points}>
                  <Apport picto="eclair" titre="Loin de ta course" texte={conseils.loin} />
                  <Apport picto="fiche" titre="Près de ta course" texte={conseils.pres} />
                </ul>
                <p className={s.aide}>{CONSEILS_GRATUITS.note}</p>
              </section>
            )}
            <Zones profil={profil!} sansSeances={Boolean(apres)} />
            {apres}
            <Link href="/app/courses" className={clsx(s.rang, s.press)}>
              <span className={clsx(s.rond, s.n)}><Ic p="fiche" taille="m" /></span>
              <span className={s.txt}><span className={s.eyebrow}>Ensuite</span><b>Comprendre ta course</b><span>Tes repères servent maintenant dans tes fiches de course.</span></span>
              <Ic p="chevron" />
            </Link>
            <div className={s.titreS}><h2>Tes tests</h2></div>
            <section className={s.carte}>
              {listeDesTests}
              <button type="button" onClick={ouvrir} className={clsx(s.btn, s.press)}>Refaire ou entrer un test</button>
              {visiteur}
            </section>
          </>
        )}
        {c && !apres && <AllerPlusLoin planOuvert={planOuvert} titre="Un plan qui part de ce profil, et de ce que tu cours chaque semaine." texte="" lienTexte="Voir le plan et le coaching"
          sansPlan={{ titre: 'Tes zones sont prêtes. Pour les faire travailler chaque semaine : un coaching individualisé.', lienTexte: 'Voir le coaching' }} />}
      </Corps>
    </Page>
  );
}

export function Apport({ picto, titre, texte }: { picto: Parameters<typeof Ic>[0]['p']; titre: string; texte: string }) {
  return (
    <li>
      <span className={s.rondP}><Ic p={picto} taille="m" /></span>
      <div><b>{titre}</b><span className={s.t}>{texte}</span></div>
    </li>
  );
}

function Numero({ n, titre }: { n: string; titre: string }) {
  return (
    <div className={s.tTete}>
      <span className={s.no}>{n}</span>
      <h2>{titre}</h2>
    </div>
  );
}

function Champ({ id, titre, valeur, onChange, placeholder, inputMode = 'numeric' }: {
  id: string; titre: string; valeur: string; onChange: (e: React.ChangeEvent<HTMLInputElement>) => void; placeholder: string;
  inputMode?: 'numeric' | 'text';
}) {
  return (
    <label className={s.champ} htmlFor={id}>
      {titre}
      <input id={id} name={id} value={valeur} onChange={onChange} placeholder={placeholder} inputMode={inputMode} autoComplete="off" />
    </label>
  );
}

function LigneTest({ no, titre, detail, fait, etat, href }: { no: string; titre: string; detail: string; fait: boolean; etat: string; href: string }) {
  return (
    <li>
      <Link href={href} className={clsx(s.test, s.press)}>
        <span className={s.no}>{no}</span>
        <span>{titre}<span className={s.d}>{detail}</span></span>
        {fait ? <span className={s.fait2}><Ic p="coche" taille="xs" />fait</span> : <span className={s.etatTest}>{etat}</span>}
      </Link>
    </li>
  );
}

// Le détail d'un test, rubrique par rubrique (lib/app/pagesDesTests.ts) : pourquoi, avec quoi, l'échauffement, le déroulé pas à pas
// avec son exemple, ce qu'on relève, les erreurs, quand le refaire. vcMs : la vitesse critique connue, pour l'allure des blocs du test 03.
function DetailDuTest({ page, vcMs }: { page: PageTest; vcMs: number | null }) {
  const rubrique = (r: PageTest['avant'][number]) => (
    <Carte key={r.titre} surtitre={r.titre}>
      {r.points.map((p) => <p key={p} className={s.cP}>{p}</p>)}
    </Carte>
  );
  return (
    <>
      {page.avant.map(rubrique)}
      <TitreSection titre="Le déroulé" />
      <Carte surtitre="L’échauffement"><p className={s.cP}>{page.echauffement}</p></Carte>
      <Carte surtitre="Le test, pas à pas">
        <ul className={s.points}>
          {page.protocole.map((e, i) => (
            <li key={e.quoi}>
              <span className={s.rondP}>{i + 1}</span>
              <div><b>{e.quoi}</b><span className={s.t}>{e.consigne}</span></div>
            </li>
          ))}
        </ul>
        {page.slug === 'fc-seuil-2' && vcMs != null && (
          <p className={s.cP}>Pour toi, 95 % de ta vitesse critique : <strong>{allure(vcMs * 0.95)} /km</strong>.</p>
        )}
        <p className={s.aide}>Exemple : {page.exemple}</p>
      </Carte>
      {page.apres.map(rubrique)}
    </>
  );
}
