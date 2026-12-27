'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { compterEtape, porteDuRefus } from '@/lib/mesure';
import clsx from 'clsx';
import ApercuPlan from './ApercuPlan';
import CriteresEntree from './CriteresEntree';
import { coteEnClair, lireCoteSaisie } from '@/lib/cote';
import { CRITERES_BRANCHES, criteresDe, TITRE_SECTION_CRITERES, titreReponse } from '@/lib/criteres';
import { type Apercu, type ApercuGarde, apercuGardeValide, apercuPourCeParcours, CLE_CACHE_APERCU, classerReponse, empreinteApercu, jourParis, MESSAGE_APERCU_INDISPONIBLE, PHRASE_AUTRE_JOUR, type ResultatApercu, retirerIdentite } from '@/lib/apercu';
import { etatDeLaVente, lirePrerequisDeLAchat, messagesDesPrerequis, type PrerequisAchat } from '@/lib/prerequis';
import { estimerChrono } from '@/lib/app/route';
import { attestationDuFormat, phraseCaseNonCochee } from '@/lib/attestation';
import { alerteSortieLongue, API_URL, avertissements, type Champs, champsVides, type ConfigPlan, courseTropProche, debutFormule, dureeCocheeDOffice, dureesProposees, formatDepuisDistance, MESSAGE_COURSE_TROP_PROCHE, messageTempsMinimum, formatOuvert, intakePourApi, noteFormat, PHRASE_TEMPS_DE_TETE, placementReference, referenceExigee, plancherSeances, reperesChrono, FORMATS_ROUTE, tempsDeTete, textes, type CourseReference } from '@/lib/plan';

const NOMS_JOURS: Record<string, string> = {
  lundi: 'Lundi', mardi: 'Mardi', mercredi: 'Mercredi', jeudi: 'Jeudi',
  vendredi: 'Vendredi', samedi: 'Samedi', dimanche: 'Dimanche',
};
const CLE_BROUILLON = 'cts-plan-brouillon';

// Les formes de l'app (décision coach du 20/10/2026 : le questionnaire est la porte d'entrée de l'app, il en prend la
// mise en page) : champs et cartes aux coins arrondis, libellés en surtitre, boutons pleins.
const inputCls =
  'w-full bg-white border border-indigo/15 rounded-xl focus:border-teal focus:ring-2 focus:ring-teal/15 px-4 py-3 text-[0.9375rem] text-indigo outline-none transition-colors';
const labelCls = 'block text-[0.6875rem] font-bold tracking-[0.12em] uppercase text-[#5E5C78] mb-2';
const aideCls = 'text-[0.8125rem] text-[#5E5C78] leading-relaxed mt-2';
const boutonCls = 'inline-flex items-center justify-center min-h-12 px-6 rounded-xl bg-teal text-white text-sm font-bold disabled:opacity-50 disabled:cursor-not-allowed';
const boutonSecondaireCls = 'inline-flex items-center justify-center min-h-11 px-4 rounded-xl border border-indigo/20 text-indigo text-sm font-bold';
// Nombres à la française dans le récapitulatif : « 13,3 km », « 2 706 m », pas la saisie
// brute « 13.3 » (audit du 27/09/2026, K1).
// « lundi 16 novembre » : une date de début, en lettres.
const jourEnLettres = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
const nombreFr = (v: string) => {
  const n = parseFloat(v.replace(',', '.'));
  return Number.isFinite(n) ? n.toLocaleString('fr-FR', { maximumFractionDigits: 1 }) : v;
};

function Section({ numero, titre, children }: { numero: number; titre: string; children: React.ReactNode }) {
  return (
    <section id={`section-${numero}`} className="bg-white rounded-2xl border border-indigo/[0.08] p-5 sm:p-6 scroll-mt-6">
      <div className="flex items-baseline gap-2.5 mb-5">
        {/* Le numéro à la taille du titre (retour du coach du 07/10/2026 : trop petit à côté). */}
        <span className="text-teal font-extrabold text-[1.25rem]">{String(numero).padStart(2, '0')}</span>
        <h2 className="text-[1.25rem] font-extrabold text-indigo tracking-tight">{titre}</h2>
      </div>
      <div className="space-y-5">{children}</div>
    </section>
  );
}

function Choix({
  nom, valeur, courant, onChange, titre, description, detail,
}: {
  nom: string; valeur: string; courant: string; onChange: (v: string) => void;
  titre: string; description?: string; detail?: string;
}) {
  const actif = courant === valeur;
  return (
    <label
      className={clsx(
        'flex gap-4 p-4 rounded-xl border cursor-pointer transition-colors',
        actif ? 'border-teal bg-teal/5' : 'border-indigo/15 hover:border-indigo/40'
      )}
    >
      <input
        type="radio" name={nom} value={valeur} checked={actif} required
        onChange={() => onChange(valeur)} className="mt-1 accent-teal"
      />
      <span>
        <span className="block font-bold text-indigo">{titre}</span>
        {description && <span className="block text-[0.8125rem] text-[#5E5C78] leading-relaxed mt-1">{description}</span>}
        {detail && <span className="block text-xs text-teal font-semibold mt-2">{detail}</span>}
      </span>
    </label>
  );
}

