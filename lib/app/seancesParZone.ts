/**
 * Des exemples de séances pour chaque zone du profil (validés par le coach le 05/12/2026, « tels quels », puis mis dans un
 * encart à part, plus détaillé). Ils sont tirés de ses gabarits du 23/11 (CTS_GABARITS_SEANCES.md, §2.3 à 2.8) : les
 * formes et les doses des consignes du moteur ; le ressenti et le conseil reprennent les « Repères » des gabarits. Sans
 * placement dans une semaine. Les allures et les FC sont celles de la ligne de la zone (lib/app/zones.ts) : un repère
 * inconnu est simplement omis.
 */
import { allure } from './zones';

export type ExempleDeSeance = { terrain: string; texte: string };
export type SeancesDeLaZone = { ressenti: string; seances: ExempleDeSeance[]; conseil: string };
type Valeur = { texte: string; connue: boolean };

export const NOTE_EXEMPLES = 'Des exemples, avec tes allures et ta FC. Les durées et le nombre de blocs s’ajustent à ton niveau et à ta course.';

// vc_ms : la vitesse critique, pour la cible des blocs longs de VO2max (105 à 108 % de la VC, gabarits §2.8).
export function exemplesDeSeances(i: number, v: { fc: Valeur; allure: Valeur }, vc_ms: number | null = null, fc_seuil2: number | null = null): SeancesDeLaZone | null {
  const al = v.allure.connue ? `${v.allure.texte} au km, ` : '';
  const fc = v.fc.connue ? `${v.fc.texte} bpm, ` : '';
  // La FC met 2 à 3 min à rejoindre l'effort (coach, 07/12/2026) : sur les blocs longs, à lire dès la 3e minute ; sur les blocs courts, elle arrive
  // en retard au début, mais on la retrouve en 2e partie de séance, en fin de bloc ou sur les dernières répétitions. Jamais une zone « RPE seul » pour cette raison.
  const lue = v.fc.connue ? `${v.fc.texte} bpm (à lire à partir de la 3e minute), ` : '';
  // VO2max : pas de FC dans sa ligne, mais « au-dessus du seuil 2 » (coach, 07/12/2026), atteinte seulement en fin de séance (cinétique du VO2max).
  const auDessus = fc_seuil2 ? `, FC au-dessus de ${fc_seuil2} bpm : la cinétique du VO2max ne la fait atteindre qu’en fin de séance` : '';
  const enRetard = (ou: string) => (v.fc.connue ? `, FC ${v.fc.texte} bpm : elle arrive en retard, tu l’atteins plutôt en 2e partie de séance, ${ou}` : '');
  switch (i) {
    case 0: return {
      ressenti: 'Tu parles sans aucun effort.',
      seances: [
        { terrain: 'Sur le plat', texte: `30 min de footing très facile, ${v.allure.connue ? `à ${v.allure.texte} au km, ` : ''}RPE 2.` },
        { terrain: 'En côte', texte: 'Pas de séance en côte : marche dans les côtes.' },
      ],
      conseil: 'C’est une récupération, pas un entraînement : en cas de doute, raccourcis.',
    };
    case 1: return {
      ressenti: 'Une conversation aisée.',
      seances: [
        { terrain: 'Sur le plat', texte: `45 min d’un seul tenant, ${al}${fc}RPE 3.` },
        { terrain: 'En vallonné', texte: `45 min sur un parcours vallonné, ${fc}RPE 3 : c’est l’effort qui règle l’allure, pas le relief.` },
      ],
      conseil: 'Trop lent ne coûte rien, trop vite coûte la séance suivante.',
    };
    case 2: return {
      ressenti: 'Des phrases courtes.',
      seances: [
        { terrain: 'Sur le plat', texte: `20 / 15 / 10 min, 3 min d’endurance entre les blocs, de plus en plus vite : le premier en bas de ta fourchette, le dernier en haut${v.allure.connue ? ` (${v.allure.texte} au km)` : ''}, ${lue}RPE 4-5.` },
        { terrain: 'En côte', texte: `3 montées de 10 min, ${fc}RPE 5 ; la redescente en trottinant est ta récupération.` },
        { terrain: 'Traileur citadin (côte d’1 min)', texte: `Pas de longue côte : des navettes de 12 / 10 / 8 min dans ta côte, montée et descente au même effort, sans pause, un peu plus vite à chaque bloc, ${lue}RPE 4-5.` },
      ],
      conseil: 'Le même effort d’un bloc à l’autre, sans accélérer à la fin.',
    };
    case 3: return {
      ressenti: 'Quelques mots seulement.',
      seances: [
        { terrain: 'Sur le plat', texte: `Pyramide 5 / 8 / 10 / 8 / 5 min, 2 min en trottinant entre les blocs, ${al}RPE 6${enRetard('en fin de bloc')}.` },
        { terrain: 'En côte', texte: `3 montées de 8 min, ${fc}RPE 6 ; la redescente en trottinant est ta récupération.` },
        { terrain: 'Traileur citadin (côte d’1 min)', texte: `Pas de longue côte : des navettes en pyramide de 3 / 5 / 7 / 5 / 3 min dans ta côte, montée et descente au même effort, sans pause, RPE 6${enRetard('en fin de bloc')}.` },
      ],
      conseil: 'Trop dur : allonge la récupération plutôt que de ralentir dans le bloc.',
    };
    case 4: return {
      ressenti: 'Quelques mots, difficilement.',
      seances: [
        { terrain: 'Sur le plat', texte: `Pyramide 4 / 6 / 8 / 6 / 4 min, 2 min en trottinant entre les blocs, ${al}RPE 7${enRetard('en fin de bloc')}.` },
        { terrain: 'En côte', texte: `5 montées de 4 min, au RPE 7${enRetard('en fin de montée')}.` },
        { terrain: 'Traileur citadin (côte d’1 min)', texte: `2 × (10 montées d’1 min dans ta côte au RPE 7, redescente au RPE 3) : 20 min à l’allure du seuil 2${enRetard('sur les dernières montées')}.` },
      ],
      conseil: 'La même intensité de la première à la dernière : si la dernière est plus lente, tu es parti trop vite.',
    };
    case 5: return {
      ressenti: 'Un ou deux mots.',
      seances: [
        { terrain: 'Sur le plat', texte: `Blocs décroissants 4 / 3 / 2 / 1 min, 3 min en trottinant, puis 2 min 30, puis 2 min entre les blocs, ${vc_ms ? `${allure(vc_ms * 1.05)} à ${allure(vc_ms * 1.08)} au km, ` : ''}RPE 8${auDessus}.` },
        { terrain: 'En côte', texte: `2 séries de 6 montées d’1 min, au RPE 8${auDessus} ; la redescente en trottinant est ta récupération, 3 min en trottinant entre les séries.` },
        { terrain: 'Traileur citadin (côte d’1 min)', texte: `Les mêmes 2 × (6 × 1 min) dans ta côte, au RPE 8${auDessus}, redescente en trottinant, 3 min en trottinant entre les séries : 12 min de VO2max.` },
      ],
      conseil: 'Vite mais relâché : entre les efforts, tu ne fais que trottiner.',
    };
    case 6: return {
      ressenti: 'Très vite, mais relâché.',
      seances: [
        { terrain: 'Sur le plat', texte: 'En fin d’endurance, 6 à 8 strides de 20 s : accélère peu à peu jusqu’à une allure rapide mais relâchée, RPE 7 ; 1 min de marche entre chaque.' },
        { terrain: 'En côte', texte: 'En fin d’endurance, 6 à 8 strides de 10 à 20 s dans une côte, foulée puissante, RPE 8 ; la redescente en marchant.' },
      ],
      conseil: 'Jamais à bloc : récupère complètement, et arrête dès que ta vitesse baisse.',
    };
    default: return null;
  }
}
