'use client';

/**
 * LE QUESTIONNAIRE D'ACHAT, NEUF ÉCRANS (maquette validée le 13/12, 522 à 527 ; renfo 631 ; refus 690), puis le
 * récapitulatif, la page « Ton plan » et le départ du paiement. Les textes et les contrôles sont dans
 * lib/questionnairePlan.ts ; l'habillage est celui de la trame (docs/TRAME_VISUELLE.md). La santé reste sur l'appareil.
 */
import { useEffect, useRef, useState } from 'react';
import clsx from 'clsx';
import ApercuTonPlan from './ApercuTonPlan';
import ResumeReponses from './ResumeReponses';
import { Bandeau, Corps, Page, Titre } from '@/components/app/habillage/Bandeau';
import { BlocSauge, Bouton, Carte, Champ } from '@/components/app/habillage/Briques';
import habillage from '@/components/app/habillage/habillage.module.css';
import { useRouter } from 'next/navigation';
import { jourParis, PHRASE_AUTRE_JOUR } from '@/lib/apercu';
import { positionsAVerifier, validerReponses } from '@/lib/app/actionsVerification';
import { coteEnClair } from '@/lib/cote';
import { compterEtape } from '@/lib/mesure';
import { API_URL, type ConfigPlan } from '@/lib/plan';
import type { PositionSL, RefusPlan, ResultatPositions, ResultatResume } from '@/lib/planVendu';
import type { VueTonPlan } from '@/lib/tonPlan';
import * as Q from '@/lib/questionnairePlan';

const CLE_BROUILLON = 'cts-plan-brouillon-2';

const chipCls = (actif: boolean) => clsx('min-h-11 min-w-11 px-4 py-2 rounded-bouton border text-t-detail font-semibold transition-colors disabled:opacity-40 disabled:line-through disabled:cursor-not-allowed',
  actif ? 'bg-vert border-vert text-blanc' : 'bg-blanc border-bord-champ text-indigo');
const carteCls = (actif: boolean) => clsx('w-full text-left rounded-bloc border px-4 py-3 text-t-texte text-encre transition-colors disabled:opacity-45 disabled:cursor-not-allowed',
  actif ? 'border-vert bg-sauge-clair ring-1 ring-vert' : 'border-bord-champ bg-blanc');
const aideCls = 'text-t-detail text-gris leading-relaxed';
const labCls = 'text-t-fort font-bold text-indigo leading-snug';
const lienCls = 'font-bold text-vert underline underline-offset-2';

const Question = ({ titre, aide, facultatif = false, children }: { titre?: string; aide?: React.ReactNode; facultatif?: boolean; children?: React.ReactNode }) => (
  <div className="flex flex-col gap-2">
    {titre && <p className={labCls}>{titre}{facultatif && <span className="ml-2 text-t-note font-medium text-gris">facultatif</span>}</p>}
    {children}
    {aide && <p className={aideCls}>{aide}</p>}
  </div>
);

function Puces<T extends string | number>({ nom, options, choisi, onChoisir }: {
  nom: string; options: { valeur: T; libelle: string; grise?: boolean }[]; choisi: T | null; onChoisir: (v: T) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={nom}>
      {options.map((o) => (
        <button key={o.valeur} type="button" role="radio" aria-checked={choisi === o.valeur} disabled={o.grise}
          className={chipCls(choisi === o.valeur)} onClick={() => onChoisir(o.valeur)}>{o.libelle}</button>
      ))}
    </div>
  );
}

// Le curseur à crans : des boutons radio sur une piste, sans position tant que rien n'est choisi.
function Curseur({ nom, crans, choisi, onChoisir }: { nom: string; crans: { libelle: string; grise?: boolean }[]; choisi: number | null; onChoisir: (i: number) => void }) {
  const marge = `${50 / crans.length}%`;
  return (
    <div className="relative" role="radiogroup" aria-label={nom}>
      <div className="absolute top-[13px] h-1 rounded bg-bord overflow-hidden" style={{ left: marge, right: marge }} aria-hidden="true">
        {choisi !== null && crans.length > 1 && <div className="h-full bg-vert transition-[width]" style={{ width: `${(choisi / (crans.length - 1)) * 100}%` }} />}
      </div>
      <div className="relative grid" style={{ gridTemplateColumns: `repeat(${crans.length}, minmax(0, 1fr))` }}>
        {crans.map((c, i) => (
          <button key={c.libelle + i} type="button" role="radio" aria-checked={choisi === i} disabled={c.grise} onClick={() => onChoisir(i)}
            className={clsx('flex flex-col items-center gap-1.5 px-0.5 pb-1 text-t-detail leading-tight text-center disabled:opacity-35 disabled:cursor-not-allowed', choisi === i ? 'font-bold text-indigo' : 'text-gris')}>
            <span className="h-[30px] flex items-center">
              <span className={clsx('rounded-full border-2', choisi === i ? 'w-[26px] h-[26px] bg-vert border-vert ring-4 ring-sauge' : 'w-[18px] h-[18px] bg-blanc border-bord-survol')} />
            </span>
            {c.libelle}
          </button>
        ))}
      </div>
    </div>
  );
}

// Une aide repliée, jamais obligatoire : le titre s'ouvre au clic, à Entrée ou à Espace.
const Repli = ({ titre, children }: { titre: string; children: React.ReactNode }) => (
  <details className="group rounded-bloc border border-bord-champ bg-blanc">
    <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-bloc px-4 py-2 text-t-detail font-semibold text-indigo [&::-webkit-details-marker]:hidden">
      {titre}
      <svg aria-hidden="true" viewBox="0 0 12 12" className="h-3 w-3 shrink-0 text-gris transition-transform group-open:rotate-180"><path d="M2 4.5 6 8.5l4-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
    </summary>
    <div className="flex flex-col gap-3 border-t border-bord px-4 py-3">{children}</div>
  </details>
);

