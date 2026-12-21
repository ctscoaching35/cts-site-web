'use client';

import Link from 'next/link';
import clsx from 'clsx';
import { useRef, useState } from 'react';
import { BOUTON, BOUTON_SECONDAIRE, Carte, CHAMP, LIEN, Surtitre } from '../Ui';
import { envoyerLePlan, genererLePlan, preparerLePlan } from '@/lib/app/actionsPlanCoaching';
import {
  champDuRefus, CHAMPS_DE_L_ECRAN, dureeDite, jourDit, refusDeLaSl, SL_BORNES, slProposee, SOURCE_DITE, TEXTES_PLAN, valeurDuQuestionnaire, type ChampDeLEcran,
} from '@/lib/app/ecranPlanCoaching';
import { deQui } from '@/lib/app/elision';
import { CRANS, JOURS, JOURS_COURTS, NOMS_CRANS, TERRAINS } from '@/lib/questionnairePlan';

// L'ÉCRAN DU PLAN D'UN COACHING (21/12, décisions 732 à 746) : le coach prépare (ce que le site sait déjà, ce qu'il complète, ses curseurs), donne le
// jour de départ et la sortie longue, génère, relit, puis envoie dans le Nolio du coaché. Trois gestes, ceux de lib/app/actionsPlanCoaching.ts, appelés
// seulement sur un clic ou une saisie : rien ne s'écrit ni ne part à l'affichage. Les mots et les règles : lib/app/ecranPlanCoaching.ts.
type Reponse = Awaited<ReturnType<typeof preparerLePlan>>;
export type Formulaire = Extract<Reponse, { ok: true }>;
type Saisie = Parameters<typeof genererLePlan>[1];
type Etat = Formulaire['etat'];
type Envoi = Awaited<ReturnType<typeof envoyerLePlan>>;

const nombre = (v: unknown): number | null => {
  if (v === null || v === undefined || String(v).trim() === '') return null;
  const n = Number(String(v).replace(',', '.'));
  return Number.isFinite(n) ? n : null;
};
const capitale = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const CHOIX = 'inline-flex items-center justify-center min-h-11 px-3.5 rounded-champ border text-t-detail font-bold';
const choix = (actif: boolean) => clsx(CHOIX, actif ? 'bg-indigo border-indigo text-blanc' : 'bg-blanc border-indigo/20 text-indigo');

// La valeur d'un champ, dite au coach.
function dire(c: ChampDeLEcran, v: unknown): string | null {
  if (v === null || v === undefined || v === '' || (Array.isArray(v) && !v.length)) return null;
  if (c.genre === 'cran') return NOMS_CRANS[CRANS.indexOf(v as (typeof CRANS)[number])] ?? String(v);
  if (c.genre === 'terrain') return TERRAINS.find((t) => t.cle === v)?.libelle ?? String(v);
  if (c.genre === 'ouinon') return v === 'oui' ? 'Oui' : v === 'non' ? 'Non' : String(v);
  if (c.genre === 'jours') return JOURS.filter((j) => (v as string[]).includes(j)).map((j) => JOURS_COURTS[JOURS.indexOf(j)]).join(' · ');
  if (c.genre === 'jour') return capitale(String(v));
  if (c.cle === 'date_course') return capitale(jourDit(String(v)));
  return `${String(v).replace('.', ',')}${c.unite ? ` ${c.unite}` : ''}`;
}

