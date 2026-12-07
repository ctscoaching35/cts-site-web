/**
 * « Tes zones » de la carte d'identité (maquette v5, écran 8) : une carte par zone, avec sa FC et son allure. Les valeurs
 * sortent de lib/app/zones.ts (texteFc, texteAllureLigne, le seuil 1 recoupé), sur le tableau de lib/app/zonesDuProfil.ts.
 */
import clsx from 'clsx';
import s from './habillage.module.css';
import { NOMS_DES_ZONES, ZONES_DU_PROFIL } from '@/lib/app/zonesDuProfil';
import { decalageSeuil1, kmh, texteAllureLigne, texteFc, type Profil } from '@/lib/app/zones';
import { exemplesDeSeances, NOTE_EXEMPLES } from '@/lib/app/seancesParZone';

export type ValeurDeZone = { texte: string; connue: boolean };

export function valeursDeZone(i: number, profil: Profil): { fc: ValeurDeZone; allure: ValeurDeZone } {
  const ligne = ZONES_DU_PROFIL.tableau.lignes[i]!;
  const fc = texteFc(ligne.fc, profil)?.replace(/^FC (de )?/, '') ?? null;
  const al = texteAllureLigne(ligne, profil, decalageSeuil1(profil, ZONES_DU_PROFIL))?.replace('/km', '')
    .replace(/^Plus lent que (.+)$/, '$1 et plus lent') ?? null;
  // VO2max : sa ligne n'a pas de FC, mais ses séances disent « au-dessus du seuil 2 » (coach, 07/12/2026) : la liste dit la même chose.
  const auDessus = i === 5 && !fc && profil.fc_seuil2 ? `au-dessus de ${profil.fc_seuil2}` : null;
  const attendue = Boolean(ligne.allure_vc || ligne.allure_sous_vc !== undefined);
  return {
    fc: fc ? { texte: fc, connue: true } : auDessus ? { texte: auDessus, connue: true } : { texte: ligne.fc ? 'à mesurer' : 'RPE seul', connue: false },
    allure: al ? { texte: al, connue: true } : { texte: attendue && profil.vc_ms === null ? 'à mesurer' : 'RPE seul', connue: false },
  };
}

// exemple : avant le premier test (retouche 3 du coach, 05/12/2026), les zones du coureur inventé de lib/app/coureurExemple.ts, affichées
// comme les vraies et marquées « Exemple » ; une phrase dit de quels repères elles sortent, et qu'elles laissent la place aux siennes.
export default function Zones({ profil, exemple = false, sansSeances = false }: { profil: Profil; exemple?: boolean; sansSeances?: boolean }) {
  return (
    <>
      <div className={s.titreS}><h2>Tes zones</h2>{exemple ? <span className={s.jm}>Exemple</span> : <span className={s.mq}>tirées de tes tests</span>}</div>
      {exemple && profil.vc_ms !== null && (
        <p className={s.note}>
          Voici celles d’un coureur inventé : une vitesse critique de {kmh(profil.vc_ms)} km/h, {profil.fc_seuil1} bpm au seuil 1, {profil.fc_seuil2} bpm au seuil 2.
          Les tiennes prennent leur place dès ton premier test.
        </p>
      )}
      {/* Une zone par ligne, de la plus facile à la plus dure (coach, 05/12/2026) : sur ordinateur, une seule carte et des
          colonnes alignées (zone, FC, allure) pour lire la progression de haut en bas ; les exemples de séances suivent, dans leur encart. */}
      <ul className={s.zones}>
        <li className={s.zonesTete} aria-hidden="true"><span /><span>Zone</span><span>RPE</span><span>FC</span><span>Allure /km</span></li>
        {NOMS_DES_ZONES.map((z, i) => {
          const v = valeursDeZone(i, profil);
          return (
            <li key={z.nom} className={s.zone}>
              <div className={s.n}><i style={{ background: z.couleur }} /><b>{z.nom}</b><span className={s.rpe}>RPE {z.rpe}</span></div>
              <div className={s.v}><span>FC</span><b className={clsx(!v.fc.connue && s.am)}>{v.fc.texte}</b></div>
              <div className={s.v}><span>Allure /km</span><b className={clsx(!v.allure.connue && s.am)}>{v.allure.texte}</b></div>
            </li>
          );
        })}
      </ul>
      {!sansSeances && (
        <>
      {/* Les exemples de séances, dans un encart à part sous les zones (coach, 05/12/2026) : une carte par zone, le ressenti,
          la séance sur le plat et en côte avec ses allures ou sa FC, et le conseil de ses gabarits. Remplace les trois notes
          sous la liste (seuil 2, terrain, exemples) : chaque séance dit elle-même quel repère suivre. */}
      <div className={s.titreS}><h2>Une séance pour chaque zone</h2></div>
      <p className={s.note}>{NOTE_EXEMPLES}</p>
      <ul className={s.seancesZones}>
        {NOMS_DES_ZONES.map((z, i) => {
          const ex = exemplesDeSeances(i, valeursDeZone(i, profil), profil.vc_ms, profil.fc_seuil2);
          if (!ex) return null;
          return (
            <li key={z.nom} className={s.seanceZone}>
              {/* Un accordéon sans script (coach, 06/12/2026 : « plus fluide, moins lourd ») : une zone fermée par défaut, une seule ouverte à la fois (même `name`). */}
              <details name="seances-par-zone">
                <summary>
                  <div className={s.n}><i style={{ background: z.couleur }} /><b>{z.nom}</b><span className={s.ressenti}>{ex.ressenti}</span><span className={s.rpe}>RPE {z.rpe}</span><span className={s.chev} aria-hidden="true" /></div>
                </summary>
                <dl>
                  {ex.seances.map((e) => (<div key={e.terrain}><dt>{e.terrain}</dt><dd>{e.texte}</dd></div>))}
                </dl>
                <p className={s.conseil}>{ex.conseil}</p>
              </details>
            </li>
          );
        })}
      </ul>
        </>
      )}
    </>
  );
}
