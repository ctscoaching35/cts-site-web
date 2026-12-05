/**
 * Des exemples de séances pour chaque zone du profil (validés par le coach le 05/12/2026, « tels quels »). Ils sont tirés de
 * ses gabarits du 23/11 (CTS_GABARITS_SEANCES.md, §2.3 à 2.8 : formes et consignes du moteur), sans placement dans une
 * semaine. Les allures et les FC sont celles de la ligne de la zone (lib/app/zones.ts) : un repère inconnu est simplement omis.
 */
export type ExempleDeSeance = { terrain: string; texte: string };
type Valeur = { texte: string; connue: boolean };

export const NOTE_EXEMPLES = 'Des exemples : les durées et le nombre de blocs s’ajustent à ton niveau et à ta course.';

export function exemplesDeSeances(i: number, v: { fc: Valeur; allure: Valeur }): ExempleDeSeance[] {
  const al = v.allure.connue ? `${v.allure.texte}, ` : '';
  const fc = v.fc.connue ? `${v.fc.texte} bpm, ` : '';
  switch (i) {
    case 0: return [
      { terrain: 'Sur le plat', texte: `30 min de footing très facile, ${v.allure.connue ? `à ${v.allure.texte}, ` : ''}RPE 2.` },
      { terrain: 'En côte', texte: 'Pas de séance en côte : marche dans les côtes.' },
    ];
    case 1: return [
      { terrain: 'Sur le plat', texte: `45 min d’un seul tenant, ${al}RPE 3.` },
      { terrain: 'En vallonné', texte: '45 min sur un parcours vallonné, au RPE 3 seul.' },
      { terrain: 'En côte', texte: '30 min d’endurance, puis 7 strides en côte de 15 s, RPE 8, en redescendant en marchant.' },
    ];
    case 2: return [
      { terrain: 'Sur le plat', texte: `3 × 12 min, 2 min d’endurance entre les blocs, ${al}RPE 4-5.` },
      { terrain: 'En côte', texte: `4 montées de 6 min, ${fc}RPE 5 ; redescente au trot.` },
    ];
    case 3: return [
      { terrain: 'Sur le plat', texte: `2 × 15 min, 3 min de trot entre les blocs, ${al}RPE 6.` },
      { terrain: 'En côte', texte: `3 montées de 8 min, ${fc}RPE 6 ; redescente au trot.` },
    ];
    case 4: return [
      { terrain: 'Sur le plat', texte: `5 × 6 min, 2 min de trot entre les blocs, ${al}RPE 7.` },
      { terrain: 'En côte', texte: '6 montées de 3 min 30, RPE 7 seul ; redescente au trot.' },
    ];
    case 5: return [
      { terrain: 'Sur le plat', texte: `10 × 1 min, 1 min de trot entre chaque, ${al}RPE 8.` },
      { terrain: 'En côte', texte: '10 montées de 1 min, RPE 8 seul ; redescente au trot.' },
    ];
    case 6: return [{ terrain: '', texte: 'Pas de séance à part : les strides sont dans l’endurance.' }];
    default: return [];
  }
}
