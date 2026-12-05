'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import clsx from 'clsx';
import { enregistrerProfilGratuit } from '@/lib/app/actionsGratuit';
import { brouillonVide, garderBrouillon, lireBrouillon } from '@/lib/app/brouillonGratuit';
import {
  CONSEILS_GRATUITS, SAISIE_VIDE, aDesFc, aDesTests, calculer, saisieDepuis,
  type Calcul, type Saisie, type TestsGratuits,
} from '@/lib/app/profilGratuit';
import { allure, profilCoureur } from '@/lib/app/zones';
import { AllerPlusLoin } from './AllerPlusLoin';
import s from './habillage/habillage.module.css';
import { Ic } from './habillage/Pieces';
import { Bandeau, CoinGratuit, Corps, Page, Titre } from './habillage/Bandeau';
import Zones from './habillage/Zones';

// Le profil de l'app gratuite (maquette « Profil » validée le 16/11/2026, textes mot pour mot) : les
// trois tests, les repères et le style de coureur qui en sortent (les calculs de l'app des acheteurs, lib/app/zones.ts).
// Maquette v5 (écrans 7 et 8, validée le 01/12/2026) : la carte d'identité de coureur, vide puis remplie ; « Tes zones »
// depuis le tableau du moteur (lib/app/zonesDuProfil.ts). Les séances types de la v4 attendent le moteur.
// Un visiteur voit son résultat sans rien enregistrer (le calcul tourne ici, dans son navigateur ; son brouillon ne
// dépasse pas l'onglet) ; un compte gratuit l'enregistre dans son compte.

export const CONSENTEMENT_FC = 'J’accepte que City to Summit garde ces valeurs dans mon compte, seulement pour établir mes zones et mes repères. Je peux les effacer à tout moment.';

