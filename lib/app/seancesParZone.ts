/**
 * Des exemples de séances pour chaque zone du profil (validés par le coach le 05/12/2026, « tels quels », puis mis dans un
 * encart à part, plus détaillé). Ils sont tirés de ses gabarits du 23/11 (CTS_GABARITS_SEANCES.md, §2.3 à 2.8) : les
 * formes et les doses des consignes du moteur ; le ressenti et le conseil reprennent les « Repères » des gabarits. Sans
 * placement dans une semaine. Les allures et les FC sont celles de la ligne de la zone (lib/app/zones.ts) : un repère
 * inconnu est simplement omis.
 */
export type ExempleDeSeance = { terrain: string; texte: string };
export type SeancesDeLaZone = { ressenti: string; seances: ExempleDeSeance[]; conseil: string };
type Valeur = { texte: string; connue: boolean };

export const NOTE_EXEMPLES = 'Des exemples, avec tes allures et ta FC. Les durées et le nombre de blocs s’ajustent à ton niveau et à ta course.';

export function exemplesDeSeances(i: number, v: { fc: Valeur; allure: Valeur }): SeancesDeLaZone | null {
  const al = v.allure.connue ? `${v.allure.texte} au km, ` : '';
  const fc = v.fc.connue ? `${v.fc.texte} bpm, ` : '';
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
      ressenti: 'Une conversation aisée, du début à la fin.',
      seances: [
        { terrain: 'Sur le plat', texte: `45 min d’un seul tenant, ${al}RPE 3.` },
        { terrain: 'En vallonné', texte: '45 min sur un parcours vallonné, au RPE 3 seul : c’est l’effort qui règle l’allure, pas le relief.' },
        { terrain: 'En côte', texte: '30 min d’endurance, puis 7 strides en côte de 15 s, RPE 8, en redescendant en marchant.' },
      ],
      conseil: 'Trop lent ne coûte rien, trop vite coûte la séance suivante.',
    };
    case 2: return {
      ressenti: 'Des phrases courtes.',
      seances: [
        { terrain: 'Sur le plat', texte: `3 × 12 min, 2 min d’endurance entre les blocs, ${al}RPE 4-5.` },
        { terrain: 'En côte', texte: `4 montées de 6 min, ${fc}RPE 5 ; la redescente au trot est ta récupération.` },
      ],
      conseil: 'Le même effort d’un bloc à l’autre, sans accélérer à la fin.',
    };
    case 3: return {
      ressenti: 'Quelques mots seulement.',
      seances: [
        { terrain: 'Sur le plat', texte: `2 × 15 min, 3 min de trot entre les blocs, ${al}RPE 6.` },
        { terrain: 'En côte', texte: `3 montées de 8 min, ${fc}RPE 6 ; la redescente au trot est ta récupération.` },
      ],
      conseil: 'Trop dur : allonge la récupération plutôt que de ralentir dans le bloc.',
    };
    case 4: return {
      ressenti: 'Quelques mots, difficilement.',
      seances: [
        { terrain: 'Sur le plat', texte: `5 × 6 min, 2 min de trot entre les blocs, ${al}RPE 7.` },
        { terrain: 'En côte', texte: '6 montées de 3 min 30, au RPE 7 seul : sur un effort aussi court, la FC n’a pas le temps de monter.' },
      ],
      conseil: 'La même intensité de la première à la dernière : si la dernière est plus lente, tu es parti trop vite.',
    };
    case 5: return {
      ressenti: 'Un ou deux mots.',
      seances: [
        { terrain: 'Sur le plat', texte: `10 × 1 min, 1 min de trot entre chaque, ${al}RPE 8.` },
        { terrain: 'En côte', texte: '10 montées de 1 min, au RPE 8 seul ; la redescente au trot est ta récupération.' },
      ],
      conseil: 'Vite mais relâché : le trot reste un vrai trot.',
    };
    default: return null;
  }
}
