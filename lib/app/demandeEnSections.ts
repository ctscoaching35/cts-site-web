// Une demande de coaching en sections de textes, la même pour l'écran du coach (components/app/DemandeLue.tsx) et pour l'e-mail qu'il
// reçoit (lib/app/actionsDemandesCoaching.ts) : décision du coach du 03/12/2026, « tout doit venir dans le mail, il me faut toutes les infos »,
// téléphone et santé compris (la santé, seulement avec son accord, comme à l'écran). Pur : aucun réseau, aucune base.
import { enClair, momentsEnClair, objectifEnClair, telephoneEnClair } from './coachingRegles';
import type { Jointes, LigneDemande } from './demandesCoaching';
import { titreExperience } from './profilGratuit';
import { allure, profilCoureur } from './zones';
import { motsDuCoach } from './motsDuCoach';
import { CRITERES, estReponseCritere, titreReponse } from '../criteres';
import { listeDesPoints, pointsSaisis, POINTS_TRAIL } from './pointsTrail';

// cle : « telephone » se montre en lien à l'écran.
export type LigneTexte = { titre: string; valeur: string; cle?: 'telephone' };
export type Section = { titre: string; lignes: LigneTexte[] };

const mois = (iso: string) => new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' })
  .format(new Date(`${iso.slice(0, 10)}T12:00:00Z`)).replace(/^1 /, '1er ');

// Une ligne sans valeur ne se dit pas ; une section sans ligne non plus.
const L = (titre: string, valeur: string | null | undefined, cle?: 'telephone'): LigneTexte[] => (valeur ? [{ titre, valeur, ...(cle ? { cle } : {}) }] : []);

