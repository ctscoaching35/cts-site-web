/**
 * « Tes zones » (cadrage de l'app §7.1, décisions coach Z1 à Z9 des 07 et 08/10/2026) : le profil de
 * l'athlète (FC au seuil 1, vitesse critique et D′, FC au seuil 2) et les calculs qui en tirent les
 * repères des séances. La règle (quelles séances, quels écarts, quels %) vient du moteur, dans le plan
 * (Jour.reperes, Plan.zones) : ici, seulement l'arithmétique. LE RPE PRIME.
 */
import type { CleTest, LigneZone, Plan, Recoupement, Reperes, SpecAllure, SpecFc, Zones } from './plan';

export type Profil = {
  fc_seuil1: number | null;
  fc_seuil1_le: string | null;
  vc_ms: number | null;
  d_prime_m: number | null;
  vc_le: string | null;
  fc_seuil2: number | null;
  fc_seuil2_le: string | null;
  // L'allure du palier du test de la parole, en m/s (moteur 8.320).
  v_seuil1_ms: number | null;
};

export const PROFIL_VIDE: Profil = {
  fc_seuil1: null, fc_seuil1_le: null, vc_ms: null, d_prime_m: null, vc_le: null, fc_seuil2: null, fc_seuil2_le: null,
  v_seuil1_ms: null,
};

const valeur = (ref: 'seuil1' | 'seuil2', p: Profil) => (ref === 'seuil1' ? p.fc_seuil1 : p.fc_seuil2);

// « FC sous 147 », « FC de 152 à 157 » ; null si une référence manque : la séance reste au RPE seul.
export function texteFc(spec: SpecFc | null | undefined, p: Profil): string | null {
  if (!spec) return null;
  const borne = (b?: [ 'seuil1' | 'seuil2', number ]) => {
    if (!b) return undefined;
    const v = valeur(b[0], p);
    return v === null ? null : v + b[1];
  };
  const bas = borne(spec.bas);
  const haut = borne(spec.haut);
  if (bas === null || haut === null) return null;
  if (bas !== undefined && haut !== undefined) return `FC de ${bas} à ${haut}`;
  if (haut !== undefined) return `FC sous ${haut}`;
  if (bas !== undefined) return `FC au-dessus de ${bas}`;
  return null;
}