// coach : le questionnaire rempli par le coach pour un athlète coaché (CTS_NOLIO_CADRAGE.md, N1, N2) : sans
// paiement ni brouillon gardé, le plan part dans son espace coach. demande (OM1, 19/10/2026) : le même, rempli par le
// coaché dans l'app, qui part en demande chez son coach ; demandeId : le coach lance l'objectif d'une demande. Sans
// coach, initial préremplit le « Nouvel objectif » d'un acheteur depuis l'app. court (PO1, décision coach du 19/10/2026) :
// un athlète déjà connu, son profil rempli une fois (repris d'initial) ; seules sa charge du moment (PO2, préremplie) et
// la course se demandent.
export default function Questionnaire({
  coach = false, emailCoach = '', athleteId, initial, demande = false, demandeId, court = false, modification, vcMs = null,
  discipline, noteCharge = null, simulation = false,
}: {
  // Le coach connecté sur le questionnaire public : il peut simuler l'achat, sans paiement (décision coach du 24/10/2026).
  simulation?: boolean;
  // Ce que Nolio dit de sa charge du moment : la période, le détail par semaine (décision coach du 23/10/2026).
  noteCharge?: string | null;
  coach?: boolean; emailCoach?: string; athleteId?: string; initial?: Record<string, string | string[]>; demande?: boolean;
  demandeId?: string; court?: boolean;
  // « Modifier l'objectif » (décision coach du 22/10/2026) : l'objectif refait à sa place ; trace : il en a déjà une.
  modification?: { planId: string; trace: boolean };
  // La vitesse critique de l'athlète (m/s, sa fiche) : sur route, sans chrono visé, le chrono s'estime d'après elle.
  vcMs?: number | null;
  // La discipline choisie à l'entrée (décision coach du 23/10/2026, « deux entrées : trail ou route ») : « route »
  // demande 10 km, semi ou marathon ; « trail », le questionnaire du trail ; absente, le choix dans la course (coach).
  discipline?: 'trail' | 'route';
} = {}) {
  const [config, setConfig] = useState<ConfigPlan | null>(null);
  const [erreurConfig, setErreurConfig] = useState('');
  // En mode coach : l'e-mail est celui du coach (rien n'est envoyé à l'athlète, N5) ; un nouvel objectif part des
  // réponses du précédent (N9).
  // Le coaching individualisé n'a pas de durée (QD1, décision coach du 19/10/2026) : « auto », fixée par l'API à la
  // commande, la formule qui couvre le temps jusqu'à la course.
  // L'arrêt récent ne se demande plus (S9 à l'achat le 05/11/2026 ; 1B, décision coach du 05/11/2026 au soir : partout,
  // le coaching compris) : un questionnaire prérempli (un objectif précédent, une demande, la charge lue dans Nolio, un
  // objectif à modifier) ne le reprend pas, et il part vide (le moteur 8.452 le lit alors « non »).
  const [c, setC] = useState<Champs>({
    ...(coach ? { ...champsVides, ...(initial as Partial<Champs>), email: emailCoach, duree_mois: 'auto' }
      : { ...champsVides, ...((initial ?? {}) as Partial<Champs>) }),
    coupure: '',
  });
  const [gpx, setGpx] = useState<File | null>(null);
  // LA ROUTE (moteur 8.349, CTS_ROUTE_CADRAGE.md) : pour le coach seulement, un 10 km, un semi ou un marathon ; ni
  // dénivelé, ni trace, ni terrain ; le chrono visé fixe l'allure des séances spécifiques.
  const formatInitial = FORMATS_ROUTE.some((f) => f.code === initial?.format) ? String(initial?.format) : null;
  const [routeFmt, setRouteFmt] = useState<string | null>(
    discipline === 'route' ? formatInitial ?? 'R10' : discipline === 'trail' ? null : coach && !demande ? formatInitial : null);
  const route = routeFmt !== null;
  const infoRoute = FORMATS_ROUTE.find((f) => f.code === routeFmt) ?? null;
  const chronoEstime = infoRoute ? estimerChrono(infoRoute.code, vcMs) : null;
  // Trace vérifiée dès son choix, sans rien bloquer (audit du 27/09/2026, T3 ; décision coach
  // du 28/09/2026) : l'athlète apprenait après avoir payé qu'elle était illisible.
  const [avisTrace, setAvisTrace] = useState('');
  const traceDemandee = useRef(0);
  // Les prérequis du plan (entrée 234, lib/prerequis.ts) : ce que le moteur v1 dit du plan avec ces réponses, lu après la vérification, pour le dire à l'acheteur dans le récapitulatif ; jamais bloquant.
  const [prerequis, setPrerequis] = useState<PrerequisAchat | null>(null);
  const [prerequisEnCours, setPrerequisEnCours] = useState(false);
  const prerequisDemandes = useRef(0);
  // La vente est fermée quand le moteur dit `vendable: false` (décision 234) : ni aperçu ni paiement, les phrases et « ← Modifier mes réponses ». Tant que le moteur n'a pas répondu (au plus quelques secondes), on
  // n'ouvre pas non plus : sinon un clic rapide passerait avant lui. Rien lu (route absente, délai, forme inattendue) : la vente suit son cours, sans message. Jamais pour le coach ni pour la demande d'un coaché.
  const vente = etatDeLaVente({ achat: !coach && !demande, prerequis, enCours: prerequisEnCours });
  const ferme = vente === 'fermee';
  const enAttenteDesPrerequis = vente === 'en_attente';
  const [etape, setEtape] = useState<'formulaire' | 'recap' | 'apercu'>('formulaire');
  // L'aperçu du plan avant paiement (décision du coach du 16/11/2026) : seulement un achat. sansApercu : le moteur n'en a
  // pas (404) ou n'en rend pas pour l'instant : le parcours reste celui d'avant, le paiement directement.
  const [apercu, setApercu] = useState<Apercu | null>(null);
  const [sansApercu, setSansApercu] = useState(false);
  const [avisApercu, setAvisApercu] = useState('');
  const [confirme, setConfirme] = useState(false);
  // Le début immédiat de la préparation (décision coach du 19/10/2026 : un service qui s'exécute semaine après semaine
  // jusqu'à la course, Code de la consommation, art. L221-25) : il ne commence pendant le délai de rétractation qu'à la
  // demande expresse de l'acheteur, qui garde son droit de rétractation, remboursé au prorata. Pas pour le coach.
  const [debutImmediat, setDebutImmediat] = useState(false);
  // La relance (CTS_LANCEMENT_CADRAGE.md dans le dépôt du moteur, L3) : une seule, le lendemain, seulement si la
  // case est cochée ; l'accord part au serveur avec l'e-mail, rien d'autre (lib/app/relance.ts).
  const [rappel, setRappel] = useState(false);
  const rappelEnregistre = useRef('');
  // NOLIO (CTS_NOLIO_CADRAGE.md dans le dépôt du moteur, P1 et T5 ; décisions coach du 18-19/10/2026) : les séances
  // arrivent dans Nolio ; l'acheteur y est invité avec l'adresse de l'achat, ou celle de son compte Nolio s'il en a un
  // sous une autre adresse ; et, s'il le veut, l'app lit son RPE, son ressenti et son Hooper pour ajuster son plan.
  const [autreNolio, setAutreNolio] = useState(false);
  const [nolioEmail, setNolioEmail] = useState('');
  const [accordLecture, setAccordLecture] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const [refus, setRefus] = useState('');
  // Le D− replié (P6, décision coach du 07/11/2026, « A ») : ouvert au clic, ou d'office quand il a déjà une valeur.
  const [dmoinsOuvert, setDmoinsOuvert] = useState(false);
  // « Vérifier mes réponses » cliqué une fois : ce qui manque à « Ta semaine » se dit dessous (P5).
  const [tente, setTente] = useState(false);
  // La côte écrite qui ne se lit pas : dite sous le champ une fois quitté, ou au clic ; le navigateur n'envoie pas le formulaire.
  const [coteQuittee, setCoteQuittee] = useState(false);
  // L'attestation sur l'honneur du format (doctrine du 19/11/2026) : le format qu'elle couvre. Cochée pour un format, elle ne
  // vaut pas pour un autre (une distance changée la redemande) ; jamais envoyée au moteur, jamais gardée dans le brouillon.
  const [attestePour, setAttestePour] = useState('');

  useEffect(() => {
    fetch(`${API_URL}/v1/config`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(setConfig)
      .catch(() => setErreurConfig('Le service ne répond pas. Réessaie dans quelques minutes.'));
    // Un questionnaire prérempli (« Nouvel objectif » dans l'app) ne reprend pas de brouillon.
    if (coach || initial) return;
    try {
      const brouillon = localStorage.getItem(CLE_BROUILLON);
      // La réponse de santé n'est jamais reprise d'un brouillon, même ancien.
      // Ni l'arrêt récent d'un brouillon d'avant le 05/11/2026 (S9).
      if (brouillon) setC({ ...champsVides, ...JSON.parse(brouillon), blessure: '', coeur: '', coupure: '' });
    } catch {
      /* brouillon illisible : on repart de zéro */
    }
  }, []);

  useEffect(() => {
    if (coach) return;
    try {
      // La réponse de santé reste hors du brouillon (audit du 27/09/2026, T4 ; décision
      // coach du 28/09/2026) : « elle reste sur ta page » devient vrai au pied de la
      // lettre, rien ne la garde sur l'ordinateur d'un athlète qui ne va pas au bout.
      // La charge actuelle y reste (l'arrêt récent ne se demande plus à l'achat, S9).
      localStorage.setItem(CLE_BROUILLON, JSON.stringify({ ...c, blessure: undefined, coeur: undefined }));
    } catch {
      /* stockage indisponible : sans conséquence */
    }
  }, [c]);

  // La case « rappel » : cochée avec une adresse valable, l'accord part (une seconde après la dernière frappe) ;
  // l'adresse corrigée remplace la précédente ; décochée, l'accord est retiré.
  useEffect(() => {
    if (coach) return;
    const email = c.email.trim().toLowerCase();
    const valable = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    const minuteur = setTimeout(() => {
      const precedent = rappelEnregistre.current;
      const envoyer = (corps: object) =>
        fetch('/api/relance', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps) }).catch(() => {});
      if (rappel && valable && email !== precedent) {
        envoyer({ email, accord: true, precedent });
        rappelEnregistre.current = email;
      } else if (!rappel && precedent) {
        envoyer({ email: precedent, accord: false });
        rappelEnregistre.current = '';
      }
    }, 1000);
    return () => clearTimeout(minuteur);
  }, [rappel, c.email, coach]);

  // Le tunnel de vente (L4) : questionnaire commencé à la première réponse, récapitulatif atteint ; pas pour le coach.
  const maj = (champ: keyof Champs) => (v: string) => {
    if (!coach) compterEtape('questionnaire');
    setC((p) => ({ ...p, [champ]: v }));
  };
  useEffect(() => {
    if (!coach && etape === 'recap') compterEtape('recap');
  }, [etape, coach]);

  // Le format se déduit de la distance (F4) : un format que le niveau n'ouvre pas ne propose
  // aucune durée, et la note sous la distance dit pourquoi.
  // Seulement les durées que sa course admet (décision coach du 20/10/2026) ; cochée d'office, la formule complète qui
  // commence dans les 14 jours, sinon celle qui colle à sa date (PL2, décision coach du 04/11/2026).
  // Une course à moins de 4 semaines (PL3, décision coach du 04/11/2026) : plus de formule, la phrase qui oriente.
  const tropProche = !coach && courseTropProche(c);
  const durees = config && !tropProche && formatOuvert(c, config, coach) ? dureesProposees(c, config) : [];
  const conseillee = config ? dureeCocheeDOffice(c, config, durees) : null;
  // Le temps minimum du format (doctrine du 21/11/2026) : la course admet des formules, mais aucune ne tient avant sa date.
  // Pas pour le coach, qui prépare aussi une course plus proche, prise en route.
  const tempsMinimum = config && !coach && !tropProche ? messageTempsMinimum(c, config) : null;
  // L'attestation du format, sous la distance : le Trail Court n'en demande pas, la route n'est que pour le coach.
  const attestation = !coach && !route ? attestationDuFormat(c.format) : null;
  const attestee = attestation !== null && attestePour === c.format;
  // La date de début de la formule choisie (C1) : dite au choix de la durée et au récapitulatif.
  const debutChoisi = config && c.duree_mois ? debutFormule(c, config, Number(c.duree_mois)) : null;
  // Plus de formule rejointe en route (doctrine du 21/11/2026) : seules celles qui tiennent avant la course sont proposées,
  // et chacune démarre à sa date, la course moins sa durée.
  const quandFormule = (mois: number) => {
    const f = config ? debutFormule(c, config, mois) : null;
    return f ? `Commence le ${jourEnLettres(f.premierJour)}, en entier (${f.semaines} semaines).` : null;
  };
  const notePourFormat = config ? noteFormat(c, config, coach) : null;
  const blocDistance = (
    <div>
      <label className={labelCls} htmlFor="distance">Distance de ta course (km)</label>
      <input id="distance" type="number" step="any" min="0.1" inputMode="decimal" className={inputCls} required value={c.distance_km} onChange={(e) => maj('distance_km')(e.target.value)} />
      <p className="text-sm text-teal mt-2 leading-relaxed">{notePourFormat ?? 'Le format de ta course se déduit de sa distance.'}</p>
    </div>
  );
  const joursCoches = (config?.jours ?? []).filter((j) => c.jours_disponibles.includes(j));
  const plancher = config ? plancherSeances(c, config) : null;
  const freqMin = plancher?.min ?? 3;
  const freqMax = plancher?.max ?? 7;
  // Les séances par semaine en boutons (P5, décision coach du 07/11/2026, « A ») : de son minimum au plus petit de 7,
  // des jours cochés et de son plafond.
  const valeursFreq = Array.from({ length: Math.max(0, Math.min(7, joursCoches.length, freqMax) - freqMin + 1) }, (_, i) => String(freqMin + i));
  // Ce qui manque à « Ta semaine » : ses boutons n'ont pas de required natif, « Vérifier mes réponses » le dit, sur le
  // modèle du récapitulatif. Pas dans la version courte, où la section n'est pas posée.
  const manqueSemaine = [
    ...(court ? [] : [
      joursCoches.length < freqMin ? `coche au moins ${freqMin} jours` : null,
      // Les deux suites de « Pour continuer, … » (P5), validées par le coach le 08/11/2026.
      !c.freq_hebdo ? 'choisis ton nombre de séances par semaine' : null,
      !c.jour_sl ? 'choisis le jour de ta sortie longue' : null,
    ]),
    // L'attestation du format (BROUILLON) : elle se coche dans la version courte aussi, c'est une porte d'achat.
    attestation && !attestee ? 'coche l’attestation sous ta course' : null,
  ].filter(Boolean) as string[];
  // Ouvert, il le reste : vidé pendant la frappe, le champ ne disparaît pas.
  const dmoinsVisible = dmoinsOuvert || Boolean(c.dmoins_m);
  useEffect(() => {
    if (c.dmoins_m) setDmoinsOuvert(true);
  }, [c.dmoins_m]);
  const reperes = config ? reperesChrono(c, config, coach) : null;
  // La course de référence, facultative (décision coach du 23/10/2026) : elle place dans une bande ; elle n'est pas gardée.
  const [reference, setReference] = useState<CourseReference>({ km: '', dplus: '', temps: '' });
  const placement = placementReference(c, reference);
  // La course de référence exigée (P2) : son minimum en km-effort, ou null.
  const refMin = config ? referenceExigee(c, config, coach) : null;
  // Envoyée avec l'intake quand elle est remplie ; l'API ne la garde pas.
  const avecReference = (x: ReturnType<typeof intakePourApi>) =>
    reference.km.trim() ? { ...x, reference_km: reference.km, reference_dplus: reference.dplus || '0' } : x;
  const alerteSl = config ? alerteSortieLongue(c, config) : null;
  // J9 (audits du 05/11/2026, G-14 ; dans l'esprit de P4) : le conseil propre au cœur redit au récapitulatif quand la
  // réponse est « oui », sans case de plus : un avertissement avec une raison de sécurité. La réponse reste sur la page.
  const alertes = useMemo(() => (config ? [...(!coach && c.coeur === 'oui' ? [textes.sante.conseilCoeur] : []), ...avertissements(c, config)] : []),
    [c, config, coach]);
  // Les portes (audit de la programmation trail du 30/10/2026, P6) : celles qui bloquent avant l'envoi, une fois par
  // visite ; pas pour le coach.
  const formatFerme = Boolean(config && c.format && c.niveau && !formatOuvert(c, config, coach));
  const sansDuree = Boolean(config && c.format && c.temps_cible && !formatFerme && durees.length === 0);
  useEffect(() => {
    if (coach) return;
    if (formatFerme) compterEtape('porte_niveau');
    if (sansDuree) compterEtape('porte_duree');
    if (alerteSl) compterEtape('porte_sortie_longue');
  }, [coach, formatFerme, sansDuree, alerteSl]);

  // Cohérence des menus filtrés quand une réponse amont change.
  useEffect(() => {
    if (!config) return;
    setC((p) => {
      const n = { ...p };
      // Le format suit la distance (audit du questionnaire du 01/10/2026, F4) ; sur route, 10 km sans dénivelé.
      if (infoRoute) {
        Object.assign(n, { format: infoRoute.code, distance_km: infoRoute.km, dplus_m: '0', dmoins_m: '0', terrain: n.terrain || 'vallonne' });
        if (infoRoute.code !== 'R42') n.premier_marathon = '';
      } else {
        n.format = formatDepuisDistance(n.distance_km, config);
      }
      // Une durée que la course n'admet plus laisse la place à celle qui colle à sa date ; sans choix, celle-ci d'office.
      if (!coach) {
        const possibles = !courseTropProche(n) && formatOuvert(n, config, coach) ? dureesProposees(n, config) : [];
        if (!n.duree_mois || !possibles.map(String).includes(n.duree_mois)) {
          const d = dureeCocheeDOffice(n, config, possibles);
          n.duree_mois = d === null ? '' : String(d);
        }
      }
      if (n.jour_sl && !n.jours_disponibles.includes(n.jour_sl)) n.jour_sl = '';
      // Plafond du niveau (freq_max_par_niveau de /v1/config, 7 sans la valeur) : un niveau qui plafonne vide le champ
      // au-delà, comme les autres réponses devenues invalides.
      if (n.freq_hebdo && Number(n.freq_hebdo) > (config.freq_max_par_niveau?.[n.niveau] ?? 7)) n.freq_hebdo = '';
      // Les séances en boutons (P5, 07/11/2026) : un nombre que ses boutons ne proposent plus (moins de jours cochés, un
      // minimum relevé par la course) se vide aussi. Pas dans la version courte, où « Ta semaine » n'est pas posée.
      if (!court && n.freq_hebdo) {
        const pl = plancherSeances(n, config);
        const f = Number(n.freq_hebdo);
        if (!(f >= pl.min && f <= Math.min(7, config.jours.filter((j) => n.jours_disponibles.includes(j)).length, pl.max))) n.freq_hebdo = '';
      }
      return JSON.stringify(n) === JSON.stringify(p) ? p : n;
    });
  }, [config, routeFmt, court, c.niveau, c.format, c.distance_km, c.dplus_m, c.jours_disponibles, c.jour_sl, c.duree_mois, c.temps_cible, c.date_course]);

  function basculerJour(j: string) {
    setC((p) => ({
      ...p,
      jours_disponibles: p.jours_disponibles.includes(j)
        ? p.jours_disponibles.filter((x) => x !== j)
        : [...p.jours_disponibles, j],
    }));
  }

  async function versRecap(e: React.FormEvent) {
    e.preventDefault();
    setTente(true);
    if (joursCoches.length === 0 || manqueSemaine.length) return;
    setRefus('');
    setPrerequis(null);
    setPrerequisEnCours(false);
    setEnvoi(true);
    // Refus métier vérifiés par l'API avant le récapitulatif : l'athlète ne relit pas
    // ses réponses pour découvrir ensuite qu'elles ne permettent pas de plan.
    try {
      // Le questionnaire du coaching (?coach=1) : sa durée « auto » et ses refus sans renvoi au coaching (QD1, QD6).
      // Sur route, sans chrono visé : l'estimation d'après sa VC, gardée pour la suite.
      const champs = infoRoute && !c.temps_cible.trim() && chronoEstime ? { ...c, temps_cible: chronoEstime } : c;
      if (champs !== c) setC(champs);
      const r = await fetch(`${API_URL}/v1/verification${coach ? '?coach=1' : ''}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(avecReference(intakePourApi(champs))),
      });
      if (!r.ok) {
        const corps = await r.json().catch(() => null);
        // M-4 (audits du 05/11/2026) : la course trop proche dite par un seul texte, celui du site.
        setRefus(corps?.raison === 'course_trop_proche' ? MESSAGE_COURSE_TROP_PROCHE
          : corps?.message || 'Une erreur est survenue. Réessaie dans quelques minutes.');
        // Les portes (P6) : un refus du moteur, par son type.
        if (!coach && corps?.error === 'refus_metier' && corps?.message) compterEtape(porteDuRefus(String(corps.message)));
        setEnvoi(false);
        return;
      }
    } catch {
      setRefus('Le service ne répond pas. Vérifie ta connexion et réessaie.');
      setEnvoi(false);
      return;
    }
    setEnvoi(false);
    setConfirme(false);
    setEtape('recap');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    // Les prérequis du plan (234) : l'acheteur seul ; sans nom, sans e-mail, sans réponse de santé (intakePourApi les a retirées). Le serveur ne répond que sous le moteur v1 ; une route qui
    // ne répond pas, un délai : rien à dire, et rien n'empêche l'achat.
    if (!coach && !demande) {
      const lecture = ++prerequisDemandes.current;
      const reponses = { ...retirerIdentite(avecReference(intakePourApi(c))), cote_min: c.cote_min };
      setPrerequisEnCours(true);
      lirePrerequisDeLAchat(reponses).then((lu) => {
        if (lecture !== prerequisDemandes.current) return;
        setPrerequis(lu);
        setPrerequisEnCours(false);
      });
    }
  }

  function choisirTrace(fichier: File | null) {
    setGpx(fichier);
    setAvisTrace('');
    const demande = ++traceDemandee.current;
    if (!fichier) return;
    const donnees = new FormData();
    donnees.append('gpx', fichier);
    // En cas d'échec réseau, rien à dire : le paiement revérifie la trace, en filet.
    fetch(`${API_URL}/v1/trace`, { method: 'POST', body: donnees })
      .then((r) => r.json())
      .then((corps) => {
        if (demande === traceDemandee.current) setAvisTrace(corps?.message || '');
      })
      .catch(() => {});
  }

  const avecApercu = apercuPourCeParcours({ coach, demande, modification: Boolean(modification) }) && !sansApercu;

  // L'aperçu du plan : celui gardé en session s'il porte les mêmes réponses et date du jour (heure de Paris), sinon un appel
  // à /plan/apercu (la route serveur, qui relaie au moteur). forcer : un autre jour, on recalcule.
  async function chercherApercu(forcer = false): Promise<ResultatApercu> {
    const intake = retirerIdentite(avecReference(intakePourApi(c)));
    const empreinte = empreinteApercu(intake, gpx ? { name: gpx.name, size: gpx.size, lastModified: gpx.lastModified } : null);
    if (!forcer) {
      try {
        const garde = JSON.parse(sessionStorage.getItem(CLE_CACHE_APERCU) ?? 'null') as ApercuGarde | null;
        const valide = apercuGardeValide(garde, empreinte, jourParis());
        if (valide) return { type: 'ok', apercu: valide };
      } catch { /* session illisible : on recalcule */ }
    }
    const donnees = new FormData();
    donnees.append('intake', JSON.stringify(intake));
    if (gpx) donnees.append('gpx', gpx);
    try {
      const r = await fetch('/plan/apercu', { method: 'POST', body: donnees, signal: AbortSignal.timeout(20_000) });
      const corps = await r.json().catch(() => null);
      const res = classerReponse(r.status, corps, MESSAGE_COURSE_TROP_PROCHE);
      if (res.type === 'ok') {
        try {
          sessionStorage.setItem(CLE_CACHE_APERCU, JSON.stringify({ empreinte, calcule_le: res.apercu.calcule_le, apercu: res.apercu } satisfies ApercuGarde));
        } catch { /* session pleine ou fermée : pas de cache */ }
      }
      return res;
    } catch {
      return { type: 'indisponible', message: MESSAGE_APERCU_INDISPONIBLE };
    }
  }

  // Ce que le récapitulatif fait d'une réponse qui n'est pas un aperçu : 404, rien de dit ; 422, les messages de la
  // vérification ; le reste, « pas disponible », et le paiement reste possible.
  function sansLApercu(r: Exclude<ResultatApercu, { type: 'ok' }>) {
    if (r.type === 'refus') {
      setRefus(r.message);
      return;
    }
    setSansApercu(true);
    if (r.type === 'indisponible') setAvisApercu(r.message);
  }

  async function voirApercu() {
    if (ferme) return;
    setEnvoi(true);
    setRefus('');
    setAvisApercu('');
    const r = await chercherApercu();
    setEnvoi(false);
    if (r.type !== 'ok') return sansLApercu(r);
    setApercu(r.apercu);
    setEtape('apercu');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // Le paiement depuis l'aperçu. Un autre jour que celui de l'aperçu (heure de Paris), le plan change peut-être (le lundi
  // de départ, les blocs) : on le recalcule, on le montre, et on redemande le clic.
  async function payerDepuisApercu() {
    if (apercu && apercu.calcule_le !== jourParis()) {
      setEnvoi(true);
      setRefus('');
      const r = await chercherApercu(true);
      setEnvoi(false);
      if (r.type === 'ok') {
        setApercu(r.apercu);
        setAvisApercu(PHRASE_AUTRE_JOUR);
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      setApercu(null);
      setEtape('recap');
      return sansLApercu(r);
    }
    return generer();
  }

  async function generer(simuler = false) {
    if (ferme) return;
    setEnvoi(true);
    setRefus('');
    const donnees = new FormData();
    donnees.append('intake', JSON.stringify(avecReference(intakePourApi(c))));
    if (gpx) donnees.append('gpx', gpx);
    if (coach && athleteId) donnees.append('athlete_id', athleteId);
    if (coach && demandeId) donnees.append('demande_id', demandeId);
    if (coach && modification) donnees.append('plan_id', modification.planId);
    if (!coach && debutImmediat) donnees.append('execution_immediate', '1');
    // La case de l'avertissement accepte aussi les CGV : l'API en garde la date chez Stripe, avec le paiement (E4).
    if (!coach && confirme) donnees.append('cgv_acceptees', '1');
    if (!coach && autreNolio && nolioEmail.trim()) donnees.append('nolio_email', nolioEmail.trim());
    if (!coach && accordLecture) donnees.append('accord_lecture', '1');
    if (!coach && !simuler) compterEtape('paiement');
    if (coach) {
      try {
        const r = await fetch(demande ? '/app/objectif/demande' : '/app/coach/athletes', { method: 'POST', body: donnees });
        const corps = await r.json().catch(() => null);
        if (r.ok && corps?.page) {
          window.location.href = corps.page;
          return;
        }
        setRefus(corps?.message || 'Une erreur est survenue. Réessaie dans quelques minutes.');
      } catch {
        setRefus('Le service ne répond pas. Vérifie ta connexion et réessaie.');
      }
      setEnvoi(false);
      return;
    }
    try {
      // La simulation du coach (décision coach du 24/10/2026) : sans paiement, vers la même page de retour.
      const r = await fetch(simuler ? '/plan/simuler' : `${API_URL}/v1/checkout`, { method: 'POST', body: donnees });
      const corps = await r.json().catch(() => null);
      if (r.ok && (corps?.checkout_url || corps?.page)) {
        window.location.href = corps.checkout_url ?? corps.page;
        return;
      }
      setRefus(corps?.raison === 'course_trop_proche' ? MESSAGE_COURSE_TROP_PROCHE
        : corps?.message || 'Une erreur est survenue. Réessaie dans quelques minutes.');
    } catch {
      setRefus('Le service ne répond pas. Vérifie ta connexion et réessaie.');
    }
    setEnvoi(false);
  }

  if (erreurConfig) {
    return <p className="bg-white border-l-4 border-red-400 p-5 text-indigo">{erreurConfig}</p>;
  }
  if (!config) {
    return <p className="text-indigo/60 text-center py-16">Chargement du questionnaire…</p>;
  }

  const prix = c.duree_mois ? config.prix_eur_par_mois[c.duree_mois] : undefined;
  const nomFormat = infoRoute ? infoRoute.nom : config.formats.find((f) => f.code === c.format)?.nom ?? '';
  const nomNiveau = textes.niveau.options.find((o) => o.valeur === c.niveau)?.titre ?? '';
  const nomTerrain = textes.terrain.options.find((o) => o.valeur === c.terrain)?.titre ?? '';

  if (etape === 'apercu' && apercu) {
    return (
      <div className="space-y-5">
        <ApercuPlan apercu={apercu} formule={`${nomFormat} — ${c.duree_mois} mois`} essaiSansPaiement={config.mode_paiement === 'test'}
          envoi={envoi} avis={avisApercu} onPayer={payerDepuisApercu}
          onRetour={() => { setAvisApercu(''); setRefus(''); setEtape('recap'); window.scrollTo({ top: 0, behavior: 'smooth' }); }} />
        {refus && (
          <p role="alert" className="bg-white rounded-r-xl border-l-4 border-red-400 p-4 text-[0.875rem] text-indigo leading-relaxed">{refus}</p>
        )}
      </div>
    );
  }

  if (etape === 'recap') {
    const lignes: [string, string][] = [
      ['Nom', c.nom], ...(coach ? [] : [['E-mail', c.email] as [string, string]]),
      // Branchés, les critères remplacent la ligne du niveau (lib/criteres.ts) : les deux sur trail, l'intensité seule sur route.
      ...(CRITERES_BRANCHES ? criteresDe(route).map((q) => [q.court, titreReponse(c[q.champ])] as [string, string])
        : [['Niveau', nomNiveau] as [string, string]]),
      ...(coach && court && !demande && initial?.volume_hebdo_actuel && initial?.sortie_longue_actuelle ? []
        : [['En ce moment', `${c.volume_hebdo_actuel} de course par semaine · plus longue sortie ${c.sortie_longue_actuelle}`] as [string, string]]),
      ['Formule', coach ? `${nomFormat} — jusqu’à la course` : `${nomFormat} — ${c.duree_mois} mois`],
      // La date de début, avant de payer (C1, audit de l'app plan du 03/11/2026).
      ...(!coach && debutChoisi ? [['Début', `Ta préparation commence le ${jourEnLettres(debutChoisi.premierJour)}`] as [string, string]] : []),
      ['Course', `${c.course_nom}, le ${new Date(`${c.date_course}T00:00:00`).toLocaleDateString('fr-FR')}`],
      ['Parcours', infoRoute ? `${infoRoute.nom}${c.premier_marathon === 'oui' ? ' · son premier' : ''}` : `${nombreFr(c.distance_km)} km, ${nombreFr(c.dplus_m)} m D+${c.dmoins_m ? `, ${nombreFr(c.dmoins_m)} m D−` : ''}${gpx ? ` · trace ${gpx.name}` : modification?.trace ? ' · sa trace déjà donnée' : ' · sans trace GPX'}`],
      ...(route ? [['Chrono visé', c.temps_cible] as [string, string]] : [['Temps cible', c.temps_cible] as [string, string],
        // La côte en minutes (23/11/2026) ; l'ancien terrain d'un profil d'avant, tant qu'elle n'est pas donnée. TEXTE : BROUILLON.
        (coteEnClair(c.cote_min) ? ['Plus longue côte', coteEnClair(c.cote_min)] : ['Terrain', nomTerrain]) as [string, string]]),
      ['Disponibilité', `${c.freq_hebdo} séances par semaine · ${joursCoches.map((j) => NOMS_JOURS[j]).join(', ')} · sortie longue le ${c.jour_sl}`],
    ];
    // L'avertissement santé se lit et se coche à chaque fois (décision coach du 07/10/2026), avec
    // les points propres à l'athlète au-dessus quand il y en a.
    // QD5 (décision coach du 19/10/2026) : le coach lance l'objectif sans avertissement à cocher ; le coaché qui envoie
    // sa demande coche un avertissement propre au coaching (BROUILLON) ; l'acheteur, celui du plan automatique.
    // Les points à lire avant de construire : les avertissements, puis ce que les prérequis du plan disent (234, pour l'acheteur seul), avec, à la suite, de quoi revenir à ses réponses
    // (un plan plus long, une course plus courte).
    const prerequisDits = !coach && !demande ? messagesDesPrerequis(prerequis) : [];
    const aLire = [...alertes, ...prerequisDits];
    const sansAvertissement = coach && !demande;
    const bloque = (!sansAvertissement && !confirme) || (!coach && !debutImmediat);
    // Ce qui manque quand le bouton reste grisé (C2, audit de l'app plan du 03/11/2026) : dit sous le bouton.
    const manque = [
      !sansAvertissement && !confirme ? (demande || coach ? 'coche l’avertissement' : 'coche l’avertissement et les conditions de vente') : null,
      !coach && !debutImmediat ? 'coche le début de ton accès dès ton paiement' : null,
    ].filter(Boolean) as string[];
    return (
      <div className="space-y-6">
        {/* M-14 (audits du 05/11/2026) : l'adresse, saisie une seule fois, redite en gros : tout y arrive. Validé par le coach le 05/11/2026 au soir. */}
        {!coach && (
          <section className="bg-white rounded-2xl border-2 border-teal/40 p-5 sm:p-6">
            <p className="text-[0.6875rem] font-bold tracking-[0.12em] uppercase text-teal mb-1">Tout arrive à cette adresse</p>
            <p className="text-lg font-extrabold text-indigo break-all">{c.email}</p>
            <p className="mt-1 text-[0.8125rem] text-[#4A4866] leading-relaxed">
              La confirmation de ta commande, ton accès à l’app{autreNolio && nolioEmail.trim() ? ` ; l’invitation Nolio part à ${nolioEmail.trim()}` : ' et ton invitation Nolio'}.
              Vérifie-la : une faute de frappe, et rien ne t’arrive.
            </p>
          </section>
        )}
        <section className="bg-white rounded-2xl border border-indigo/[0.08] p-5 sm:p-6">
          <h2 className="text-[1.25rem] font-extrabold text-indigo tracking-tight mb-4">Relis tes réponses</h2>
          <dl className="divide-y divide-indigo/10">
            {lignes.map(([k, v]) => (
              <div key={k} className="grid sm:grid-cols-[10rem,1fr] gap-1 sm:gap-4 py-3">
                <dt className="text-[0.6875rem] font-bold tracking-[0.1em] uppercase text-[#5E5C78]">{k}</dt>
                <dd className="text-indigo">{v}</dd>
              </div>
            ))}
          </dl>
          <button type="button" onClick={() => setEtape('formulaire')} className={`${boutonSecondaireCls} mt-5`}>
            ← Modifier mes réponses
          </button>
        </section>

        <section className="bg-white rounded-2xl border border-indigo/[0.08] p-5 sm:p-6">
          {aLire.length > 0 && (
            <>
              <h2 className="text-lg text-indigo mb-4">{demande ? 'Avant que je construise ta préparation, lis ces points' : 'Avant de construire ton plan, lis ces points'}</h2>
              <ul className="space-y-3 text-indigo/80 leading-relaxed list-disc pl-5 mb-6">
                {aLire.map((a) => <li key={a}>{a}</li>)}
              </ul>
              {prerequisDits.length > 0 && (
                <button type="button" onClick={() => setEtape('formulaire')} className={`${boutonSecondaireCls} mb-6`}>
                  ← Modifier mes réponses
                </button>
              )}
            </>
          )}
          {/* Vente fermée (décision 234) : seuls les points à lire et « ← Modifier mes réponses » restent ; ni avertissement à cocher, ni accord, ni bouton. */}
          {!ferme && <>
          {demande ? (
            <div className="space-y-3 text-indigo/80 leading-relaxed">
              <div className="eyebrow text-teal">À lire avant d’envoyer</div>
              <p>
                Je relis tes réponses avant de lancer ta préparation. Si une douleur ou une blessure t’empêche de
                courir normalement, dis-le-moi : j’adapte ta préparation avec toi. Ce plan ne remplace pas un avis médical.
              </p>
            </div>
          ) : !coach && config.avertissement && (
            <div className="space-y-3 text-indigo/80 leading-relaxed">
              <div className="eyebrow text-teal">{config.avertissement.surtitre}</div>
              {config.avertissement.paragraphes.map((p) => <p key={p}>{p}</p>)}
            </div>
          )}
          {!sansAvertissement && <label className="flex gap-3 items-start mt-6 cursor-pointer">
            <input type="checkbox" checked={confirme} onChange={(e) => setConfirme(e.target.checked)} className="mt-1 accent-teal" />
            <span className="text-indigo font-semibold">
              {demande ? (
                'J’ai lu cet avertissement et je veux envoyer mon objectif à mon coach.'
              ) : coach ? (
                'J’ai lu cet avertissement et je veux générer mon plan.'
              ) : (
                <>
                  {/* A-42 (audits du 05/11/2026, S3) : la majorité, dite dans la case des CGV, sans case de plus. */}
                  J’ai lu cet avertissement et les{' '}
                  <a href="/cgv" target="_blank" rel="noopener" className="underline underline-offset-2">conditions générales de vente</a>, je suis majeur (ou j’ai l’accord de mon représentant légal), et je veux générer mon plan.{' '}
                  <span className="text-[0.75rem] font-bold tracking-[0.06em] uppercase text-[#5E5C78]">Obligatoire</span>
                </>
              )}
            </span>
          </label>}
          {!coach && (
            <label className="flex gap-3 items-start mt-4 cursor-pointer">
              <input type="checkbox" checked={accordLecture} onChange={(e) => setAccordLecture(e.target.checked)} className="mt-1 accent-teal" />
              {/* L'accord de lecture (PL7, décision coach du 04/11/2026, « A ») : facultatif, court, juste, recommandé. Les
                  séances faites et leur durée sont lues dans tous les cas (lireRetours) ; l'accord ajoute le reste. */}
              <span className="text-indigo">
                <span className="text-[0.75rem] font-bold tracking-[0.06em] uppercase text-teal">Recommandé</span>{' '}
                J’accepte que l’app lise aussi dans Nolio mon RPE, mon ressenti, mon Hooper et la trace de mes séances test
                (distance, FC), pour ajuster mon plan à ma fatigue et en tirer mes repères. Je peux retirer cet accord à tout
                moment.{' '}
                <span className="text-indigo/70">Facultatif : sans lui, l’app lit seulement tes séances faites ou manquées et leur durée ; ton plan ne s’ajuste pas à ta fatigue.</span>
              </span>
            </label>
          )}
          {!coach && (
            <label className="flex gap-3 items-start mt-4 cursor-pointer">
              <input type="checkbox" checked={debutImmediat} onChange={(e) => setDebutImmediat(e.target.checked)} className="mt-1 accent-teal" />
              {/* J3 (audits du 05/11/2026, S3, proposition 1) : la demande porte sur l'accès, qui commence au paiement ; la
                  première séance a sa date. */}
              <span className="text-indigo">
                <span className="font-semibold">Je demande que mon accès commence dès mon paiement{debutChoisi ? ` (ta première séance : le ${jourEnLettres(debutChoisi.premierJour)})` : ''}.</span>{' '}
                <span className="text-[0.75rem] font-bold tracking-[0.06em] uppercase text-[#5E5C78]">Obligatoire</span>{' '}
                <span className="text-indigo/70">Ton app s’ouvre tout de suite. Tu gardes ton droit de rétractation de 14 jours : si tu l’exerces, tu es remboursé du prix, moins la part des jours de préparation déjà écoulés (aucune retenue avant ta première séance).</span>
              </span>
            </label>
          )}
          </>}
        </section>

        {refus && (
          <p role="alert" className="bg-white rounded-r-xl border-l-4 border-red-400 p-4 text-[0.875rem] text-indigo leading-relaxed">{refus}</p>
        )}

        {/* J3 (audits du 05/11/2026, S3) : ce que tu achètes, juste avant le bouton (art. L221-14). Validé par le coach le 07/11/2026. */}
        {!coach && !ferme && (
          <section className="bg-white rounded-2xl border border-indigo/[0.08] p-5 sm:p-6 text-[0.875rem] text-indigo/80 leading-relaxed">
            <p><span className="font-bold text-indigo">Ce que tu achètes :</span> une préparation construite sur tes réponses et ajustée
              automatiquement chaque semaine à ce que tu as fait, sans suivi par un coach. Tes séances arrivent dans Nolio : il te
              faut un compte Nolio, gratuit, créé par l’invitation si tu n’en as pas.</p>
          </section>
        )}

        {!ferme && <section className="bg-indigo text-white rounded-[18px] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div>
            <div className="eyebrow text-teal-light mb-2">{demande ? 'Ton objectif · jusqu’à la course' : coach ? `Plan de ${c.nom} · jusqu’à la course` : `Ton plan · ${c.duree_mois} mois`}</div>
            {!coach && <div className="text-4xl font-black">{prix} €</div>}
            {/* A-41 (audits du 05/11/2026) : le prix final et sa mention de TVA. */}
            {!coach && <div className="mt-1 text-xs text-white/70">Prix final, TVA non applicable (art. 293 B du CGI)</div>}
          </div>
          <button type="button" onClick={() => (avecApercu ? voirApercu() : generer())} disabled={bloque || envoi || enAttenteDesPrerequis} className={boutonCls}>
            {envoi
              ? (demande ? 'Envoi…' : coach ? 'Génération…' : avecApercu ? 'Calcul de ton aperçu…' : 'Vérification…')
              : avecApercu
                ? 'Voir mon aperçu avant de payer →'
                : demande
                ? 'Envoyer à mon coach →'
                : modification
                ? 'Enregistrer les modifications →'
                : coach
                ? 'Générer le plan de l’athlète →'
                : config.mode_paiement === 'test'
                  ? 'Générer mon plan (test, sans paiement) →'
                  : `Payer ${prix} € →`}
          </button>
        </section>}
        {avisApercu && (
          <p role="status" className="bg-sand rounded-r-xl border-l-4 border-teal px-4 py-3 text-[0.8125rem] text-indigo leading-relaxed">{avisApercu}</p>
        )}
        {!ferme && bloque && manque.length > 0 && (
          <p className="text-[0.8125rem] text-[#4A4866] -mt-3">Pour continuer, {manque.join(', puis ')}.</p>
        )}
        {simulation && !coach && !ferme && (
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white rounded-2xl border border-dashed border-indigo/25 p-4">
            <p className="text-[0.8125rem] text-[#4A4866] leading-relaxed flex-[1_1_260px]">
              Coach connecté : tu peux simuler l’achat, sans paiement. Le plan se range comme après un paiement, à 0 €, hors
              des Chiffres.
            </p>
            <button type="button" onClick={() => generer(true)} disabled={bloque || envoi}
              className="min-h-11 px-4 rounded-xl border border-indigo/30 text-indigo text-sm font-bold disabled:opacity-50">
              Simuler l’achat (sans paiement)
            </button>
          </div>
        )}
      </div>
    );
  }

  // L'ORDRE DES SECTIONS (P2, décision coach du 07/11/2026, « A ») : la course d'abord, puis toi, ton niveau, ta formule,
  // ton terrain, ta semaine et la santé. Le coach, la demande et la version courte suivent le même ordre, les sections
  // absentes sautées : les numéros restent continus.
  // Côté coach, un coaché déjà connu : sa charge ne se demande plus quand elle est déjà lue (coach, 27/12/2026). La sortie longue
  // de départ se règle sur l'écran de génération.
  const chargeDejaLue = coach && court && !demande && Boolean(initial?.volume_hebdo_actuel && initial?.sortie_longue_actuelle);
  const ordre = ['course', !court && 'toi', !chargeDejaLue && 'niveau', !coach && 'formule', !court && !route && 'terrain', !court && 'semaine', !coach && 'avant']
    .filter((s): s is string => Boolean(s));
  const numero = (s: string) => ordre.indexOf(s) + 1;
  // Les boutons des jours, des séances et du jour de la sortie longue (P5) : au moins 44 px de côté.
  const boutonJourCls = (actif: boolean) => clsx('min-h-11 min-w-11 px-4 py-2.5 rounded-xl border text-sm font-semibold transition-colors',
    actif ? 'bg-teal border-teal text-white' : 'bg-white border-indigo/20 text-indigo hover:border-indigo/50');

  return (
    <form onSubmit={versRecap} className="space-y-6">
      {/* La course d'abord, sa distance comprise (décision coach du 20/10/2026 ; en tête depuis le 07/11/2026, P2), puis
          la formule, qui n'offre que les durées que cette course admet. Le coaching individualisé n'a pas de formule à
          choisir (19/10/2026). */}
      <Section numero={numero('course')} titre={court && !demande ? 'Sa course' : 'Ta course'}>
        {(discipline === 'route' || (!discipline && coach && !demande)) && (
          <div role="group" aria-label={discipline === 'route' ? 'Distance' : 'Discipline'} className="inline-flex flex-wrap p-1 rounded-xl bg-sand-dark gap-1">
            {([...(discipline === 'route' ? [] : [[null, 'Trail']]), ...FORMATS_ROUTE.map((f) => [f.code, discipline === 'route' ? (f.code === 'R10' ? '10 km' : f.nom) : f.code === 'R10' ? 'Route · 10 km' : f.nom])] as [string | null, string][]).map(([code, nom]) => (
              <button key={nom} type="button" aria-pressed={routeFmt === code} onClick={() => setRouteFmt(code)}
                className={clsx('min-h-11 px-4 rounded-[9px] text-sm', routeFmt === code ? 'bg-white text-indigo font-bold shadow-sm' : 'text-[#4A4866] font-semibold')}>
                {nom}
              </button>
            ))}
          </div>
        )}
        {infoRoute ? (
          <>
            <p className="text-sm text-indigo/75 leading-relaxed">
              Sur route : la préparation va jusqu’à la course, {infoRoute.semaines} semaines au plus, prise en route si la
              course est plus proche. Ni dénivelé ni trace à donner.
            </p>
            {infoRoute.code === 'R42' && (
              <label className="flex gap-3 items-start cursor-pointer text-sm text-indigo">
                <input type="checkbox" className="mt-1 accent-teal" checked={c.premier_marathon === 'oui'}
                  onChange={(e) => maj('premier_marathon')(e.target.checked ? 'oui' : 'non')} />
                <span>C’est son premier marathon <span className="text-indigo/60">— 24 semaines de préparation sont conseillées ; en dessous de 20, tu en seras prévenu.</span></span>
              </label>
            )}
          </>
        ) : blocDistance}
        {/* L'attestation du format (doctrine du 19/11/2026), sous la distance qui fixe le format : une case, sans refus. Non
            cochée, la page propose une course plus courte ou le coaching, avant l'achat. TEXTES : BROUILLONS. */}
        {attestation && (
          <div>
            <label className={clsx('flex gap-3 items-start p-4 rounded-xl border cursor-pointer transition-colors',
              attestee ? 'border-teal bg-teal/5' : 'border-indigo/15')}>
              <input type="checkbox" checked={attestee} onChange={(e) => setAttestePour(e.target.checked ? c.format : '')}
                className="mt-1 accent-teal" />
              <span className="text-indigo">{attestation.texte}</span>
            </label>
            {tente && !attestee && (
              <p role="alert" className="mt-2 text-[0.8125rem] text-indigo leading-relaxed">
                {phraseCaseNonCochee(attestation)}{' '}
                <a href="/#offre" className="font-bold text-teal underline underline-offset-2">Voir le coaching ›</a>
              </p>
            )}
          </div>
        )}
        {coach && !route && (
          <p className="text-sm text-indigo/75 leading-relaxed">
            La préparation part du lundi qui vient et va jusqu’à la course : 24 semaines au plus (16 pour un trail court),
            prise en route si la course est plus proche.
          </p>
        )}
        <div className="grid sm:grid-cols-2 gap-6">
          <div>
            <label className={labelCls} htmlFor="course_nom">Nom de la course</label>
            <input id="course_nom" className={inputCls} required value={c.course_nom} onChange={(e) => maj('course_nom')(e.target.value)} />
          </div>
          <div>
            <label className={labelCls} htmlFor="date_course">Date de la course</label>
            <input id="date_course" type="date" className={inputCls} required value={c.date_course} onChange={(e) => maj('date_course')(e.target.value)} />
            {tropProche && (
              <p role="alert" className="bg-white rounded-r-xl border-l-4 border-[#E3A23B] px-4 py-3 mt-2 text-[0.8125rem] text-indigo leading-relaxed">
                {MESSAGE_COURSE_TROP_PROCHE}{' '}
                <a href="/bibliotheque/checklist.html" className="font-bold text-teal underline underline-offset-2">La check-list avant course ›</a>{' '}
                <a href="/#offre" className="font-bold text-teal underline underline-offset-2">Le coaching individualisé ›</a>
              </p>
            )}
            {/* Le temps minimum du format (doctrine du 21/11/2026) : une course plus lointaine, ou le coaching, avant l'achat. */}
            {tempsMinimum && (
              <p role="alert" className="bg-white rounded-r-xl border-l-4 border-[#E3A23B] px-4 py-3 mt-2 text-[0.8125rem] text-indigo leading-relaxed">
                {tempsMinimum}{' '}
                <a href="/#offre" className="font-bold text-teal underline underline-offset-2">Voir le coaching ›</a>
              </p>
            )}
          </div>
        </div>
        {!route && <>
        {/* Le D− replié sous le D+ (P6, décision coach du 07/11/2026, « A ») : la plupart des courses arrivent où elles
            partent. Vide, il part vide, comme avant. */}
        <div>
          <div className="grid grid-cols-2 gap-4 items-end">
            <div>
              <label className={labelCls} htmlFor="dplus">D+ (m)</label>
              <input id="dplus" type="number" step="1" min="0" inputMode="numeric" className={inputCls} required value={c.dplus_m} onChange={(e) => maj('dplus_m')(e.target.value)} />
            </div>
            {dmoinsVisible && (
              <div>
                <label className={labelCls} htmlFor="dmoins">D− (m)</label>
                <input id="dmoins" type="number" step="1" min="0" inputMode="numeric" className={inputCls}
                  value={c.dmoins_m} onChange={(e) => maj('dmoins_m')(e.target.value)} />
              </div>
            )}
          </div>
          {dmoinsVisible ? (
            <p className="text-sm text-indigo/60 mt-2">Laissé vide, D− = D+.</p>
          ) : (
            <button type="button" onClick={() => { setDmoinsOuvert(true); requestAnimationFrame(() => document.getElementById('dmoins')?.focus()); }}
              className="inline-flex items-center min-h-11 mt-1 text-sm font-semibold text-teal underline underline-offset-2">
              Arrivée plus haute ou plus basse que le départ ?
            </button>
          )}
        </div>
        <div>
          <label className={labelCls} htmlFor="gpx">Trace GPX de la course — facultatif</label>
          <input id="gpx" type="file" accept=".gpx" className="block text-sm text-indigo" onChange={(e) => choisirTrace(e.target.files?.[0] ?? null)} />
          {avisTrace && (
            <p role="status" className="bg-sand rounded-r-xl border-l-4 border-teal px-4 py-3 mt-2 text-[0.8125rem] text-indigo leading-relaxed">{avisTrace}</p>
          )}
          <p className={aideCls}>{textes.gpx}</p>
        </div>
        </>}
        <div>
          <label className={labelCls} htmlFor="temps">{route ? 'Chrono visé' : 'Temps cible'}</label>
          <input id="temps" className={inputCls} required={!chronoEstime}
            placeholder={chronoEstime ? `estimé : ${chronoEstime}` : infoRoute ? `ex. ${infoRoute.exemple}` : 'ex. 5h30'} value={c.temps_cible} onChange={(e) => maj('temps_cible')(e.target.value)} />
          {/* S13 (décision coach du 05/11/2026) : sous la borne des 10 % de devant, une phrase, sans case ni refus. */}
          {!coach && !route && tempsDeTete(c) && (
            <p role="status" className="bg-sand rounded-r-xl border-l-4 border-[#E3A23B] px-4 py-3 mt-2 text-[0.8125rem] text-indigo leading-relaxed">{PHRASE_TEMPS_DE_TETE}</p>
          )}
          {/* Les repères en liste (P4, décision coach du 07/11/2026, « A »). */}
          {reperes && !route && (
            <div className="text-sm text-teal mt-2 leading-relaxed">
              <p>Repères moyens des courses de {reperes.kmEffort} km-effort (km + D+/100), pas les résultats de celle-ci :</p>
              <dl className="mt-1 tabular-nums">
                {reperes.vainqueur && (
                  <div className="flex flex-wrap gap-x-1.5">
                    <dt className="font-semibold">Le vainqueur<span aria-hidden="true"> ·</span></dt>
                    <dd>{reperes.vainqueur}</dd>
                  </div>
                )}
                {reperes.bandes.map((b) => (
                  <div key={b.nom} className="flex flex-wrap gap-x-1.5">
                    <dt className="font-semibold">{b.nom}<span aria-hidden="true"> ·</span></dt>
                    <dd>{b.temps}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-1">Technique, chaude ou de nuit : vise la bande d’en dessous ; très roulante, celle d’au-dessus.</p>
              {reperes.fin && <p className="mt-1">{reperes.fin}</p>}
            </div>
          )}
          {!route && (
            <details className="mt-3" open={Boolean(reference.km || reference.temps || refMin)}>
              <summary className="cursor-pointer inline-flex items-center min-h-11 text-sm font-semibold text-teal">
                {refMin ? 'Une course terminée ces deux dernières années, obligatoire pour celle-ci' : 'Une course récente de référence, facultative'}
              </summary>
              <div className="mt-1 grid grid-cols-3 gap-2">
                {([['km', 'Distance (km)', 'ex. 42'], ['dplus', 'D+ (m)', 'ex. 2000'], ['temps', 'Temps', 'ex. 6h10']] as const).map(([cle, nom, ex]) => (
                  <label key={cle} className="block text-xs font-semibold text-indigo">{nom}
                    <input className={`${inputCls} mt-1`} inputMode={cle === 'temps' ? 'text' : 'decimal'} placeholder={ex} value={reference[cle]}
                      required={Boolean(refMin) && cle === 'km'} onChange={(e) => setReference((r) => ({ ...r, [cle]: e.target.value }))} />
                  </label>
                ))}
              </div>
              <p className={aideCls}>
                {refMin
                  ? `Un ultra, ou une course visée en plus de 10 h, se prépare après une course plus courte déjà terminée : elle doit valoir au moins ${refMin} km-effort (km + D+/100), la moitié de celle-ci. Elle n’est pas gardée.`
                  : 'Elle te place dans une de ces bandes, ramenée à la taille de ta course ; elle n’est pas gardée.'}
              </p>
            </details>
          )}
          {placement && !route && (
            <p role="status" className="bg-sand rounded-r-xl border-l-4 border-teal px-4 py-3 mt-2 text-[0.8125rem] text-indigo leading-relaxed">{placement}</p>
          )}
          <p className={aideCls}>
            {infoRoute ? `Son chrono visé sur ${infoRoute.court} : il fixe l’allure de ses séances spécifiques. Écris-le en heures et minutes (${infoRoute.exemple}).${chronoEstime ? ` Laissé vide, l’estimation d’après sa vitesse critique (${chronoEstime}) le remplace.` : ''}`
              : <>
                {textes.tempsCible}
                {c.format && config.temps_max_par_format?.[c.format] !== undefined && ` Sur ce format, le temps cible ne peut pas dépasser ${config.temps_max_par_format[c.format]}h.`}
              </>}
          </p>
        </div>
      </Section>

      {!court && <Section numero={numero('toi')} titre="Toi">
        <div className="grid sm:grid-cols-2 gap-6">
          <div>
            <label className={labelCls} htmlFor="nom">Nom / prénom</label>
            <input id="nom" className={inputCls} required value={c.nom} onChange={(e) => maj('nom')(e.target.value)} autoComplete="name" />
          </div>
          {!coach && (
            <div>
              <label className={labelCls} htmlFor="email">E-mail</label>
              <input id="email" type="email" className={inputCls} required value={c.email} onChange={(e) => maj('email')(e.target.value)} autoComplete="email" />
              {/* P3-f (décision coach du 07/11/2026). */}
              <p className={aideCls}>
                Tu y reçois ton accès à l’app et ton invitation Nolio, où arrivent tes séances. Ce que nous gardons :{' '}
                <a href="/confidentialite" target="_blank" rel="noopener" className="underline underline-offset-2">politique de confidentialité</a>.
              </p>
              <label className="flex gap-3 items-start mt-3 cursor-pointer">
                <input type="checkbox" checked={autreNolio} onChange={(e) => setAutreNolio(e.target.checked)} className="mt-1 accent-teal" />
                <span className="text-sm text-indigo/80">J’ai déjà un compte Nolio avec une autre adresse.</span>
              </label>
              {autreNolio && (
                <div className="mt-2">
                  <label className={labelCls} htmlFor="nolio_email">Adresse de ton compte Nolio</label>
                  <input id="nolio_email" type="email" className={inputCls} value={nolioEmail}
                    onChange={(e) => setNolioEmail(e.target.value)} autoComplete="off" />
                </div>
              )}
              <label className="flex gap-3 items-start mt-3 cursor-pointer">
                <input type="checkbox" checked={rappel} onChange={(e) => setRappel(e.target.checked)} className="mt-1 accent-teal" />
                <span className="text-sm text-indigo/80">
                  Envoie-moi un rappel si je ne termine pas mon questionnaire.{' '}
                  <span className="text-indigo/60">Un seul e-mail, le lendemain. Tes réponses restent sur ton appareil.</span>
                </span>
              </label>
            </div>
          )}
        </div>
      </Section>}

      {!chargeDejaLue && <Section numero={numero('niveau')} titre={court ? (demande ? 'Ta charge du moment' : 'Sa charge du moment') : CRITERES_BRANCHES ? TITRE_SECTION_CRITERES : 'Ton niveau'}>
        {!court && CRITERES_BRANCHES && <CriteresEntree c={c} maj={maj} route={route} />}
        {!court && !CRITERES_BRANCHES && (
          <>
            <p className={aideCls}>{textes.niveau.aide}</p>
            <div className="space-y-3">
              {textes.niveau.options.map((o) => (
                <Choix key={o.valeur} nom="niveau" valeur={o.valeur} courant={c.niveau} onChange={maj('niveau')}
                  titre={o.titre} description={o.description} detail={coach ? undefined : o.formats} />
              ))}
            </div>
            <p className={aideCls}>{textes.niveau.sousLesCases}</p>
          </>
        )}
        <div>
          <p className="font-bold text-indigo mb-2">{textes.charge.titre}</p>
          <p className="text-sm text-indigo/60 leading-relaxed mb-4">{textes.charge.aide}</p>
          <div className="grid sm:grid-cols-2 gap-6">
            <div>
              <label className={labelCls} htmlFor="volume">{textes.charge.volume}</label>
              <input id="volume" className={inputCls} required placeholder="ex. 4h ou 4h30" value={c.volume_hebdo_actuel} onChange={(e) => maj('volume_hebdo_actuel')(e.target.value)} />
            </div>
            <div>
              <label className={labelCls} htmlFor="sortie_longue">{textes.charge.sortieLongue}</label>
              <input id="sortie_longue" className={inputCls} required placeholder="ex. 1h30 ou 90min" value={c.sortie_longue_actuelle} onChange={(e) => maj('sortie_longue_actuelle')(e.target.value)} />
            </div>
          </div>
          {noteCharge && (
            <p role="status" className="bg-sand rounded-r-xl border-l-4 border-teal px-4 py-3 mt-2 text-[0.8125rem] text-indigo leading-relaxed">{noteCharge}</p>
          )}
          {alerteSl && (
            <p role="status" className="bg-sand rounded-r-xl border-l-4 border-teal px-4 py-3 mt-2 text-[0.8125rem] text-indigo leading-relaxed">{alerteSl}</p>
          )}
        </div>
      </Section>}

      {!coach && <Section numero={numero('formule')} titre="Ta formule">
        <fieldset>
          <legend className={labelCls}>Durée du plan</legend>
          {durees.length ? (
            <div className="space-y-2.5">
              {durees.map((d) => (
                <label key={d} className={clsx('flex items-center justify-between gap-3 px-4 py-3 rounded-xl border cursor-pointer',
                  c.duree_mois === String(d) ? 'border-teal bg-teal/5' : 'border-indigo/15')}>
                  <span className="flex items-center gap-3">
                    <input type="radio" name="duree_mois" value={String(d)} checked={c.duree_mois === String(d)} required
                      onChange={() => maj('duree_mois')(String(d))} className="accent-teal" />
                    <span>
                      <span className="block text-indigo font-semibold">{d} mois — {config.prix_eur_par_mois[String(d)]} €</span>
                      {quandFormule(d) && <span className="block text-[0.8125rem] text-[#5E5C78]">{quandFormule(d)}</span>}
                    </span>
                  </span>
                  {d === conseillee && <span className="text-xs font-semibold text-teal">conseillée</span>}
                </label>
              ))}
              {/* Plus de formule rejointe en route (doctrine du 21/11/2026). TEXTE : BROUILLON. */}
              <p className={aideCls}>Seules les formules qui tiennent avant ta course sont proposées. Plus ta course est loin, plus ton plan commence tard : il démarre toujours à sa date, en entier.</p>
            </div>
          ) : (
            <p className="text-sm text-indigo/70 leading-relaxed">
              {tropProche ? MESSAGE_COURSE_TROP_PROCHE
                : tempsMinimum ? tempsMinimum
                : !c.format ? 'Indique d’abord la distance de ta course, plus haut.'
                : !formatOuvert(c, config, coach) ? 'Aucune durée : ce format n’est pas ouvert à ton niveau.'
                  : 'Aucune durée ne prépare une course visée en ce temps : vérifie ton temps visé.'}
            </p>
          )}
        </fieldset>
      </Section>}

      {!court && !route && <Section numero={numero('terrain')} titre="Ton terrain d’entraînement">
        {/* La côte en minutes (décision du coach du 23/11/2026, entrée 188), à la place des quatre cases : toujours un nombre, sans
            « pas de côte » (24/11/2026) ; une réponse sous 1 min vaut 1 min (lib/cote.ts), elle n'est pas refusée. Un champ de texte (26/11/2026) : un champ numérique vidait « 1min30 » sans rien dire. */}
        <div role="group" aria-labelledby="cote-titre">
          <p id="cote-titre" className="font-bold text-indigo mb-3 leading-relaxed">{textes.cote.question}</p>
          <div className="flex items-center gap-2">
            <input type="text" id="cote" inputMode="text" placeholder="3'30" aria-labelledby="cote-titre" aria-describedby="cote-aide"
              className={clsx(inputCls, '!w-28')} required value={c.cote_min} onChange={(e) => maj('cote_min')(e.target.value)} onBlur={() => setCoteQuittee(true)}
              ref={(el) => el?.setCustomValidity(c.cote_min.trim() && lireCoteSaisie(c.cote_min) === null ? textes.cote.illisible : '')} />
            <span className="text-indigo">{textes.cote.unite}</span>
          </div>
          {(coteQuittee || tente) && c.cote_min.trim() && lireCoteSaisie(c.cote_min) === null && <p role="alert" className="mt-2 text-sm text-[#8A5E10]">{textes.cote.illisible}</p>}
          <p id="cote-aide" className={aideCls}>{textes.cote.aide}</p>
        </div>
        {/* Le tapis qui monte (FT3-1, décision coach du 01/11/2026) : facultatif, posé à tous (23/11/2026), plus seulement avec une
            côte de moins de 5 min. */}
        <div className="mt-5">
          <p className="font-bold text-indigo mb-3">{textes.cote.tapis}</p>
          <div className="flex gap-3">
            {['non', 'oui'].map((v) => (
              <label key={v} className={clsx('flex items-center gap-2 px-5 py-2.5 rounded-xl border cursor-pointer',
                c.tapis === v ? 'border-teal bg-teal/5' : 'border-indigo/15')}>
                <input type="radio" name="tapis" value={v} checked={c.tapis === v} onChange={() => maj('tapis')(v)} className="accent-teal" />
                <span className="text-indigo capitalize">{v}</span>
              </label>
            ))}
          </div>
        </div>
      </Section>}

      {/* « Ta semaine » (« Ta disponibilité » jusqu'au 07/11/2026, P2) ; les séances et le jour de la sortie longue en
          boutons (P5), comme les jours. */}
      {!court && <Section numero={numero('semaine')} titre="Ta semaine">
        <p className={aideCls}>{textes.disponibilite.aide}</p>
        <div role="group" aria-labelledby="jours-titre">
          <span id="jours-titre" className={labelCls}>Jours disponibles pour t’entraîner</span>
          <div className="flex flex-wrap gap-2">
            {config.jours.map((j) => (
              <button type="button" key={j} onClick={() => basculerJour(j)} aria-pressed={c.jours_disponibles.includes(j)}
                className={boutonJourCls(c.jours_disponibles.includes(j))}>
                {NOMS_JOURS[j]}
              </button>
            ))}
          </div>
        </div>
        <div role="group" aria-labelledby="freq-titre">
          <span id="freq-titre" className={labelCls}>{coach && !demande ? textes.disponibilite.seancesDuCoach : textes.disponibilite.seances}</span>
          {valeursFreq.length ? (
            <div className="flex flex-wrap gap-2">
              {valeursFreq.map((v) => (
                <button type="button" key={v} onClick={() => maj('freq_hebdo')(v)} aria-pressed={c.freq_hebdo === v}
                  className={boutonJourCls(c.freq_hebdo === v)}>
                  {v}
                </button>
              ))}
            </div>
          ) : joursCoches.length < freqMin && (
            <p className="text-sm text-indigo/60">Coche au moins {freqMin} jours.</p>
          )}
          {plancher?.note && <p className={aideCls}>{plancher.note}</p>}
        </div>
        {joursCoches.length > 0 && (
          <div role="group" aria-labelledby="jour-sl-titre">
            <span id="jour-sl-titre" className={labelCls}>Jour de la sortie longue</span>
            <div className="flex flex-wrap gap-2">
              {joursCoches.map((j) => (
                <button type="button" key={j} onClick={() => maj('jour_sl')(j)} aria-pressed={c.jour_sl === j}
                  className={boutonJourCls(c.jour_sl === j)}>
                  {NOMS_JOURS[j]}
                </button>
              ))}
            </div>
          </div>
        )}
      </Section>}

      {/* La blessure en cours (décision coach du 19/10/2026) : gardée pour les plans achetés (le garde-fou d'O1 et des
          CGV), retirée du coaching individualisé, où le coach connaît son athlète et où rien n'était transmis. */}
      {!coach && <Section numero={numero('avant')} titre="Avant de commencer">
        {(['blessure', 'coeur'] as const).map((q) => (
          <div key={q}>
            <p className="font-bold text-indigo mb-3">{textes.sante[q]}</p>
            <div className="flex gap-3">
              {['non', 'oui'].map((v) => (
                <label key={v} className={clsx('flex items-center gap-2 px-5 py-2.5 rounded-xl border cursor-pointer',
                  c[q] === v ? 'border-teal bg-teal/5' : 'border-indigo/15')}>
                  <input type="radio" name={q} value={v} checked={c[q] === v} required onChange={() => maj(q)(v)} className="accent-teal" />
                  <span className="text-indigo capitalize">{v}</span>
                </label>
              ))}
            </div>
          </div>
        ))}
        {/* « Oui » arrête l'achat (décision coach du 20/10/2026) : une préparation automatique ne convient pas à une blessure
            en cours (O1, CGV) ; l'athlète est orienté vers un professionnel de santé, et vers le coaching des kinés du sport. La
            réponse ne quitte toujours pas la page. */}
        {c.blessure === 'oui' && (
          <div role="alert" className="rounded-r-xl border-l-4 border-teal bg-sand p-4 space-y-3 text-[0.875rem] text-indigo leading-relaxed">
            <p>
              Avec une douleur ou une blessure en cours, une préparation standard n’est pas adaptée. Fais d’abord le point
              avec un professionnel de santé (médecin, kinésithérapeute).
            </p>
            <p>Si tu veux être accompagné pour reprendre, nos coachs sont kinés du sport :</p>
            <a href="/#contact" className="inline-flex items-center min-h-11 font-bold text-teal">Parle-nous de ton projet ›</a>
          </div>
        )}
        {/* Le dépistage cardiaque (P4, 30/10/2026) : un avertissement, l'achat reste possible. Un dépistage et une
            éducation en ligne avant la course ont réduit de 64 % les incidents graves (SAFER VIII, 153 208 partants). */}
        {c.coeur === 'oui' && (
          <p role="status" className="rounded-r-xl border-l-4 border-teal bg-sand p-4 text-[0.875rem] text-indigo leading-relaxed">
            {textes.sante.conseilCoeur}
          </p>
        )}
      </Section>}

      {refus && (
        <p role="alert" className="bg-white rounded-r-xl border-l-4 border-red-400 p-4 text-[0.875rem] text-indigo leading-relaxed">{refus}</p>
      )}
      <div className="flex flex-col items-end gap-2">
        {/* Le bouton reste actif quand « Ta semaine » est incomplète (P5) : au clic, ce qui manque se dit dessous, sur le
            modèle du récapitulatif ; les autres champs gardent leur contrôle natif. */}
        <button type="submit" className={boutonCls} onClick={() => setTente(true)}
          disabled={(court && joursCoches.length === 0) || envoi || (!coach && c.blessure === 'oui') || tropProche}>
          {envoi ? 'Vérification…' : 'Vérifier mes réponses →'}
        </button>
        {tente && manqueSemaine.length > 0 && (
          <p role="alert" className="text-[0.8125rem] text-[#4A4866] text-right">Pour continuer, {manqueSemaine.join(', puis ')}.</p>
        )}
      </div>
    </form>
  );
}