// Le champ de saisie d'une donnée, selon son genre.
function Saisir({ c, valeur, changer }: { c: ChampDeLEcran; valeur: unknown; changer: (v: unknown) => void }) {
  const nom = `plan-${c.cle}`;
  if (c.genre === 'cran' || c.genre === 'terrain' || c.genre === 'ouinon') {
    const options: [string, string][] = c.genre === 'cran' ? CRANS.map((k, i) => [k, NOMS_CRANS[i]]) : c.genre === 'terrain' ? TERRAINS.map((t) => [t.cle, t.libelle]) : [['oui', 'Oui'], ['non', 'Non']];
    return (
      <div role="group" aria-label={c.titre} className="flex flex-wrap gap-2">
        {options.map(([cle, libelle]) => <button key={cle} type="button" aria-pressed={valeur === cle} onClick={() => changer(cle)} className={choix(valeur === cle)}>{libelle}</button>)}
      </div>
    );
  }
  if (c.genre === 'jours') {
    const choisis = Array.isArray(valeur) ? (valeur as string[]) : [];
    return (
      <div role="group" aria-label={c.titre} className="flex flex-wrap gap-2">
        {JOURS.map((j, i) => (
          <button key={j} type="button" aria-pressed={choisis.includes(j)} className={choix(choisis.includes(j))}
            onClick={() => changer(JOURS.filter((x) => (x === j ? !choisis.includes(j) : choisis.includes(x))))}>{JOURS_COURTS[i]}</button>
        ))}
      </div>
    );
  }
  if (c.genre === 'jour') {
    return (
      <select id={nom} aria-label={c.titre} value={String(valeur ?? '')} onChange={(e) => changer(e.target.value)} className={clsx(CHAMP, 'max-w-[220px]')}>
        <option value="" disabled>Choisis un jour</option>
        {JOURS.map((j) => <option key={j} value={j}>{capitale(j)}</option>)}
      </select>
    );
  }
  return (
    <span className="flex items-center gap-2">
      <input id={nom} aria-label={c.titre} value={String(valeur ?? '')} onChange={(e) => changer(e.target.value)} inputMode={c.genre === 'nombre' ? 'decimal' : 'text'}
        className={clsx(CHAMP, 'max-w-[160px]')} />
      {c.unite && <span className="text-t-detail text-gris">{c.unite}</span>}
    </span>
  );
}

const Refus = ({ texte }: { texte?: string | null }) => (texte ? <p role="alert" className="mt-1.5 text-t-detail font-semibold text-danger">{texte}</p> : null);