export function sectionsDeLaDemande(d: LigneDemande, jointes: Jointes, v9 = false): Section[] {
  const mots = motsDuCoach(v9);
  const r = d.reponses;
  const t = jointes.tests;
  const profil = t.vc ? { vc_ms: t.vc.vc_ms, d_prime_m: t.vc.d_prime_m } : null;
  const style = profil ? profilCoureur(profil) : null;
  const experience = r.experience_trail ?? jointes.experience;
  const points = pointsSaisis((c) => r[c]);
  const sections: Section[] = [
    { titre: 'Pour l’appeler', lignes: [
      ...L('Téléphone', d.telephone ? telephoneEnClair(d.telephone) : null, 'telephone'),
      ...L('Moments possibles', momentsEnClair(d.moments)),
      ...L('Un mot', r.mot),
    ] },
    { titre: 'Son objectif', lignes: [
      ...L('Course (ancienne demande)', r.objectif ? objectifEnClair(r.objectif) : null),
      // Une demande d'avant le 02/12/2026 disait ce qu'elle visait ; la nouvelle dit son chrono dans la ligne de la course.
      ...L('Ce qui est visé', r.vise ? `${enClair.vise(r.vise)}${r.vise_autre ? ` : ${r.vise_autre}` : ''}` : null),
      ...L('Glucides par heure', r.glucides_cible ? `${r.glucides_cible} g` : null),
      ...L('À court terme', r.objectif_court),
      ...L('À moyen terme', r.objectif_moyen),
      ...L('À long terme', r.objectif_long),
    ] },
    { titre: 'Son vécu', lignes: [
      ...L('Année de naissance', r.naissance ? String(r.naissance) : null),
      ...L('Court depuis', r.course_depuis ? enClair.depuis(r.course_depuis) : null),
      ...L('Expérience en trail', experience ? `${enClair.experience(experience) ?? ''}${r.experience_trail ? '' : ' (repris de son profil)'}` : null),
      ...L('Courses marquantes', r.courses_marquantes),
    ] },
    { titre: 'Sa semaine aujourd’hui', lignes: [
      ...L('Séances par semaine', r.seances ? enClair.seances(r.seances) : null),
      ...L('Volume par semaine', r.volume_hebdo_actuel),
      ...L('Plus longue sortie', r.sortie_longue_actuelle),
      // D'avant le 02/12/2026 : des heures en nombre, une sortie en texte libre.
      ...L('Heures par semaine', r.heures != null ? `${r.heures.toLocaleString('fr-FR')} h` : null),
      ...L('Plus longue sortie (ancienne réponse)', r.longue),
    ] },
    { titre: 'Son entraînement', lignes: [
      ...CRITERES.flatMap((q) => L(q.fiche, estReponseCritere(r[q.champ]) ? titreReponse(String(r[q.champ])) : null)),
      ...L('Points forts en trail', listeDesPoints(points, 'fort')),
      ...L('Points faibles en trail', listeDesPoints(points, 'faible')),
      ...(POINTS_TRAIL.every((p) => !r[p.champ]) && !estReponseCritere(r.critere_intensite) ? L('Réponses', 'Demande d’avant : pas de question sur son entraînement.') : []),
    ] },
    { titre: 'Son terrain', lignes: [
      ...L('À portée', r.terrain?.length ? r.terrain.map((x) => enClair.terrain(x, d.envoyee_le)).join(', ') : null),
      ...L('Plus longue côte', enClair.cote(r.cote_min)),
      ...L(mots.demandes.dplusPossible, r.dplus_pres),
      ...L('Montagne', r.montagne ? enClair.montagne(r.montagne) : null),
    ] },
    { titre: 'Ses disponibilités et sa montre', lignes: [
      ...L('Jours possibles', r.jours?.length ? r.jours.map(enClair.jour).join(', ') : null),
      ...L('Temps d’une séance', r.temps_seance ? enClair.tempsSeance(r.temps_seance) : null),
      ...L('Sortie longue', r.jour_sl ? enClair.jour(r.jour_sl) : null),
      ...L('Montre', r.montre ? enClair.montre(r.montre) : null),
      ...L('Compte Nolio', r.nolio ? enClair.nolio(r.nolio) : null),
    ] },
    { titre: 'Ce qui est attendu d’un coach', lignes: L('Ses mots', r.attentes) },
    // La santé : seulement avec le consentement (la base le refuse aussi sans lui).
    { titre: 'Sa santé (avec son accord)', lignes: d.sante && d.consentement_sante_le
      ? [...L('Ses mots', d.sante), ...L('Accord donné le', mois(d.consentement_sante_le))] : [] },
    { titre: 'Ce que l’app sait déjà de la personne', lignes: [
      ...L('Expérience du profil', titreExperience(jointes.experience)),
      ...L(mots.demandes.vitesseCritique, t.vc ? `${allure(t.vc.vc_ms)} /km · D′ ${Math.round(t.vc.d_prime_m)} m · test du ${mois(t.vc.le)}` : null),
      ...L('Style de coureur', style ? style.nom : null),
      ...(jointes.consentementFc ? L(mots.demandes.fc1, t.parole ? `${t.parole.fc_seuil1} bpm${t.parole.v_seuil1_ms ? ` · à ${allure(t.parole.v_seuil1_ms)} /km` : ''}` : null) : []),
      ...(jointes.consentementFc ? L(mots.demandes.fc2, t.fc2 ? `${t.fc2.fc_seuil2} bpm` : null) : []),
      ...(!jointes.consentementFc && (t.parole || t.fc2) ? L('FC', 'Pas de consentement : non montrée') : []),
      ...(!t.vc && !t.parole && !t.fc2 && !jointes.experience ? L('Tests', 'Aucun test dans son profil.') : []),
    ] },
    { titre: 'Ses courses dans l’app', lignes: jointes.courses.length === 0 ? L('Courses', 'Aucune course dans l’app.') : jointes.courses.map((c) => ({
      titre: c.course_date ? mois(c.course_date) : 'Sans date',
      valeur: [c.nom, c.distance_km != null ? `${c.distance_km.toLocaleString('fr-FR')} km` : null,
        c.dplus_m != null ? (v9 ? mots.dplus(c.dplus_m.toLocaleString('fr-FR')) : `${c.dplus_m.toLocaleString('fr-FR')} m D+`) : null,
        c.temps_vise_s ? `visée ${Math.floor(c.temps_vise_s / 3600)} h ${String(Math.round((c.temps_vise_s % 3600) / 60)).padStart(2, '0')}` : null].filter(Boolean).join(' · '),
    })) },
  ];
  return sections.filter((s) => s.lignes.length > 0);
}

// Le corps de l'e-mail : chaque section en titre majuscule, ses lignes « titre : valeur ».
export function demandeEnTexte(sections: Section[]): string {
  return sections.map((s) => [s.titre.toUpperCase(), ...s.lignes.map((l) => `${l.titre} : ${l.valeur}`)].join('\n')).join('\n\n');
}