const Refus = ({ children }: { children: React.ReactNode }) => (
  <div role="alert" className="rounded-bloc border border-ambre-bord bg-ambre-fond px-4 py-3 text-t-detail text-ambre-texte leading-relaxed space-y-2">{children}</div>
);

const Coche = ({ coche, onChange, children }: { coche: boolean; onChange: (v: boolean) => void; children: React.ReactNode }) => (
  <label className="flex gap-3 items-start cursor-pointer text-t-texte text-indigo leading-relaxed">
    <input type="checkbox" checked={coche} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 w-5 h-5 shrink-0 accent-teal" />
    <span>{children}</span>
  </label>
);

export default function QuestionnairePlan({ lienCoaching, simulation = false, verification = null, depuisApp = false }: {
  lienCoaching: string;
  // Le coach connecté : il peut simuler l'achat, sans paiement (/plan/simuler).
  simulation?: boolean;
  // Ses réponses modifiées après l'achat (444) : pré-remplies, les écrans 5 à 8 seuls, puis la validation.
  verification?: { planId: string; reponses: Record<string, unknown>; ecrireLe: string } | null;
  // Arrivé depuis l’app : « Retour à l’app » et le logo y ramènent, jamais au site.
  depuisApp?: boolean;
}) {
  const router = useRouter();
  const [e, setE] = useState<Q.Etat>(() => (verification ? Q.etatDesReponses(verification.reponses) : Q.ETAT_VIDE));
  const [repris, setRepris] = useState(false);
  const [etape, setEtape] = useState(0);
  const [message, setMessage] = useState('');
  const [config, setConfig] = useState<ConfigPlan | null>(null);
  const [dmoinsOuvert, setDmoinsOuvert] = useState(false);
  const [avisTrace, setAvisTrace] = useState('');
  const traceDemandee = useRef(0);
  const [positions, setPositions] = useState<Record<string, ResultatPositions>>({});
  const demandees = useRef(new Set<string>());
  const [apercu, setApercu] = useState<{ plan: VueTonPlan; calculeLe: string } | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const [avis, setAvis] = useState('');
  const [avertissementLu, setAvertissementLu] = useState(false);
  const [debutImmediat, setDebutImmediat] = useState(false);
  const [enRouteLu, setEnRouteLu] = useState(false);
  const aujourdhui = jourParis();
  const coaching = <a href={lienCoaching} className={lienCls}>Le coaching CTS</a>;

  const chargerConfig = () => {
    fetch(`${API_URL}/v1/config`).then((r) => (r.ok ? r.json() : Promise.reject())).then(setConfig).catch(() => {});
  };
  useEffect(() => {
    if (verification) return;
    chargerConfig();
    try {
      const brut = localStorage.getItem(CLE_BROUILLON);
      if (brut) setE(Q.etatDuBrouillon(JSON.parse(brut)));
    } catch { /* brouillon illisible : on repart de zéro */ }
    setRepris(true);
  }, []);
  useEffect(() => {
    if (!repris || verification) return;
    try { localStorage.setItem(CLE_BROUILLON, JSON.stringify(Q.brouillonDe(e))); } catch { /* sans conséquence */ }
  }, [e, repris]);


  function maj(patch: Partial<Q.Etat>) {
    if (!verification) compterEtape('questionnaire');
    setMessage('');
    setE((p) => {
      const n = { ...p, ...patch };
      // Une réponse que l'écran ne propose plus se vide : rien n'est choisi à sa place.
      const t = Q.dureeH(n.heures, n.minutes);
      if (n.mois && t && (!Q.formulesDe(t).includes(n.mois) || Q.formuleFermee(n.date, n.mois, aujourdhui, Q.formulesDe(t)))) n.mois = null;
      if (n.sl !== null && n.slCle !== Q.cleDesPositions(n)) n.sl = null;
      const min = Q.formatDe(n.km)?.min ?? 3;
      if (n.seances !== null && (n.seances > n.jours.length || n.seances < min)) n.seances = null;
      if (n.jourSl && !n.jours.includes(n.jourSl)) n.jourSl = '';
      return n;
    });
  }

  const aller = (n: number, texte = '') => {
    setEtape(n);
    setMessage(texte);
    setAvis('');
    window.scrollTo({ top: 0 });
  };
  const continuer = () => {
    const b = Q.blocage(etape, e, aujourdhui);
    if (b) return setMessage(b);
    if (verification && etape === Q.ECRANS_REVUS[Q.ECRANS_REVUS.length - 1]) return aller(Q.ETAPE_RECAP);
    aller(etape + 1);
    if (etape + 1 === Q.ETAPE_RECAP) compterEtape('recap');
  };
  const reculer = () => aller(!verification ? etape - 1 : etape === Q.ETAPE_RECAP ? Q.ECRANS_REVUS[Q.ECRANS_REVUS.length - 1]
    : etape === Q.ECRANS_REVUS[0] ? 0 : etape - 1);

  // `changees` faux : « rien n'a changé ».
  async function valider(changees: boolean) {
    if (!verification) return;
    const bloque = changees ? Q.ECRANS_REVUS.find((n) => Q.blocage(n, e, jourParis())) : undefined;
    if (bloque) return aller(bloque, Q.blocage(bloque, e, jourParis()) ?? '');
    setEnvoi(true);
    setMessage('');
    const r = await validerReponses(verification.planId, changees ? Q.questionnaireDuMoteur(e) : null)
      .catch(() => ({ ok: false as const, message: Q.MOTEUR_MUET }));
    if (r.ok) return router.replace('/app/plan');
    setEnvoi(false);
    setMessage(r.message);
  }
  // Un refus du moteur (422) : son message, à la question en cause.
  const ramener = (refus: RefusPlan[]) => {
    setApercu(null);
    aller(Q.ecranDuChamp(refus[0].champ), refus[0].message);
  };

  // Les positions de la sortie longue : celles de sa formule, et celles de la plus longue formule encore ouverte (la phrase
  // « Pas encore couru… ? »).
  const duree = Q.dureeH(e.heures, e.minutes);
  const cle = Q.cleDesPositions(e);
  const plusLongues = e.mois && duree ? Q.formulesDe(duree).filter((m) => m > e.mois!) : [];
  const ouvertes = plusLongues.filter((m) => Q.debutFormule(e.date, m, aujourdhui)?.entamee === false);
  const moisPlusLong = !verification && ouvertes.length ? Math.max(...ouvertes) : null;
  const clePlusLong = moisPlusLong ? Q.cleDesPositions(e, moisPlusLong) : null;

  function chargerPositions(k: string, mois: number) {
    if (demandees.current.has(k)) return;
    demandees.current.add(k);
    (verification ? positionsAVerifier(verification.planId)
      : fetch('/plan/positions', { method: 'POST', body: JSON.stringify({ questionnaire: Q.questionnaireDesPositions(e, mois) }) }).then((r) => r.json()))
      .catch(() => ({ type: 'indisponible' }))
      .then((r: ResultatPositions) => {
        const lu: ResultatPositions = r?.type === 'ok' || r?.type === 'refus' ? r : { type: 'indisponible' };
        // Une panne se redemande au prochain passage.
        if (lu.type === 'indisponible') demandees.current.delete(k);
        setPositions((p) => ({ ...p, [k]: lu }));
      });
  }
  useEffect(() => {
    if (etape !== 6 || !e.mois) return;
    if (cle) chargerPositions(cle, e.mois);
    if (clePlusLong) chargerPositions(clePlusLong, moisPlusLong!);
  }, [etape, cle, clePlusLong]);

  function choisirTrace(fichier: File | null) {
    const numero = ++traceDemandee.current;
    setAvisTrace('');
    maj({ gpx: null, gpxNom: '' });
    if (!fichier) return;
    const donnees = new FormData();
    donnees.append('gpx', fichier);
    fetch(`${API_URL}/v1/trace`, { method: 'POST', body: donnees })
      .then((r) => r.json())
      .then((c) => {
        if (numero !== traceDemandee.current) return;
        setAvisTrace(c?.message || '');
        if (c?.gpx) maj({ gpx: c.gpx, gpxNom: fichier.name });
      })
      .catch(() => {});
  }

  // La page « Ton plan » avant l'achat : on ne vend jamais à l'aveugle (379).
  async function voirLePlan(autreJour = false) {
    // Sans la configuration, pas de prix à montrer : on la redemande.
    if (!config) {
      chargerConfig();
      return setMessage(Q.MOTEUR_MUET);
    }
    const bloque = Q.premierEcranBloque(e, jourParis());
    if (bloque) return aller(bloque, Q.blocage(bloque, e, jourParis()) ?? '');
    setEnvoi(true);
    setMessage('');
    let r: ResultatResume;
    try {
      r = await (await fetch('/plan/resume', { method: 'POST', body: JSON.stringify({ questionnaire: Q.questionnaireDuMoteur(e) }) })).json();
    } catch {
      r = { type: 'indisponible' };
    }
    setEnvoi(false);
    if (r?.type === 'refus') return ramener(r.refus);
    if (r?.type !== 'ok') {
      setApercu(null);
      return setMessage(Q.MOTEUR_MUET);
    }
    setApercu({ plan: r.plan, calculeLe: jourParis() });
    setAvis(autreJour ? PHRASE_AUTRE_JOUR : '');
    window.scrollTo({ top: 0 });
  }

  async function payer(simuler = false) {
    if (!apercu) return;
    if (apercu.calculeLe !== jourParis()) return voirLePlan(true);
    setEnvoi(true);
    setMessage('');
    if (!simuler) compterEtape('paiement');
    const donnees = new FormData();
    donnees.append('questionnaire', JSON.stringify(Q.questionnaireDuMoteur(e)));
    donnees.append('nom', e.prenom.trim());
    donnees.append('email', e.email.trim());
    donnees.append('execution_immediate', '1');
    donnees.append('cgv_acceptees', '1');
    const nolio = e.nolioEmail?.trim();
    if (nolio && nolio.toLowerCase() !== e.email.trim().toLowerCase()) donnees.append('nolio_email', nolio);
    try {
      const r = await fetch(simuler ? '/plan/simuler' : `${API_URL}/v1/checkout`, { method: 'POST', body: donnees });
      const corps = await r.json().catch(() => null);
      if (r.ok && (corps?.checkout_url || corps?.page)) {
        window.location.href = corps.checkout_url ?? corps.page;
        return;
      }
      setEnvoi(false);
      if (r.status === 422 && corps?.refus?.length) return ramener(corps.refus);
      // Sans liste de refus : le prénom ou l'e-mail.
      if (r.status === 422 && corps?.message) {
        setApercu(null);
        return aller(1, corps.message);
      }
      setMessage(corps?.message || Q.MOTEUR_MUET);
    } catch {
      setEnvoi(false);
      setMessage(Q.MOTEUR_MUET);
    }
  }

  const prix = e.mois ? config?.prix_eur_par_mois[String(e.mois)] : undefined;
  const debut = e.mois ? Q.debutFormule(e.date, e.mois, aujourdhui) : null;
  // Plan pris en cours de route (800) : la sortie longue qu'il doit pouvoir courir aujourd'hui.
  const luChoisi = cle ? positions[cle] : undefined;
  const slChoisie = luChoisi?.type === 'ok' && e.sl !== null ? luChoisi.positions[e.sl] : null;
  const slEntree = debut?.entamee ? slChoisie?.entree ?? slChoisie?.depart ?? null : null;

  if (apercu && prix !== undefined) {
    const accords = (
      <Carte>
        {config?.avertissement && (
          <div className="space-y-2 text-t-texte text-gris leading-relaxed">
            <span className="text-t-sur font-bold tracking-[0.12em] uppercase text-vert">{config.avertissement.surtitre}</span>
            {config.avertissement.paragraphes.map((p) => <p key={p}>{p}</p>)}
          </div>
        )}
        <Coche coche={avertissementLu} onChange={setAvertissementLu}>
          J’ai lu cet avertissement et les <a href="/cgv" target="_blank" rel="noopener" className="underline underline-offset-2">conditions générales de vente</a>,
          je suis majeur (ou j’ai l’accord de mon représentant légal), et je veux générer mon plan. <b>Obligatoire</b>
        </Coche>
        <Coche coche={debutImmediat} onChange={setDebutImmediat}>
          <b>Je demande que mon accès commence dès mon paiement{debut ? ` (ta première séance : la semaine du ${Q.dateFr(debut.lundiEntree)})` : ''}.</b> <b>Obligatoire</b>{' '}
          <span className="text-gris">Ton app s’ouvre tout de suite. Tu gardes ton droit de rétractation de 14 jours : si tu l’exerces, tu es remboursé du prix, moins la part des jours de préparation déjà écoulés (aucune retenue avant ta première séance).</span>
        </Coche>
        {debut?.entamee && (
          <Coche coche={enRouteLu} onChange={setEnRouteLu}>
            <b>Ce plan a commencé le lundi {Q.dateFr(debut.debut)} : je le rejoins à la semaine {debut.entree} sur {debut.semaines}{slEntree ? `, et je peux courir aujourd’hui une sortie longue de ${Q.duMin(slEntree)}` : ''}.</b> <b>Obligatoire</b>{' '}
            <span className="text-gris">Les semaines passées ne se rattrapent pas. Les séances sont déjà soutenues, en montée comme en descente : prends ce plan si tu t’entraînes régulièrement en ce moment.</span>
          </Coche>
        )}
        <p className="text-t-detail text-gris leading-relaxed">
          {debut && Q.ecritPlusTard(debut.debut, aujourdhui) && <><b className="text-indigo">Ton plan commence le lundi {Q.dateFr(debut.debut)}.</b> Jusqu’au dimanche {Q.dateFr(debut.debut - 86_400_000)}, tu peux changer tes réponses d’entraînement : ton plan est alors réécrit aussitôt. </>}
          <b className="text-indigo">Ce que tu achètes :</b> une préparation construite sur tes réponses, sans suivi par un coach. Tes séances
          arrivent dans Nolio : il te faut un compte Nolio, gratuit, créé par l’invitation si tu n’en as pas.
        </p>
      </Carte>
    );
    const manque = [!avertissementLu && 'coche l’avertissement et les conditions de vente', !debutImmediat && 'coche le début de ton accès dès ton paiement', debut?.entamee && !enRouteLu && 'coche que tu rejoins le plan en cours de route'].filter(Boolean);
    return (
      <div className="min-h-screen bg-sand">
      <ApercuTonPlan plan={apercu.plan} formule={`Ton plan · ${e.mois} mois`} prixEur={prix} essaiSansPaiement={config?.mode_paiement === 'test'}
        envoi={envoi} avis={avis} accords={accords} bloque={manque.length > 0} onPayer={() => payer()}
        onRetour={() => { setApercu(null); aller(Q.ETAPE_RECAP); }}>
        {manque.length > 0 && <p className={aideCls}>Pour continuer, {manque.join(', puis ')}.</p>}
        {message && <Refus><p>{message}</p></Refus>}
        {simulation && (
          <div className="flex flex-wrap items-center justify-between gap-3 bg-blanc rounded-carte border border-dashed border-bord-survol p-[var(--dans)]">
            <p className="text-t-detail text-gris leading-relaxed flex-[1_1_260px]">
              Coach connecté : tu peux simuler l’achat, sans paiement. Le plan se range comme après un paiement, à 0 €, hors
              des Chiffres.
            </p>
            <button type="button" onClick={() => payer(true)} disabled={manque.length > 0 || envoi}
              className="min-h-11 px-4 rounded-bouton border-[1.5px] border-indigo text-indigo text-t-detail font-bold disabled:opacity-50">
              Simuler l’achat (sans paiement)
            </button>
          </div>
        )}
      </ApercuTonPlan>
      </div>
    );
  }

  const format = Q.formatDe(e.km);
  const ecran = !verification ? Q.ECRANS[etape]
    : etape === 0 ? { titre: 'Vérifie tes réponses', sous: 'Ton plan suit ces réponses. Si rien n’a changé, un clic suffit.' }
    : etape === Q.ETAPE_RECAP ? { titre: 'Tes réponses, à jour', sous: 'Relis, et valide.' } : Q.ECRANS[etape];
  const titre = etape === 2 ? (e.prenom.trim() ? `Alors ${e.prenom.trim()}, ${ecran.titre}` : `Alors, ${ecran.titre}`) : ecran.titre;
  const surtitre = verification ? 'Avant ta première semaine' : etape === 0 ? '' : etape <= Q.NB_ETAPES ? `Étape ${etape} sur ${Q.NB_ETAPES}` : 'Avant de payer';
  const pct = Math.round((Math.min(etape, Q.ETAPE_RECAP) / Q.ETAPE_RECAP) * 100);
  const champ = (libelle: string, cleEtat: 'prenom' | 'email' | 'courseNom' | 'date' | 'km' | 'dplus' | 'dmoins' | 'refKm' | 'refDplus' | 'refHeures' | 'refMinutes' | 'heures' | 'minutes' | 'cote', props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <Champ libelle={libelle}>
      <input {...props} value={e[cleEtat]} onChange={(ev) => maj({ [cleEtat]: ev.target.value })} />
    </Champ>
  );
  const nombreProps = { type: 'text', inputMode: 'decimal' as const };
  const entier = { type: 'text', inputMode: 'numeric' as const };

  const keCourse = Q.kmEffort(e.km, e.dplus);
  const chronos = keCourse ? Q.quatreChronos(keCourse) : null;
  const chronoRef = Q.chronoDepuisReference(e);
  const tempsSaisi = Q.dureeH(e.heures, e.minutes);

  let contenu: React.ReactNode = null;
  if (verification && etape === 0) {
    contenu = (
      <BlocSauge>
        <ResumeReponses e={e} />
        <p className={aideCls}>Ta course, ton chrono visé et ta formule ne changent pas.</p>
      </BlocSauge>
    );
  } else if (etape === 1) {
    contenu = (
      <>
        {champ('Ton prénom ?', 'prenom', { autoComplete: 'given-name' })}
        {champ('Ton e-mail ?', 'email', { type: 'email', autoComplete: 'email' })}
        <p className={aideCls}>Ce que nous gardons : <a href="/confidentialite" target="_blank" rel="noopener" className="underline underline-offset-2">politique de confidentialité</a>.</p>
      </>
    );
  } else if (etape === 2) {
    contenu = (
      <>
        {champ('Elle s’appelle comment ?', 'courseNom', { maxLength: 120 })}
        <Question>{champ('C’est quand ?', 'date', { type: 'date', min: aujourdhui })}</Question>
        <Question titre="Combien de km, et combien de D+ ?">
          <div className="grid grid-cols-2 gap-3">
            {champ('km', 'km', nombreProps)}
            {champ('m D+', 'dplus', entier)}
            {(dmoinsOuvert || e.dmoins) && champ('m D−', 'dmoins', entier)}
          </div>
          {!(dmoinsOuvert || e.dmoins) && (
            <button type="button" onClick={() => setDmoinsOuvert(true)} className="text-left text-t-detail font-semibold text-vert underline underline-offset-2 min-h-11">
              L’arrivée est plus bas que le départ ? Ajoute le D−.
            </button>
          )}
        </Question>
        <Question titre="Tu as la trace GPX ?" facultatif>
          <input type="file" accept=".gpx" aria-label="Trace GPX" className="block w-full text-t-detail text-gris file:mr-3 file:min-h-11 file:px-4 file:rounded-bouton file:border file:border-solid file:border-bord-champ file:bg-blanc file:text-t-detail file:font-semibold file:text-indigo file:cursor-pointer" onChange={(ev) => choisirTrace(ev.target.files?.[0] ?? null)} />
          {e.gpxNom && <p className="text-t-detail text-vert font-semibold">{e.gpxNom}</p>}
          {avisTrace && <p role="status" className={aideCls}>{avisTrace}</p>}
        </Question>
        <Question titre="Tu te vois finir en combien de temps ?">
          <div className="grid grid-cols-2 gap-3">
            {champ('h', 'heures', entier)}
            {champ('min', 'minutes', entier)}
          </div>
          {Q.refusVitesse(e) && message !== Q.refusVitesse(e) && <Refus><p>{Q.refusVitesse(e)}</p></Refus>}
        </Question>
        <div className="flex flex-col gap-2">
          <p className={aideCls}>Tu ne sais pas ? Trois façons de l’estimer.</p>
          <Repli titre="Une course récente proche">
            <p className={aideCls}>Au plus le double de ta course en km-effort (km + D+ / 100).</p>
            <div className="grid grid-cols-2 gap-3">
              {champ('km', 'refKm', nombreProps)}
              {champ('m D+', 'refDplus', entier)}
              {champ('h', 'refHeures', entier)}
              {champ('min', 'refMinutes', entier)}
            </div>
            {chronoRef !== null && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p role="status" className="text-t-texte text-encre">Sur ta course : <b className="text-indigo">{Q.hm(chronoRef)}</b></p>
                <button type="button" className={chipCls(false)} onClick={() => maj(Q.champsDuChrono(chronoRef))}>Reprendre ce temps</button>
              </div>
            )}
          </Repli>
          <Repli titre="Choisir ton allure">
            {chronos ? (
              <div className="flex flex-col gap-2">
                {chronos.map((t, i) => {
                  const c = Q.champsDuChrono(t);
                  const choisi = tempsSaisi !== null && Math.round(tempsSaisi * 60) === Math.round(t * 60);
                  return (
                    <button key={Q.NIVEAUX_CHRONO[i]} type="button" aria-pressed={choisi} className={clsx(carteCls(choisi), 'flex items-center justify-between gap-3 min-h-11')} onClick={() => maj(c)}>
                      <span>{Q.NIVEAUX_CHRONO[i]}</span>
                      <b className="shrink-0 text-indigo">{Q.hm(t)}</b>
                    </button>
                  );
                })}
              </div>
            ) : <p className={aideCls}>Indique d’abord les km et le D+ de ta course.</p>}
          </Repli>
          <Repli titre="Regarder du côté de l’ITRA">
            <p className={aideCls}>
              Compare ta cote ITRA à celles des coureurs des éditions précédentes, et regarde leurs temps.{' '}
              <a href="https://itra.run" target="_blank" rel="noopener" className={lienCls}>itra.run</a>
            </p>
          </Repli>
        </div>
      </>
    );
  } else if (etape === 3) {
    const ouiNon = [{ valeur: 'non' as const, libelle: 'Non' }, { valeur: 'oui' as const, libelle: 'Oui' }];
    contenu = (
      <>
        <Question titre={Q.QUESTION_BLESSURE}>
          <Puces nom="Blessure" options={ouiNon} choisi={e.blessure || null} onChoisir={(v) => maj({ blessure: v })} />
          {e.blessure === 'oui' && <Refus><p>{Q.BLESSURE_REFUS}</p><p>{coaching}</p></Refus>}
        </Question>
        <Question titre={Q.QUESTION_COEUR}>
          <Puces nom="Cœur" options={ouiNon} choisi={e.coeur || null} onChoisir={(v) => maj({ coeur: v, medecin: false })} />
          {e.coeur === 'oui' && (
            <>
              <Refus><p>{Q.COEUR_REFUS}</p>{!e.medecin && <p>{coaching}</p>}</Refus>
              <Coche coche={e.medecin} onChange={(v) => maj({ medecin: v })}>{Q.COEUR_CASE}</Coche>
            </>
          )}
        </Question>
      </>
    );
  } else if (etape === 4) {
    const formules = duree ? Q.formulesDe(duree) : [];
    const toutesPassees = formules.length > 0 && formules.every((m) => Q.formuleFermee(e.date, m, aujourdhui, formules));
    contenu = (
      <Question titre="Ta formule">
        <div className="flex flex-col gap-2" role="radiogroup" aria-label="Ta formule">
          {formules.map((m) => {
            const d = Q.debutFormule(e.date, m, aujourdhui);
            const fermee = Q.formuleFermee(e.date, m, aujourdhui, formules);
            return (
              <button key={m} type="button" role="radio" aria-checked={e.mois === m} disabled={fermee} className={carteCls(e.mois === m)} onClick={() => maj({ mois: m })}>
                <b className="block text-indigo">{m} mois</b>
                {d && (fermee ? `trop tard : elle aurait dû commencer le lundi ${Q.dateFr(d.debut)}`
                  : d.entamee ? `commencée le lundi ${Q.dateFr(d.debut)} : tu la rejoins à la semaine ${d.entree} sur ${d.semaines}` : `commence le lundi ${Q.dateFr(d.debut)}`)}
              </button>
            );
          })}
        </div>
        {toutesPassees && <Refus><p>{Q.PLAN_TROP_PROCHE}</p><p>{coaching}</p></Refus>}
      </Question>
    );
  } else if (etape === 5) {
    const curseur = (nom: string, v: Q.Cran | '', libelles: string[], choisir: (c: Q.Cran) => void) => (
      <Curseur nom={nom} crans={libelles.map((libelle) => ({ libelle }))} choisi={v ? Q.CRANS.indexOf(v) : null} onChoisir={(i) => choisir(Q.CRANS[i])} />
    );
    const dit = (texte: string) => <BlocSauge><p className={aideCls}>{texte}</p></BlocSauge>;
    contenu = (
      <>
        <Question titre="En temps normal, fais-tu du fractionné ou du seuil ?">
          {curseur('Fractionné ou seuil', e.intensite, Q.NOMS_CRANS, (v) => maj({ intensite: v }))}
          {e.intensite && dit(Q.ditCran(e.intensite))}
        </Question>
        <Question titre="En temps normal, fais-tu du dénivelé ?">
          {curseur('Dénivelé à l’entraînement', e.mecanique, Q.NOMS_CRANS, (v) => maj({ mecanique: v }))}
          {e.mecanique && dit(Q.ditCran(e.mecanique))}
        </Question>
        <Question titre="En temps normal, fais-tu du renforcement ?">
          {curseur('Renforcement', e.renfo, Q.NOMS_RENFO, (v) => maj({ renfo: v }))}
          {e.renfo && dit(Q.ditCran(e.renfo))}
        </Question>
      </>
    );
  } else if (etape === 6) {
    const lu = cle ? positions[cle] : undefined;
    const liste: PositionSL[] | null = lu?.type === 'ok' ? lu.positions : null;
    const choisie = liste && e.sl !== null ? liste[e.sl] : null;
    const premiere = liste?.find((p) => p.depart !== null);
    const bas = premiere?.entree ?? premiere?.depart ?? null;
    const dernier = liste ? liste.map((p) => p.depart !== null).lastIndexOf(true) : -1;
    const long = clePlusLong ? positions[clePlusLong] : undefined;
    const basLong = long?.type === 'ok' ? long.positions.find((p) => p.depart !== null)?.depart ?? null : null;
    if (!e.mois) {
      contenu = <Question><p className={aideCls}>Choisis d’abord ta formule, à l’étape 4 : les durées dépendent de ta course et de ta formule.</p></Question>;
    } else if (lu?.type === 'refus') {
      contenu = (
        <Refus>
          {lu.refus.map((r) => <p key={r.code}>{r.message}</p>)}
          {!verification && <p><button type="button" className={lienCls} onClick={() => aller(Q.ecranDuChamp(lu.refus[0].champ), lu.refus[0].message)}>← Modifier mes réponses</button></p>}
          {!verification && <p>{coaching}</p>}
        </Refus>
      );
    } else if (lu?.type === 'indisponible') {
      contenu = (
        <Refus>
          <p>{Q.MOTEUR_MUET}</p>
          <p><button type="button" className={lienCls} onClick={() => cle && chargerPositions(cle, e.mois!)}>Réessayer</button></p>
        </Refus>
      );
    } else if (!liste) {
      contenu = <p className={aideCls} role="status">Vérification…</p>;
    } else {
      contenu = (
        <Question>
          {debut?.entamee && <p className={aideCls}><b className="text-indigo">Ce plan a commencé le lundi {Q.dateFr(debut.debut)} : tu le rejoins à la semaine {debut.entree} sur {debut.semaines}.</b> Les durées sont celles de cette semaine-là.</p>}
          <p className={aideCls}>Choisis une durée que tu peux faire sans problème. Partir plus de 10 % au-dessus de tes sorties longues du dernier mois augmente le risque de blessure.</p>
          <Curseur nom="Ta sortie longue de départ" crans={liste.map((p) => ({ libelle: p.depart === null ? '—' : Q.duMin(p.entree ?? p.depart), grise: p.depart === null }))}
            choisi={e.sl} onChoisir={(i) => maj({ sl: i, slCle: cle! })} />
          <div className="grid grid-cols-2 gap-2">
            {([['Ta 1ʳᵉ sortie longue', choisie?.entree ?? choisie?.depart], ['Ta plus longue avant la course', choisie?.plusLongue]] as const).map(([nom, v]) => (
              <div key={nom} className="flex flex-col justify-between gap-1 rounded-champ border border-bord px-3 py-2 text-t-note text-gris leading-snug">
                {nom}<b className="block text-t-section text-indigo tabular-nums whitespace-nowrap">{v ? Q.duMin(v) : '…'}</b>
              </div>
            ))}
          </div>
          <BlocSauge>
            <p className={aideCls}>
              {choisie?.depart && choisie.plusLongue
                ? `Ton plan démarre avec une sortie longue de ${Q.duMin(choisie.entree ?? choisie.depart)}. Elle s’allonge ensuite, jusqu’à ${Q.duMin(choisie.plusLongue)} pour la plus longue avant ta course.${e.sl === dernier ? ' C’est le départ le plus long pour ta course et ta formule.' : ''}`
                : 'Place le curseur : c’est toi qui choisis, rien n’est pré-rempli.'}
            </p>
          </BlocSauge>
          {!verification && bas !== null && (!moisPlusLong || basLong !== null) && (
            <p className={aideCls}>
              {Q.duMin(bas)}, c’est le minimum {debut?.entamee ? 'pour rejoindre ce plan aujourd’hui' : `pour cette course en ${e.mois} mois`}. Pas encore couru {Q.duMin(bas)} ?{' '}
              {moisPlusLong ? `Prends ${moisPlusLong} mois (${Q.duMin(basLong!)}) ou une course plus courte.` : plusLongues.length ? 'Choisis une course plus courte, ou plus lointaine.' : 'Choisis une course plus courte.'}
            </p>
          )}
        </Question>
      );
    }
  } else if (etape === 7) {
    const nj = e.jours.length;
    const min = format?.min ?? 3;
    const note = !nj ? 'Coche d’abord tes jours : on te montre ensuite combien de séances tu peux prendre.'
      : nj < min ? `Pour un ${format?.nom}, ton plan demande au moins ${min} séances par semaine : coche au moins ${min} jours.`
      : nj < Q.SEANCES_MAX ? `Tu as coché ${nj} jours : ${nj} séances au plus, une par jour.` : null;
    contenu = (
      <>
        <Question titre="Quels jours peux-tu courir ?">
          <div className="flex flex-wrap gap-2">
            {Q.JOURS.map((j, i) => (
              <button key={j} type="button" aria-pressed={e.jours.includes(j)} className={chipCls(e.jours.includes(j))}
                onClick={() => maj({ jours: e.jours.includes(j) ? e.jours.filter((x) => x !== j) : Q.JOURS.filter((x) => x === j || e.jours.includes(x)) })}>{Q.JOURS_COURTS[i]}</button>
            ))}
          </div>
        </Question>
        <Question titre="Combien de séances par semaine ?">
          <Puces nom="Séances par semaine" choisi={e.seances} onChoisir={(v) => maj({ seances: v })}
            options={Array.from({ length: Q.SEANCES_MAX - min + 1 }, (_, i) => ({ valeur: min + i, libelle: String(min + i), grise: min + i > nj }))} />
          {note && <p className="text-t-detail font-bold text-indigo">{note}</p>}
          {min === 4 && <p className={aideCls}>{`Un ${format?.nom} avec 3 séances par semaine ? On aimerait bien aussi. Ici, on démarre à 4 : tes jambes nous remercieront le jour J.`}</p>}
        </Question>
        <Question titre="Ta sortie longue, plutôt quel jour ?">
          <Puces nom="Jour de la sortie longue" choisi={e.jourSl || null} onChoisir={(v) => maj({ jourSl: v })}
            options={e.jours.map((j) => ({ valeur: j, libelle: Q.JOURS_COURTS[(Q.JOURS as readonly string[]).indexOf(j)] }))} />
        </Question>
      </>
    );
  } else if (etape === 8) {
    contenu = (
      <>
        <Question titre="Ton terrain de jeu au quotidien, c’est plutôt :">
          <Puces nom="Terrain de jeu" choisi={e.terrain || null} onChoisir={(v) => maj({ terrain: v })} options={Q.TERRAINS.map((t) => ({ valeur: t.cle as string, libelle: t.libelle }))} />
        </Question>
        <Question aide="En trottinant, de bas en haut, sans t’arrêter.">
          {champ('Ta plus longue côte près de chez toi : tu la montes en combien de minutes ?', 'cote', { inputMode: 'text', placeholder: '6' })}
        </Question>
        <Question titre="Un tapis de course qui monte, tu y as accès ?">
          <Puces nom="Tapis" choisi={e.tapis || null} onChoisir={(v) => maj({ tapis: v })} options={[{ valeur: 'oui' as const, libelle: 'Oui' }, { valeur: 'non' as const, libelle: 'Non' }]} />
        </Question>
      </>
    );
  } else if (etape === 9) {
    contenu = (
      <Question aide="Tes séances y arrivent, et sur ta montre.">
        <Champ libelle="L’adresse de ton compte Nolio ?">
          <input type="email" autoComplete="off" placeholder="ton e-mail Nolio" value={e.nolioEmail ?? e.email} onChange={(ev) => maj({ nolioEmail: ev.target.value })} />
        </Champ>
      </Question>
    );
  } else if (etape === Q.ETAPE_RECAP) {
    const lu = cle ? positions[cle] : undefined;
    const p = lu?.type === 'ok' && e.sl !== null ? lu.positions[e.sl] : null;
    // Chaque réponse sur sa ligne, dans l'ordre des écrans ; une réponse vide ne s'affiche pas, la santé jamais.
    const cran = (v: Q.Cran | '') => (v ? Q.NOMS_CRANS[Q.CRANS.indexOf(v)] : '');
    const court = (j: string) => Q.JOURS_COURTS[(Q.JOURS as readonly string[]).indexOf(j)] ?? '';
    const unite = (v: string, u: string) => (v.trim() ? `${v.trim()} ${u}` : '');
    const date = /^(\d{4})-(\d{2})-(\d{2})$/.exec(e.date);
    const nolio = e.nolioEmail?.trim() ?? '';
    const groupes: [string, [string, string][]][] = [
      ['Ta course', [
        ['Course', e.courseNom.trim()], ['Date', date ? `${date[3]}/${date[2]}/${date[1]}` : ''], ['Distance', unite(e.km, 'km')],
        ['D+', unite(e.dplus, 'm')], ['D−', unite(e.dmoins, 'm')], ['Trace GPX', e.gpxNom], ['Temps visé', tempsSaisi ? Q.hm(tempsSaisi) : ''],
      ]],
      ['Ta formule', [
        ['Formule', e.mois ? `${e.mois} mois` : ''], ['Durée', debut ? `${debut.semaines} semaines` : ''], ['Début', debut ? `lundi ${Q.dateFr(debut.lundiEntree)}${debut.entamee ? ` (semaine ${debut.entree})` : ''}` : ''],
      ]],
      ['Ton profil', [['Fractionné ou seuil', cran(e.intensite)], ['Dénivelé', cran(e.mecanique)], ['Renforcement', cran(e.renfo)]]],
      ['Ta sortie longue', [['La première', p?.depart ? Q.duMin(p.entree ?? p.depart) : ''], ['La plus longue', p?.plusLongue ? Q.duMin(p.plusLongue) : '']]],
      ['Ta semaine', [
        ['Jours possibles', e.jours.map(court).join(', ')], ['Séances par semaine', e.seances ? String(e.seances) : ''], ['Jour de la sortie longue', court(e.jourSl)],
      ]],
      ['Ton terrain', [
        ['Terrain', Q.TERRAINS.find((t) => t.cle === e.terrain)?.libelle ?? ''], ['Plus longue côte', coteEnClair(e.cote) ?? ''],
        ['Tapis qui monte', e.tapis === 'oui' ? 'Oui' : e.tapis === 'non' ? 'Non' : ''],
      ]],
      ['Tes coordonnées', [['Prénom', e.prenom.trim()], ['E-mail', e.email.trim()], ['Compte Nolio', nolio && nolio !== e.email.trim() ? nolio : '']]],
    ];
    contenu = (
      <>
        {groupes.map(([nom, lignes]) => [nom, lignes.filter(([, v]) => v)] as const).filter(([, lignes]) => lignes.length).map(([nom, lignes]) => (
          <BlocSauge key={nom} titre={nom}>
            <dl className="flex flex-col gap-1.5">
              {lignes.map(([libelle, valeur]) => (
                <div key={libelle} className="flex items-baseline justify-between gap-3">
                  <dt className="shrink-0 text-t-detail text-gris">{libelle}</dt>
                  <dd className="min-w-0 text-right text-t-texte font-bold text-indigo tabular-nums break-words">{valeur}</dd>
                </div>
              ))}
            </dl>
          </BlocSauge>
        ))}
      </>
    );
  }

  const principal = verification && etape === 0
    ? <><Bouton onClick={() => valider(false)} disabled={envoi}>{envoi ? 'Vérification…' : 'Rien n’a changé, je valide'}</Bouton>
      <Bouton ton="contour" onClick={() => aller(Q.ECRANS_REVUS[0])}>Modifier mes réponses</Bouton></>
    : verification && etape === Q.ETAPE_RECAP
    ? <Bouton onClick={() => valider(true)} disabled={envoi}>{envoi ? 'Vérification…' : 'Je valide mes réponses'}</Bouton>
    : etape === 0
    ? <Bouton onClick={() => aller(1)}>C’est parti</Bouton>
    : etape === Q.ETAPE_RECAP
      ? <Bouton onClick={() => voirLePlan()} disabled={envoi}>{envoi ? 'Vérification…' : 'Je lance ma prépa'}</Bouton>
      : <Bouton onClick={continuer} disabled={etape === 3 && e.blessure === 'oui'}>Continuer</Bouton>;

  return (
    <div className="min-h-screen bg-sand">
    <Page className={habillage.etroite}>
      <Bandeau accueil={verification || depuisApp ? '/app' : '/'} droite={<a href={verification ? '/app/plan' : depuisApp ? '/app' : '/'} className={habillage.lienClair}>{verification ? 'Ton plan' : depuisApp ? 'Retour à l’app' : 'Retour au site'}</a>}>
        <Titre surtitre={surtitre} titre={titre}>{ecran.sous && <p>{ecran.sous}</p>}</Titre>
        <div className={clsx('mx-5 mt-4 h-[5px] rounded bg-verre-bord', verification && 'hidden')} aria-hidden="true"><div className="h-full rounded bg-menthe" style={{ width: `${pct}%` }} /></div>
      </Bandeau>
      <Corps>
        {contenu && <Carte><div className="flex flex-col gap-6">{contenu}</div></Carte>}
        {message && (
          <Refus>
            <p>{message}</p>
            {/* 690 : un refus du plan donne aussi le lien vers le coaching ; une réponse à corriger, non. */}
            {message === Q.PLAN_TROP_PROCHE || message.includes('Choisis une course plus lointaine') ? <p>{coaching}</p> : null}
          </Refus>
        )}
        {principal}
        {etape > 0 && <Bouton ton="contour" onClick={reculer}>← Retour</Bouton>}
        {/* A-41 : les liens légaux sur le parcours d'achat. */}
        <nav aria-label="Informations légales" className="mt-4 flex flex-wrap justify-center gap-x-5 gap-y-2 text-t-detail text-gris">
          <a href="/mentions-legales" className="underline underline-offset-4">Mentions légales</a>
          <a href="/cgv" className="underline underline-offset-4">Conditions générales de vente</a>
          <a href="/confidentialite" className="underline underline-offset-4">Confidentialité</a>
        </nav>
      </Corps>
    </Page>
    </div>
  );
}