export default function ProfilGratuit({ compte, gardee, consentementDonne, ouvrirTest, email, planOuvert = false }: {
  compte: boolean; gardee: { tests: TestsGratuits } | null; consentementDonne: boolean; ouvrirTest: boolean;
  email?: string; planOuvert?: boolean;
}) {
  const router = useRouter();
  const depart: Saisie = gardee ? saisieDepuis(gardee.tests) : SAISIE_VIDE;
  const calculDepart = gardee ? calculer(depart, '') : null;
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
    setCalcul(c);
    setEtape('resultat');
  }
  // Une nouvelle vue du profil s'ouvre en haut.
  useEffect(() => { window.scrollTo(0, 0); }, [etape]);

  const coin = <CoinGratuit cas={compte ? 'gratuit' : 'visiteur'} email={email} />;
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

            <section className={s.carte}>
              <Numero n="03" titre="Ta FC au seuil 2" />
              <p className={s.cP}>
                Une fois ta vitesse critique connue, sur le plat : 15 min d’échauffement, puis 2 blocs de 10 minutes à 95 % de ta vitesse critique. Note ta FC en fin de second bloc.
              </p>
              <Champ id="fc2" titre="FC en fin de bloc · bpm" valeur={saisie.fc2} onChange={champ('fc2')} placeholder="facultatif" />
            </section>

            {compte && !consentementDonne && aDesFc(saisie) && (
              <label className="flex gap-2.5 items-start text-sm text-gris cursor-pointer">
                <input type="checkbox" className="mt-1 w-4 h-4 accent-teal" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
                <span>{CONSENTEMENT_FC}</span>
              </label>
            )}
            {erreur && <p role="alert" className={s.err}>{erreur}</p>}
            <button type="submit" disabled={enCours} className={clsx(s.btn, s.press)}>Calculer mes zones</button>
            <p className={s.aide}>Ces repères informent, ils ne remplacent pas un avis médical personnalisé.</p>
          </form>
        </Corps>
      </Page>
    );
  }

  const c = calcul && calcul.ok ? calcul : null;
  const profil = c?.profil;
  const coureur = profil ? profilCoureur(profil) : null;
  const conseils = coureur && coureur.coefficient < 0.9 ? CONSEILS_GRATUITS.rapide : CONSEILS_GRATUITS.endurant;
  const tests = c?.tests ?? {};
  const reperes: [string, string | null, string, string][] = [
    ['Seuil 1', profil?.fc_seuil1 != null ? String(profil.fc_seuil1) : null, 'bpm · test de la parole', 'test de la parole'],
    ['Vitesse critique', profil?.vc_ms != null ? allure(profil.vc_ms) : null, 'min/km · ton seuil 2 en allure', '3 et 12 minutes'],
    ['Seuil 2', profil?.fc_seuil2 != null ? String(profil.fc_seuil2) : null, 'bpm · mesurée en séance', 'en séance, sur le plat'],
  ];
  const cartes = (
    <div className={s.reperes}>
      {reperes.map(([titre, valeur, unite, test]) => valeur ? (
        <div key={titre} className={s.repere}><span>{titre}</span><b>{valeur}</b><small>{unite}</small></div>
      ) : (
        <button key={titre} type="button" onClick={ouvrir} className={clsx(s.repere, titre === 'Seuil 2' ? s.ens : s.am, s.press)}><span>{titre}</span><b>{titre === 'Seuil 2' ? 'ensuite' : 'à mesurer'}</b><small>{test} ›</small></button>
      ))}
    </div>
  );
  const listeDesTests = (
    <ul className={s.tests}>
      <LigneTest no="01" titre="La vitesse critique" detail={profil?.vc_ms != null ? `${allure(profil.vc_ms)} /km` : '3 minutes puis 12 minutes à fond, sur le plat'} fait={profil?.vc_ms != null} etat="à faire" ouvrir={ouvrir} />
      <LigneTest no="02" titre="Le test de la parole" detail={tests.parole ? `${tests.parole.fc_seuil1} bpm` : 'des paliers de 3 minutes : ton seuil 1'} fait={Boolean(tests.parole)} etat="à faire" ouvrir={ouvrir} />
      <LigneTest no="03" titre="Ta FC au seuil 2" detail={tests.fc2 ? `${tests.fc2.fc_seuil2} bpm` : 'en séance, une fois le test 01 fait'} fait={Boolean(tests.fc2)} etat={profil?.vc_ms != null ? 'à mesurer' : 'ensuite'} ouvrir={ouvrir} />
    </ul>
  );
  const visiteur = !compte && aDesTests(tests) && (
    <p className={s.cP}>
      Sans compte, tu vois tes résultats. Pour les garder sur ton téléphone et ton ordinateur, ton e-mail suffit, sans mot de passe.{' '}
      <Link href="/app/me-connecter" className={s.enLigne}>Créer mon compte ›</Link>
    </p>
  );
  return (
    <Page className={s.profilCote}>
      <Bandeau droite={coin}>
        <div className={s.styleC}>
          <span className={s.eyebrow}>Ta carte d’identité de coureur</span>
          <h1>{!c ? 'Trois repères, deux tests' : coureur ? coureur.nom : 'Il reste ta vitesse critique'}</h1>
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
            {!c ? 'Deux tests de terrain, sur le plat, sans laboratoire, puis ta FC au seuil 2 relevée en séance.'
              : coureur ? coureur.texte : 'Il se tire de ton test de vitesse critique : plutôt rapide ou plutôt endurant.'}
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
            <Link href="/app/bibliotheque/zones" className={clsx(s.rang, s.press)}>
              <span className={clsx(s.rond, s.m)}><Ic p="livre" taille="m" /></span>
              <span className={s.txt}><span className={s.eyebrow}>Pour comprendre</span><b>Domaines et zones d’intensité</b><span>Les quatre domaines d’effort, et comment savoir dans lequel tu cours.</span></span>
              <Ic p="chevron" />
            </Link>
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
            <Zones profil={profil!} />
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
        {c && <AllerPlusLoin planOuvert={planOuvert} titre="Un plan qui part de ce profil, et de ce que tu cours chaque semaine." texte="" lienTexte="Voir le plan et le coaching"
          sansPlan={{ titre: 'Tes zones sont prêtes. Pour les faire travailler chaque semaine : un coaching individualisé.', lienTexte: 'Voir le coaching' }} />}
      </Corps>
    </Page>
  );
}

function Apport({ picto, titre, texte }: { picto: 'zones' | 'pouls' | 'fiche' | 'eclair'; titre: string; texte: string }) {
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

function LigneTest({ no, titre, detail, fait, etat, ouvrir }: { no: string; titre: string; detail: string; fait: boolean; etat: string; ouvrir: () => void }) {
  return (
    <li>
      <button type="button" className={s.test} onClick={ouvrir}>
        <span className={s.no}>{no}</span>
        <span>{titre}<span className={s.d}>{detail}</span></span>
        {fait ? <span className={s.fait2}><Ic p="coche" taille="xs" />fait</span> : <span className={s.etatTest}>{etat}</span>}
      </button>
    </li>
  );
}
