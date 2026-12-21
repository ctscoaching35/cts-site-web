/**
 * Les séances types d'une zone, dessinées (maquette validée par le coach le 21/12/2026, piste A) : le volet qui s'ouvre sous la
 * ligne d'une zone. Une ligne par séance : le terrain, un petit dessin en barres (hauteur = intensité, largeur = durée,
 * récupération en gris), la séance en notation compacte et sa récupération en gris ; puis une astuce courte. Le RPE, la FC et
 * l'allure restent dans la ligne de la zone. UN SEUL composant pour toutes les versions de l'app : « Tes zones » de l'app
 * gratuite (habillage/Zones.tsx) et le tableau des zones du plan et du coaching (ZonesEtStyle.tsx). Le contenu vient de
 * lib/app/seancesParZone.ts.
 */
import clsx from 'clsx';
import s from './SeancesTypes.module.css';
import { LEGENDE_RECUP, seancesDeLaZone, type Barre } from '@/lib/app/seancesParZone';

// Le dessin d'une séance. Purement visuel : la notation à côté dit la même chose en clair.
function Dessin({ barres, hauteur, couleur }: { barres: Barre[]; hauteur: number; couleur: string }) {
  return (
    <span className={clsx(s.dessin, barres.length > 12 && s.serre)} aria-hidden="true">
      {barres.map((b, k) => (b.genre === 'espace' ? <span key={k} className={s.espace} />
        : b.genre === 'recup' ? <span key={k} className={s.recup} style={{ flexGrow: b.duree }} />
        : <span key={k} style={{ flexGrow: b.duree, height: `${hauteur}%`, background: couleur }} />))}
    </span>
  );
}

// zone : son rang dans le tableau (0, la récupération ; 6, le sprint) ; couleur : celle de sa pastille.
export default function SeancesTypes({ zone, couleur }: { zone: number; couleur: string }) {
  const z = seancesDeLaZone(zone);
  if (!z) return null;
  return (
    <div className={s.volet}>
      {z.seances.map((e) => (
        <div key={e.terrain} className={s.seance}>
          <span className={s.terrain}>{e.terrain}</span>
          <Dessin barres={e.barres} hauteur={z.hauteur} couleur={couleur} />
          <span className={s.dose}><b>{e.dose}</b><em>{e.recup}</em></span>
        </div>
      ))}
      <p className={s.astuce}>{z.astuce}</p>
    </div>
  );
}

// Sous la liste des zones : ce que veut dire le gris.
export function LegendeSeances() {
  return <p className={s.legende}><i aria-hidden="true" />{LEGENDE_RECUP}</p>;
}