// Une allure au kilomètre, « 4:05 ».
export function allure(vitesse_ms: number) {
  const s = Math.round(1000 / vitesse_ms);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// « 4:13 à 4:05/km » : du plus lent au plus rapide ; decalage : les points de VC du seuil 1 recoupé.
export function texteAllure(spec: SpecAllure | null | undefined, p: Profil, decalage = 0): string | null {
  if (!spec || p.vc_ms === null) return null;
  const [lent, rapide] = [allure((p.vc_ms * (spec[0] + decalage)) / 100), allure((p.vc_ms * (spec[1] + decalage)) / 100)];
  return lent === rapide ? `${lent}/km` : `${lent} à ${rapide}/km`;
}

// LE SEUIL 1 RECOUPÉ (moteur 8.320, décision coach du 13/10/2026) : l'allure du palier du test de la parole
// rapportée à la VC, située par la règle du moteur, à l'identique du calculateur en ligne. Le décalage (en
// points de VC) que suivent les allures de récupération, d'endurance, de seuil 1 et le bas du tempo. null sans
// VC, ou dans un plan produit avant 8.320 (pas de règle : rien n'est décalé).
export type Situation = { decalage: number; statut: 'estime' | 'concorde' | 'possible' | 'verifie'; part: number | null };
export function situerSeuil1(p: Profil, r: Recoupement | undefined): Situation | null {
  if (!r || p.vc_ms === null) return null;
  if (p.v_seuil1_ms === null) return { decalage: 0, statut: 'estime', part: null };
  const part = p.v_seuil1_ms / p.vc_ms;
  const retenu = part >= r.retenu[0] / 100 && part < r.retenu[1] / 100;
  const statut = part >= r.concorde[0] / 100 && part <= r.concorde[1] / 100 ? 'concorde' : retenu ? 'possible' : 'verifie';
  const s1 = retenu ? part : r.centre / 100;
  return { decalage: Math.max(r.decalage[0], Math.min(r.decalage[1], s1 * 100 - r.centre)), statut, part };
}
export const decalageSeuil1 = (p: Profil, zones: Pick<Zones, 'recoupement'> | null | undefined) =>
  situerSeuil1(p, zones?.recoupement)?.decalage ?? 0;

// La phrase du recoupement, comme le calculateur : la situation, puis la phrase de transparence.
export function texteRecoupement(p: Profil, zones: Pick<Zones, 'recoupement'> | null | undefined): string | null {
  const r = zones?.recoupement;
  const s = situerSeuil1(p, r);
  if (!r || !s || p.vc_ms === null) return null;
  const situation = r.textes[s.statut]
    .replace('{pct}', `${Math.round((s.part ?? 0) * 100)} %`)
    .replace('{kmh_bas}', kmh((p.vc_ms * r.concorde[0]) / 100))
    .replace('{kmh_haut}', kmh((p.vc_ms * r.concorde[1]) / 100));
  return `${situation} ${r.textes.transparence}`;
}

// L'allure d'une ligne du tableau des zones : « Plus lent que 7:01/km » (récupération), une plage décalée selon
// ce qui suit le seuil 1 ; le tempo disparaît quand le seuil 1 décalé atteint son haut (comme le calculateur).
export function texteAllureLigne(l: LigneZone | undefined, p: Profil, decalage = 0): string | null {
  if (!l || p.vc_ms === null) return null;
  if (l.allure_sous_vc !== undefined) {
    const sous = l.allure_sous_vc + (l.allure_decalee ? decalage : 0);
    return `Plus lent que ${allure((p.vc_ms * sous) / 100)}/km`;
  }
  if (l.allure_sur_vc !== undefined) return `Plus vite que ${allure((p.vc_ms * l.allure_sur_vc) / 100)}/km`;
  if (!l.allure_vc) return null;
  if (l.allure_decalee === 'bas') {
    const bas = l.allure_vc[0] + decalage;
    return bas < l.allure_vc[1] - 0.5 ? texteAllure([bas, l.allure_vc[1]], p) : null;
  }
  return texteAllure(l.allure_vc, p, l.allure_decalee === 'tout' ? decalage : 0);
}

export const kmh = (vitesse_ms: number) => (vitesse_ms * 3.6).toFixed(1).replace('.', ',');

// Les repères d'une séance, en une ligne : « FC sous 147 », « 4:13 à 4:05/km sur le plat » ; decalage : celui du
// seuil 1 recoupé, pour une allure qui le suit.
export function texteReperes(r: Reperes | null | undefined, p: Profil, decalage = 0): string | null {
  if (!r) return null;
  const fc = texteFc(r.fc, p);
  const a = r.allure_vc ? texteAllure(r.allure_vc, p, r.allure_decalee === 'tout' ? decalage : 0) : null;
  const morceaux = [
    fc && r.fc_precision ? `${fc} ${r.fc_precision}` : fc,
    a ? `${a} sur le plat` : null,
  ];
  const ligne = morceaux.filter(Boolean).join(' · ');
  return ligne || null;
}

export const testFait = (cle: CleTest, p: Profil) =>
  cle === 'parole' ? p.fc_seuil1 !== null : cle === 'vitesse_critique' ? p.vc_ms !== null : p.fc_seuil2 !== null;

// Les tests que « Tes zones » propose : ceux du plan, et la FC au seuil 2 dès que la vitesse critique l'est, même quand
// le plan n'a pas de séance de fractions sur le plat où écrire sa mesure (décision coach du 20/10/2026, « ouverte pour
// tous ») : une valeur mesurée hors du plan règle aussi les zones et les séances.
// Pas en route (décision coach du 01/11/2026) : ses séances se pilotent à l'allure, la FC au seuil 2 n'y change rien.
export const testsProposes = (zones: Zones): CleTest[] =>
  zones.tests_disponibles.includes('vitesse_critique') && !zones.tests_disponibles.includes('fc_seuil2')
    && zones.fc_seuil2_hors_plan !== false
    ? [...zones.tests_disponibles, 'fc_seuil2'] : zones.tests_disponibles;
// La FC au seuil 2 proposée hors du plan : il n'écrit pas sa séance de mesure.
export const fcSeuil2HorsPlan = (zones: Zones) => !zones.tests_disponibles.includes('fc_seuil2') && testsProposes(zones).includes('fc_seuil2');
// Deux voix (24/11/2026) : la voix neutre pour un acheteur, la voix du coach (« je ») pour un coaché.
export const QUAND_FC_SEUIL2_HORS_PLAN = 'Ta préparation n’a pas de séance sur le plat où le placer : fais-le toi-même, sur du plat, '
  + 'à la place d’une séance de seuil 2, hors des deux dernières semaines avant ta course.';
export const QUAND_FC_SEUIL2_HORS_PLAN_COACHE = 'Je n’ai pas de séance sur le plat où le placer : fais-le toi-même, sur du plat, '
  + 'à la place d’une séance de seuil 2, hors des deux dernières semaines avant ta course.';

// Les tests que l'athlète peut faire maintenant : la FC au seuil 2 attend la vitesse critique (Z5).
export const testOuvert = (cle: CleTest, zones: Zones, p: Profil) =>
  testsProposes(zones).includes(cle) && (cle !== 'fc_seuil2' || p.vc_ms !== null);

// Les valeurs qui remplissent les phrases « Ce que ça change » du moteur. La plage du seuil 1 est lue dans le
// tableau des zones du plan (D3) : de S1 − 5 à S1 + 5 depuis le 13/10/2026 (décision coach), de S1 à S1 + 5 dans
// un plan produit avant ; chaque plan reste d'accord avec les repères de ses séances.
export function valeursChange(p: Profil, zones?: Pick<Zones, 'tableau'> | null): Record<string, string> | null {
  const v: Record<string, string> = {};
  if (p.fc_seuil1 !== null) {
    const s1 = zones?.tableau.lignes.find((l) => l.fc?.bas?.[0] === 'seuil1' && l.fc?.haut?.[0] === 'seuil1')?.fc;
    v.fc_ef_haut = String(p.fc_seuil1 - 5);
    v.fc_s1_bas = String(p.fc_seuil1 + (s1?.bas?.[1] ?? -5));
    v.fc_s1_haut = String(p.fc_seuil1 + (s1?.haut?.[1] ?? 5));
  }
  if (p.fc_seuil2 !== null) {
    v.fc_s2_bas = String(p.fc_seuil2 - 5);
    v.fc_s2_haut = String(p.fc_seuil2);
    if (p.fc_seuil1 !== null) {
      v.fc_tempo_bas = String(p.fc_seuil1 + 5);
      v.fc_tempo_haut = String(p.fc_seuil2 - 5);
    }
  }
  if (p.vc_ms !== null) v.allure_exemple = texteAllure([95, 98], p) ?? '';
  return v;
}

// Une phrase du moteur aux valeurs de l'athlète ; null s'il en manque une.
export function remplir(modele: string, valeurs: Record<string, string>) {
  let complet = true;
  const texte = modele.replace(/\{(\w+)\}/g, (_, cle: string) => {
    if (!(cle in valeurs)) complet = false;
    return valeurs[cle] ?? '';
  });
  return complet ? texte : null;
}

// La prochaine séance qui peut servir de test (Z1) : à partir d'aujourd'hui, tant que la valeur manque.
export function prochaineSeanceTest(plan: Plan, cle: CleTest, aPartirDe: string) {
  for (const s of plan.semaines)
    for (const j of s.jours)
      if (j.reperes?.test?.cle === cle && j.date_iso && j.date_iso >= aPartirDe) return j.id;
  return null;
}

// ─── La vitesse critique (Z4) ──────────────────────────────────────────────
// Deux efforts maximaux : CS = (d2 − d1) / (t2 − t1), D′ = d1 − CS·t1 (Galbraith et al., 2014).
export type Effort = { distance_m: number; duree_s: number };

const enMinutes = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;

export function vitesseCritique(a: Effort, b: Effort): { vc_ms: number; d_prime_m: number } | { erreur: string } {
  const [court, long] = a.duree_s <= b.duree_s ? [a, b] : [b, a];
  // Chaque refus dit ce qui a été compris et quoi vérifier.
  const lu = `Compris : ${Math.round(court.distance_m)} m en ${enMinutes(court.duree_s)}, puis ${Math.round(long.distance_m)} m en ${enMinutes(long.duree_s)}.`;
  if ([court, long].some((e) => e.duree_s < 120 || e.duree_s > 900))
    return { erreur: `${lu} Chaque effort doit durer de 2 à 15 minutes.` };
  if (long.duree_s - court.duree_s < 300) return { erreur: `${lu} Il faut au moins 5 minutes de différence entre les deux efforts.` };
  const vc_ms = (long.distance_m - court.distance_m) / (long.duree_s - court.duree_s);
  const d_prime_m = court.distance_m - vc_ms * court.duree_s;
  // Sans écart, rien ne se calcule (30/12/2026, décision coach : plus de seuil de 3 % ni de bornes qui refusent, ils
  // bloquaient des tests vrais ; D′ hors de 20 à 600 m donne un avertissement, avertissementVc).
  if (!(d_prime_m >= 1))
    return { erreur: `${lu} Ton effort court n’est pas plus rapide que le long : vérifie tes deux distances, ou refais le test.` };
  if (vc_ms < 2 || vc_ms > 7)
    return { erreur: `${lu} La vitesse obtenue n’est pas possible : vérifie tes deux distances (en mètres).` };
  return { vc_ms, d_prime_m };
}

// Un test accepté mais inhabituel : la phrase sous la vitesse critique, chez l'athlète ; null sinon.
export function avertissementVc(d_prime_m: number | null | undefined): string | null {
  if (d_prime_m == null || (d_prime_m >= 20 && d_prime_m <= 600)) return null;
  return d_prime_m < 20
    ? 'Tes deux efforts sont très proches en allure : l’un d’eux n’a peut-être pas été couru à fond, et ta vitesse critique est moins sûre. Tu peux refaire le test.'
    : 'Tes deux efforts sont très éloignés en allure : l’un d’eux n’a peut-être pas été couru à fond, et ta vitesse critique est moins sûre. Tu peux refaire le test.';
}

// LE TEST SAISI PAR LE COACH (décision coach du 07/11/2026 : « Je devrais pouvoir rentrer le test avec n'importe quelle
// valeur ») : seul ce qui ne se calcule pas est refusé — une durée ou une distance illisible, deux durées égales, un
// effort court qui n'est pas plus rapide que le long (D′ ≤ 0, au mètre près : elle s'enregistre au mètre), ou un effort
// long pas plus loin que le court (VC ≤ 0).
// Le reste s'enregistre ; une ligne d'avertissement dit quand le test sort des bornes de vitesseCritique, que gardent la
// saisie de l'athlète dans son app et la lecture automatique dans Nolio (lib/app/tests.ts). Une seule ligne, la cause la
// plus probable d'abord. Textes à valider par le coach (CTS_TEXTES_A_VALIDER.md, L).
export function vitesseCritiqueCoach(a: Effort, b: Effort):
  { vc_ms: number; d_prime_m: number; avertissement: string | null } | { erreur: string } {
  const lisible = (e: Effort) => Number.isFinite(e.duree_s) && e.duree_s > 0 && Number.isFinite(e.distance_m) && e.distance_m > 0;
  if (!lisible(a) || !lisible(b)) return { erreur: 'Entre la durée (12 ou 12:00) et la distance (3150 m ou 3,15 km) de chaque effort.' };
  if (a.duree_s === b.duree_s) return { erreur: 'Les deux efforts ont la même durée : la vitesse critique ne se calcule pas.' };
  const [court, long] = a.duree_s < b.duree_s ? [a, b] : [b, a];
  const vc_ms = (long.distance_m - court.distance_m) / (long.duree_s - court.duree_s);
  const d_prime_m = court.distance_m - vc_ms * court.duree_s;
  if (!(d_prime_m >= 0.5) || !(vc_ms > 0))
    return { erreur: 'L’effort court n’est pas plus rapide que le long : la vitesse critique ne se calcule pas. Vérifie les deux distances.' };
  const leCourt = court.duree_s === 180 ? 'Le 3 min' : 'L’effort court';
  const leLong = long.duree_s === 720 ? 'Le 12 min' : 'L’effort long';
  const avertissement = [court, long].some((e) => e.duree_s < 120 || e.duree_s > 900) || long.duree_s - court.duree_s < 300
    ? 'Les durées sortent du protocole (2 à 15 min, au moins 5 min d’écart) : la vitesse critique est moins sûre.'
    : vc_ms < 2 || vc_ms > 7
      ? 'La vitesse critique sort des valeurs habituelles : vérifie les deux distances.'
      : court.distance_m / court.duree_s < 1.03 * (long.distance_m / long.duree_s) || d_prime_m < 20
        ? `${leCourt} ne semble pas couru à fond : la vitesse critique peut être un peu haute et le profil « plutôt endurant » exagéré.`
        : d_prime_m > 600
          ? `${leLong} ne semble pas couru à fond : la vitesse critique peut être un peu basse et le profil « plutôt rapide » exagéré.`
          : null;
  return { vc_ms, d_prime_m, avertissement };
}

// La règle du moteur (SEUIL1_COHERENT, 17/11/2026, reprise le 21/12/2026) : la FC au seuil 1 est entre 85 et 93 % de celle du
// seuil 2, sinon l'un des deux tests est à revoir. La même dans le profil gratuit et dans « Tes tests ».
export const MESSAGE_SEUILS = 'Ta FC au seuil 1 doit représenter entre 85 et 93 % de ta FC au seuil 2 : l’un de tes deux tests est à revoir.';
export const seuilsIncoherents = (fc1: number | null | undefined, fc2: number | null | undefined): boolean =>
  fc1 != null && fc2 != null && (fc1 < fc2 * 0.85 || fc1 > fc2 * 0.93);

// « 12 », « 12:00 », « 11:42 » -> secondes ; « 3150 », « 3,15 » (km) -> mètres.
// Toutes les façons courantes d'écrire sont acceptées (30/12/2026 : des tests refusés pour « 3min » et « 700m ») :
// « 10 », « 10:00 », « 10 min », « 3 min 30 », « 3m30 », « 3'30" », « 3.30 », « 180 s ». « 1000 » ne l'est pas : on ne
// sait pas si c'est 10:00 ou mille secondes.
export function lireDuree(texte: string): number | null {
  const net = texte.trim().toLowerCase().replace(/\s*\/\s*km$/, '').replace(/[’′]/g, "'").replace(/[”″]|''/g, '"');
  // « 0:10:00 », comme une montre l'affiche : les heures à zéro ne comptent pas.
  const montre = /^0{1,2}[:h](\d{2})[:'](\d{2})$/.exec(net);
  if (montre) return Number(montre[2]) < 60 ? Number(montre[1]) * 60 + Number(montre[2]) : null;
  const secondes = /^(\d{2,3})\s*(s|sec|secondes?)$/.exec(net);
  if (secondes) return Number(secondes[1]);
  const m = /^(\d{1,2})(?:\s*(?:minutes?|min|mn|m|'|:|h)\s*(?:(\d{1,2})\s*(?:secondes?|sec|s|")?)?|[.,](\d{2}))?$/.exec(net);
  if (!m) return null;
  const s = Number(m[2] ?? m[3] ?? 0);
  return s < 60 ? Number(m[1]) * 60 + s : null;
}

// « 152 », « 152 bpm », « 152,4 » -> battements par minute, de 80 à 220 ; null si illisible ou hors de ces bornes.
export function lireFc(texte: string): number | null {
  const m = /^(\d{2,3}(?:[.,]\d+)?)\s*(?:bpm|puls(?:ations?)?)?$/i.exec(texte.trim());
  const fc = m ? Math.round(Number(m[1].replace(',', '.'))) : NaN;
  return fc >= 80 && fc <= 220 ? fc : null;
}
// Le refus d'une FC dit de quel test il s'agit et ce qui a été tapé.
export const refusFc = (test: string, tape: string) =>
  `${test} : ${tape.trim() ? `« ${tape.trim()} » ne va pas` : 'ta FC manque'}. Écris ta FC en battements par minute, entre 80 et 220, par exemple 152.`;
// Les deux seuils qui ne collent pas : avec les chiffres, pour voir lequel revoir.
export const messageSeuils = (fc2: number) =>
  `${MESSAGE_SEUILS} Avec ${fc2} au seuil 2, ton seuil 1 devrait être entre ${Math.ceil(fc2 * 0.85)} et ${Math.floor(fc2 * 0.93)}.`;

// « 700 », « 700 m », « 2 km », « 3,15 » : sans unité, sous 50 on lit des kilomètres.
export function lireDistance(texte: string): number | null {
  const m = /^(\d+(?:\.\d+)?)(k|kms?|kilomètres?|kilometres?|m|mètres?|metres?)?$/.exec(texte.replace(/\s/g, '').replace(',', '.').toLowerCase());
  const n = m ? Number(m[1]) : NaN;
  if (!(n > 0)) return null;
  return Math.round(m![2]?.startsWith('k') || (!m![2] && n < 50) ? n * 1000 : n);
}

// La case d'un effort qui ne se lit pas : laquelle, avec ce qui a été tapé et comment l'écrire. La durée d'abord.
function caseIllisible([t, d]: [string, string], i: number): { champ: 'duree' | 'distance'; message: string } | null {
  const pourquoi = (tape: string) => (tape.trim() ? `« ${tape.trim()} » ne se lit pas` : 'la case est vide');
  if (lireDuree(t) === null) return { champ: 'duree', message: `Durée : ${pourquoi(t)}. Écris par exemple ${i ? '12 ou 12:00' : '3 ou 3:00'}.` };
  if (lireDistance(d) === null) return { champ: 'distance', message: `Distance : ${pourquoi(d)}. Écris la distance en mètres, par exemple ${i ? '3150' : '950'}.` };
  return null;
}

// Les deux efforts d'une saisie, ou la case qui ne se lit pas, nommée avec son effort (ce que répond le serveur).
export function lireEfforts(champs: [string, string][], noms = ['Effort 1', 'Effort 2']): [Effort, Effort] | { erreur: string } {
  const lus: Effort[] = [];
  for (const [i, c] of champs.entries()) {
    const refus = caseIllisible(c, i);
    if (refus) return { erreur: `${noms[i]}, ${refus.message[0].toLowerCase()}${refus.message.slice(1)}` };
    lus.push({ duree_s: lireDuree(c[0])!, distance_m: lireDistance(c[1])! });
  }
  return lus as [Effort, Effort];
}

// L'ÉCRAN DE SAISIE (maquette validée par le coach le 30/12/2026) : ce qui est compris sous chaque effort, et le refus
// placé là où l'athlète doit corriger.
export function relireEffort([t, d]: [string, string]): string | null {
  const duree = lireDuree(t);
  const distance = lireDistance(d);
  return duree === null || distance === null ? null : `Compris : ${distance} m en ${enMinutes(duree)}`;
}

export type RefusTest = { effort: 0 | 1; champ: 'duree' | 'distance'; message: string } | { calcul: string };
export function refusDuTest(champs: [[string, string], [string, string]]): RefusTest | null {
  for (const i of [0, 1] as const) {
    const refus = caseIllisible(champs[i], i);
    if (refus) return { effort: i, ...refus };
  }
  const [a, b] = champs.map(([t, d]) => ({ duree_s: lireDuree(t)!, distance_m: lireDistance(d)! }));
  const vc = vitesseCritique(a, b);
  // « Compris : … » est déjà écrit sous chaque effort.
  return 'erreur' in vc ? { calcul: vc.erreur.replace(/^Compris : [^.]*\. /, '') } : null;
}

// LE PROFIL DU COUREUR (CTS_NOLIO_CADRAGE.md, AP4, décision coach du 19/10/2026 : la règle du calculateur « Ton profil
// de traileur », public/calculateur.html, à l'identique). Le coefficient de Riegel : 1 + la pente de ln(vitesse) en
// fonction de ln(durée), RAMENÉ au test de référence (5:00, 12:00, 16:40) pour cette VC et cette D′ (décision coach
// du 13/10/2026) ; sous 0,90 (un repère de coach), « plutôt rapide », sinon « plutôt endurant ». Rien sans D′ : le
// profil se tire du test de vitesse critique.
export function coefficientRiegel(vc_ms: number, d_prime_m: number): number {
  const REF = [300, 720, 1000];
  const lnv = (t: number) => Math.log(vc_ms + d_prime_m / t);
  const lx = REF.reduce((a, t) => a + Math.log(t), 0) / REF.length;
  const ly = REF.reduce((a, t) => a + lnv(t), 0) / REF.length;
  const lxy = REF.reduce((a, t) => a + (Math.log(t) - lx) * (lnv(t) - ly), 0);
  const lxx = REF.reduce((a, t) => a + (Math.log(t) - lx) ** 2, 0);
  return 1 + lxy / lxx;
}

// SOUS LA v1 (relecture du 25/11/2026 ; CONTRAT_API_CTS.md du moteur, « Le profil rapide / endurant », 217 et 248) : le moteur ne lit ce profil que dans les semaines loin de la course d'un coaché dont il écrit
// la préparation, tour à tour sur son point faible et son point fort ; près d'elle, la course décide. 'ecrite' : un coaché dont le moteur écrit la préparation ; 'sans' : un acheteur, ou un coaché dont son
// coach écrit lui-même les semaines : rien n'est dit d'une préparation. Les textes : validés par le coach le 25/11/2026.
export type PreparationV1 = 'ecrite' | 'sans';
const LONGS = 'les efforts longs et soutenus';
const COURTS = 'les efforts courts et rapides';
const tourATour = (faible: string, fort: string) => `Ta préparation travaille tour à tour ton point faible, ${faible}, et ton point fort, ${fort}.`;
export function conseilsV1(rapide: boolean): { loin: string; pres: string; note: string } {
  return {
    loin: rapide ? tourATour(LONGS, COURTS) : tourATour(COURTS, LONGS),
    pres: 'C’est elle qui décide : ta préparation suit sa durée, son dénivelé, son allure.',
    note: 'Ce style oriente ta préparation ; tes sensations et ton objectif décident.',
  };
}
export const STYLE_SANS_TEST_V1 = {
  ecrite: 'Il se tire de ton test de vitesse critique : plutôt rapide ou plutôt endurant. Loin de ta course, ta préparation en tient compte.',
  sans: 'Il se tire de ton test de vitesse critique : plutôt rapide ou plutôt endurant.',
} as const;

export type ProfilCoureur = { coefficient: number; nom: string; texte: string; loin: string; pres: string; note: string };
export function profilCoureur(p: Pick<Profil, 'vc_ms' | 'd_prime_m'>): ProfilCoureur | null {
  if (p.vc_ms === null || p.d_prime_m === null || !p.d_prime_m) return null;
  const r = coefficientRiegel(p.vc_ms, p.d_prime_m);
  const rapide = r < 0.9;
  return {
    coefficient: r,
    nom: rapide ? 'Plutôt rapide' : 'Plutôt endurant',
    // Q1 (décision coach du 05/11/2026 au soir, « A ») : des mots de coureur, sans le coefficient ni son auteur ; C38 : les
    // conseils disent ce que la préparation en fait (lu tel quel, « travaille ton point faible » invitait à ajouter des
    // séances soi-même ; le moteur lit ce profil, lib/app/ecriture.ts, avecLeProfil). Validé par le coach le 05/11/2026 (1A).
    texte: rapide
      ? 'Ta vitesse baisse plus que la moyenne quand l’effort s’allonge. Ta marge de progrès est surtout en endurance : tenir plus longtemps une plus grande part de ta vitesse.'
      : 'Tu tiens bien ta vitesse quand l’effort s’allonge. Ta marge de progrès est surtout en vitesse, sur les efforts courts.',
    loin: rapide
      ? 'Ta préparation en tient compte : loin de ta course, plus d’endurance (des blocs longs juste sous ta vitesse critique, du tempo, du seuil 1, du volume), avec quelques rappels de vitesse.'
      : 'Ta préparation en tient compte : loin de ta course, plus de vitesse (des intervalles courts, des côtes courtes, des accélérations), sans lâcher ton volume d’endurance.',
    pres: 'C’est elle qui décide : sa durée, son dénivelé, son allure.',
    note: 'Ce style oriente ta préparation ; tes sensations et ton objectif décident.',
  };
}