export default function GenererLePlan({ planId, prenom, aujourdhui, initial, saisieInitiale, envoyeLe = null, demonstration = false, alerte = null }: {
  planId: string; prenom: string; aujourdhui: string; initial: Formulaire; saisieInitiale: Saisie; envoyeLe?: string | null; demonstration?: boolean; alerte?: string | null;
}) {
  const [f, setF] = useState<Formulaire>(initial);
  const [etat, setEtat] = useState<Etat>(initial.etat);
  const [saisie, setSaisie] = useState<Saisie>(() => ({ ...saisieInitiale,
    sl_actuelle_min: slProposee(nombre(saisieInitiale.sl_actuelle_min), initial.sl_minimale?.minutes ?? null) ?? saisieInitiale.sl_actuelle_min ?? null }));
  const [ouverts, setOuverts] = useState<string[]>([]);
  const [erreurs, setErreurs] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(alerte);
  const [remontee, setRemontee] = useState(false);
  const [calcul, setCalcul] = useState(false);
  const [enCours, setEnCours] = useState<'generer' | 'envoyer' | null>(null);
  const [aConfirmer, setAConfirmer] = useState(false);
  const [envoi, setEnvoi] = useState<Envoi | null>(null);
  const [envoyeCeJour, setEnvoyeCeJour] = useState(false);
  const [reglages, setReglages] = useState(initial.etat.etat === 'aucun');
  const tour = useRef(0);
  const minuterie = useRef<ReturnType<typeof setTimeout> | null>(null);
  const haut = useRef<HTMLDivElement>(null);

  // Ce qui était à compléter à l'ouverture reste dans « À compléter » pendant la saisie : aucun champ ne change de place sous les doigts.
  const [aCompleter] = useState(() => new Set([...initial.manquants, ...initial.facultatifs].map((m) => m.champ)));
  const facultatifs = new Set(CHAMPS_DE_L_ECRAN.filter((c) => c.cle === 'dmoins_m' || c.cle === 'renfo').map((c) => c.champ));
  const connus = CHAMPS_DE_L_ECRAN.filter((c) => !aCompleter.has(c.champ));
  const manquants = CHAMPS_DE_L_ECRAN.filter((c) => aCompleter.has(c.champ));
  const minimale = f.sl_minimale ? f.sl_minimale.minutes : null;
  const valeur = (c: ChampDeLEcran) => (saisie as Record<string, unknown>)[c.cle] ?? valeurDuQuestionnaire(f.questionnaire, c.champ);
  const saisi = (c: ChampDeLEcran) => { const v = (saisie as Record<string, unknown>)[c.cle]; return !(v === null || v === undefined || v === '' || (Array.isArray(v) && !v.length)); };

  // Les refus, chacun à son champ ; ceux qui n'en ont pas se disent près du bouton.
  function ranger(refus: { champ: string; message: string }[] | undefined, secours: string): boolean {
    const parChamp: Record<string, string> = {};
    const autres: string[] = [];
    for (const r of refus ?? []) {
      const cle = champDuRefus(r.champ);
      if (cle) parChamp[cle] = parChamp[cle] ? `${parChamp[cle]} ${r.message}` : r.message; else autres.push(r.message);
    }
    setErreurs(parChamp);
    setMessage(autres.length ? autres.join(' ') : Object.keys(parChamp).length ? 'Corrige les points signalés plus haut, puis relance.' : secours || null);
    const inconnus = Object.keys(parChamp).filter((cle) => CHAMPS_DE_L_ECRAN.some((c) => c.cle === cle && !aCompleter.has(c.champ)));
    if (inconnus.length) setOuverts((o) => [...new Set([...o, ...inconnus])]);
    return Boolean(refus?.length);
  }

  // Le formulaire revenu du serveur : ce qui manque encore, la SL minimale (la SL saisie ne descend jamais dessous), ce que le moteur refuse déjà.
  function recevoir(r: Formulaire) {
    setF(r);
    const m = r.sl_minimale ? r.sl_minimale.minutes : null;
    setSaisie((s) => {
      const avant = nombre(s.sl_actuelle_min);
      const apres = slProposee(avant, m);
      setRemontee(avant !== null && apres !== null && apres > avant);
      return apres === avant ? s : { ...s, sl_actuelle_min: apres };
    });
    if (r.refus.length) ranger(r.refus, ''); else { setErreurs({}); setMessage(null); }
  }

  function relire(s: Saisie) {
    if (minuterie.current) clearTimeout(minuterie.current);
    minuterie.current = setTimeout(async () => {
      const n = ++tour.current;
      setCalcul(true);
      const r = await preparerLePlan(planId, s);
      if (n !== tour.current) return;
      setCalcul(false);
      if (r.ok) recevoir(r); else setMessage(r.message);
    }, 700);
  }

  function changer(cle: string, v: unknown) {
    const s = { ...saisie, [cle]: v } as Saisie;
    setSaisie(s);
    setErreurs((e) => Object.fromEntries(Object.entries(e).filter(([k]) => k !== cle)));
    if (cle === 'sl_actuelle_min') setRemontee(false); else relire(s);
  }

  async function generer() {
    const refusSl = minimale !== null || nombre(saisie.sl_actuelle_min) !== null ? refusDeLaSl(nombre(saisie.sl_actuelle_min), minimale) : null;
    if (refusSl) { setErreurs((e) => ({ ...e, sl_actuelle_min: refusSl })); setMessage('Corrige les points signalés plus haut, puis relance.'); return; }
    if (minuterie.current) clearTimeout(minuterie.current);
    tour.current += 1;
    setCalcul(false);
    setEnCours('generer');
    setMessage(null);
    const r = await genererLePlan(planId, saisie);
    setEnCours(null);
    if (!r.ok) { ranger(r.refus, r.message); return; }
    setErreurs({});
    setEnvoi(null);
    setEtat({ etat: 'brouillon', genere_le: aujourdhui, date_debut: r.date_debut, sl_actuelle_min: r.sl_actuelle_min, saisie, version: r.version, semaines: r.semaines });
    setReglages(false);
    haut.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // Le clic « Envoyer » (après la confirmation) et « Reprendre » : le même geste, qui ne pose que ce qui manque.
  async function envoyer() {
    setAConfirmer(false);
    setEnCours('envoyer');
    const r = await envoyerLePlan(planId);
    setEnvoi(r);
    if (r.fini) { setEtat({ etat: 'envoye', envoi: 'fait' }); setEnvoyeCeJour(true); }
    else if (r.aReprendre || r.poses > 0) { setEtat({ etat: 'envoye', envoi: 'en_cours' }); setEnvoyeCeJour(true); }
    else if (!demonstration) {
      // Rien de sûr : l'état se relit sur le serveur (un envoi déjà en cours ailleurs, par exemple).
      const p = await preparerLePlan(planId, saisie);
      if (p.ok) setEtat(p.etat);
    }
    setEnCours(null);
  }

  const ligne = (c: ChampDeLEcran) => {
    const v = valeur(c);
    const dit = dire(c, v);
    const ouvert = ouverts.includes(c.cle);
    return (
      <li key={c.cle} className="py-3 border-t first:border-t-0 border-indigo/[0.07]">
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
          <div className="min-w-0 flex-[1_1_180px]">
            <p className="text-t-detail font-bold text-indigo">{c.titre}</p>
            <p className="text-t-note text-gris">{SOURCE_DITE[saisi(c) ? 'coach' : c.source]}{c.genre === 'lecture' ? ' · se change dans l’objectif' : ''}</p>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-sm font-semibold text-indigo">{dit ?? '—'}</span>
            {c.genre !== 'lecture' && (
              <button type="button" aria-expanded={ouvert} onClick={() => setOuverts((o) => (ouvert ? o.filter((x) => x !== c.cle) : [...o, c.cle]))}
                className="inline-flex items-center min-h-11 text-t-note font-bold text-vert underline underline-offset-2">{ouvert ? 'Fermer' : 'Modifier'}</button>
            )}
          </div>
        </div>
        {ouvert && <div className="mt-2"><Saisir c={c} valeur={v} changer={(x) => changer(c.cle, x)} /></div>}
        <Refus texte={erreurs[c.cle]} />
      </li>
    );
  };

  const aRemplir = (c: ChampDeLEcran) => (
    <li key={c.cle} className="py-3 border-t first:border-t-0 border-indigo/[0.07] space-y-2">
      <p className="text-t-detail font-bold text-indigo">{c.titre}{facultatifs.has(c.champ) && <span className="font-normal text-gris"> · facultatif</span>}</p>
      {c.aide && <p className="text-t-note text-gris">{c.aide}</p>}
      <Saisir c={c} valeur={valeur(c)} changer={(x) => changer(c.cle, x)} />
      <Refus texte={erreurs[c.cle]} />
    </li>
  );

  const sl = nombre(saisie.sl_actuelle_min);
  const brouillon = etat.etat === 'brouillon' ? etat : null;
  const relireHref = `/app/coach/plan/${planId}/generer/relire${demonstration ? `?etat=${etat.etat === 'envoye' ? 'envoye' : 'brouillon'}` : ''}`;

  const etapes = (
    <>
      <Carte className="!p-5 space-y-1">
        <Surtitre>Étape 1 · Ce que je sais déjà</Surtitre>
        <p className="pt-1 text-t-detail leading-relaxed text-gris">Repris de son profil et de l’objectif. Chaque ligne se modifie pour ce plan.</p>
        <ul className="pt-1">{connus.filter((c) => c.groupe !== 'curseurs').map(ligne)}</ul>
        {connus.some((c) => c.groupe === 'curseurs') && (
          <>
            <p className="pt-3 text-t-note leading-relaxed text-gris">{TEXTES_PLAN.curseurs}</p>
            <ul>{connus.filter((c) => c.groupe === 'curseurs').map(ligne)}</ul>
          </>
        )}
        {manquants.length > 0 && (
          <div className="mt-3 rounded-champ bg-creme p-4">
            <h3 className="text-sm font-extrabold text-indigo">À compléter</h3>
            <ul className="mt-1">{manquants.filter((c) => c.groupe !== 'curseurs').map(aRemplir)}</ul>
            {manquants.some((c) => c.groupe === 'curseurs') && (
              <>
                {!connus.some((c) => c.groupe === 'curseurs') && <p className="pt-2 text-t-note leading-relaxed text-gris">{TEXTES_PLAN.curseurs}</p>}
                <ul className="border-t border-indigo/[0.07]">{manquants.filter((c) => c.groupe === 'curseurs').map(aRemplir)}</ul>
              </>
            )}
          </div>
        )}
      </Carte>

      <Carte className="!p-5 space-y-4">
        <Surtitre>Étape 2 · Départ et sortie longue</Surtitre>
        <div>
          <label htmlFor="plan-date-debut" className="block text-t-detail font-bold text-indigo">Jour de départ</label>
          <p className="text-t-note text-gris">N’importe quel jour, d’aujourd’hui à la course.</p>
          <input id="plan-date-debut" type="date" min={aujourdhui} max={f.course.date || undefined} value={String(saisie.date_debut ?? '')}
            onChange={(e) => changer('date_debut', e.target.value)} className={clsx(CHAMP, 'mt-1.5 max-w-[220px]')} />
          <Refus texte={erreurs.date_debut} />
        </div>
        <div>
          <label htmlFor="plan-sl" className="block text-t-detail font-bold text-indigo">Sa sortie longue d’aujourd’hui</label>
          <p className="text-t-note text-gris" aria-live="polite">
            {calcul ? 'Calcul de la minimale…' : f.sl_minimale ? (minimale === null ? TEXTES_PLAN.slAffutage : TEXTES_PLAN.slAide(minimale)) : TEXTES_PLAN.slAttente}
          </p>
          <span className="mt-1.5 flex flex-wrap items-center gap-2">
            <input id="plan-sl" type="number" inputMode="numeric" min={minimale ?? SL_BORNES.min} max={SL_BORNES.max} step={5} value={sl ?? ''}
              onChange={(e) => changer('sl_actuelle_min', e.target.value === '' ? null : Number(e.target.value))}
              onBlur={() => { if (sl !== null && minimale !== null && sl < minimale) { setSaisie((s) => ({ ...s, sl_actuelle_min: minimale })); setRemontee(true); } }}
              className={clsx(CHAMP, 'max-w-[120px]')} />
            <span className="text-t-detail text-gris">min{sl !== null && sl >= 60 ? ` · soit ${dureeDite(sl)}` : ''}</span>
          </span>
          {remontee && minimale !== null && <p className="mt-1.5 text-t-note text-gris">Remontée à la minimale : elle ne descend pas dessous.</p>}
          <Refus texte={erreurs.sl_actuelle_min} />
        </div>
      </Carte>

      <Carte className="!p-5 space-y-3">
        <Surtitre>Étape 3 · Générer</Surtitre>
        <p className="text-t-detail leading-relaxed text-gris">
          {brouillon ? `${TEXTES_PLAN.remplace} ` : 'Le moteur écrit le plan entier, que tu relis ensuite. '}{TEXTES_PLAN.rienNePart}
        </p>
        <button type="button" onClick={generer} disabled={enCours !== null} className={clsx(brouillon ? BOUTON_SECONDAIRE : BOUTON, 'w-full sm:w-auto')}>
          {enCours === 'generer' ? 'Écriture du plan…' : brouillon ? TEXTES_PLAN.regenererLong : TEXTES_PLAN.genererCourt}
        </button>
        {message && <p role="alert" className="text-t-detail font-semibold text-indigo">{message}</p>}
      </Carte>
    </>
  );

  return (
    <div ref={haut} className="flex flex-col gap-5 scroll-mt-6">
      {brouillon && (
        <Carte className="!p-5 space-y-3">
          <Surtitre>Brouillon</Surtitre>
          <p className="text-sm font-semibold text-indigo">{TEXTES_PLAN.brouillon}</p>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-t-detail">
            {brouillon.semaines !== null && <><dt className="text-gris">Semaines</dt><dd className="font-semibold text-indigo">{brouillon.semaines}</dd></>}
            {brouillon.date_debut && <><dt className="text-gris">Départ</dt><dd className="font-semibold text-indigo">{capitale(jourDit(brouillon.date_debut))}</dd></>}
            {brouillon.sl_actuelle_min !== null && <><dt className="text-gris">Sortie longue de départ</dt><dd className="font-semibold text-indigo">{dureeDite(brouillon.sl_actuelle_min)}</dd></>}
            {brouillon.version && <><dt className="text-gris">Moteur</dt><dd className="font-semibold text-indigo">{brouillon.version}</dd></>}
            {brouillon.genere_le && <><dt className="text-gris">Généré le</dt><dd className="font-semibold text-indigo">{jourDit(brouillon.genere_le)}</dd></>}
          </dl>
          <div className="flex flex-wrap gap-2 pt-1">
            <Link href={relireHref} className={BOUTON_SECONDAIRE}>{TEXTES_PLAN.relire} ›</Link>
            <button type="button" onClick={() => setReglages((r) => !r)} aria-expanded={reglages} className={BOUTON_SECONDAIRE}>{TEXTES_PLAN.regenerer}</button>
            {/* Un seul bouton vert à l'écran : pendant la confirmation, c'est « Oui, envoyer ». */}
            {!aConfirmer && (
              <button type="button" onClick={() => setAConfirmer(true)} disabled={enCours !== null} className={BOUTON}>
                {enCours === 'envoyer' ? 'Envoi dans Nolio…' : TEXTES_PLAN.envoyer(prenom)}
              </button>
            )}
          </div>
          {aConfirmer && (
            <div role="alertdialog" aria-label="Confirmer l’envoi" className="rounded-champ bg-sauge p-4 space-y-3">
              <p className="text-sm leading-relaxed text-vert-fonce">{TEXTES_PLAN.confirmation(prenom, brouillon.date_debut)}</p>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={envoyer} className={BOUTON}>{TEXTES_PLAN.confirmer}</button>
                <button type="button" onClick={() => setAConfirmer(false)} className={BOUTON_SECONDAIRE}>{TEXTES_PLAN.annuler}</button>
              </div>
            </div>
          )}
          {envoi && <p role="status" className="text-t-detail font-semibold text-indigo">{envoi.message}</p>}
        </Carte>
      )}

      {etat.etat === 'envoye' && (
        <Carte className="!p-5 space-y-3">
          <Surtitre>{etat.envoi === 'fait' ? 'Envoyé' : 'Envoi à finir'}</Surtitre>
          <p className="text-sm font-semibold text-indigo">
            {etat.envoi === 'fait' ? `Envoyé${envoyeCeJour ? ' aujourd’hui' : envoyeLe ? ` le ${jourDit(envoyeLe)}` : ''} dans le Nolio ${deQui(prenom)}.`
              : `L’envoi a commencé${envoyeCeJour ? ' aujourd’hui' : envoyeLe ? ` le ${jourDit(envoyeLe)}` : ''}.`}
          </p>
          {envoi && <p role="status" className="text-t-detail text-indigo">{envoi.message}{envoi.poses > 0 ? ` ${envoi.poses} élément${envoi.poses > 1 ? 's' : ''} posé${envoi.poses > 1 ? 's' : ''}.` : ''}</p>}
          {etat.envoi === 'fait'
            ? <p className="rounded-champ bg-sauge p-3.5 text-t-detail leading-relaxed text-vert-fonce">{TEXTES_PLAN.apresEnvoi}</p>
            : (
              <>
                <p className="text-t-detail leading-relaxed text-gris">{TEXTES_PLAN.envoiEnCours}</p>
                <button type="button" onClick={envoyer} disabled={enCours !== null} className={BOUTON}>{enCours === 'envoyer' ? 'Envoi dans Nolio…' : TEXTES_PLAN.reprendre}</button>
              </>
            )}
          <p><Link href={relireHref} className={LIEN}>{TEXTES_PLAN.relire} ›</Link></p>
        </Carte>
      )}

      {etat.etat === 'aucun' && etapes}
      {brouillon && reglages && etapes}
    </div>
  );
}
