/**
 * « Tes zones » de la carte d'identité (maquette v5, écran 8) : une carte par zone, avec sa FC et son allure. Les valeurs
 * sortent de lib/app/zones.ts (texteFc, texteAllureLigne, le seuil 1 recoupé), sur le tableau de lib/app/zonesDuProfil.ts.
 */
import clsx from 'clsx';
import s from './habillage.module.css';
import { NOMS_DES_ZONES, ZONES_DU_PROFIL } from '@/lib/app/zonesDuProfil';
import { decalageSeuil1, kmh, texteAllureLigne, texteFc, type Profil } from '@/lib/app/zones';
import { NOTE_SEUIL2 } from '../ZonesEtStyle';
import { exemplesDeSeances, NOTE_EXEMPLES } from '@/lib/app/seancesParZone';

export type ValeurDeZone = { texte: string; connue: boolean };

export function valeursDeZone(i: number, profil: Profil): { fc: ValeurDeZone; allure: ValeurDeZone } {
  const ligne = ZONES_DU_PROFIL.tableau.lignes[i]!;
  const fc = texteFc(ligne.fc, profil)?.replace(/^FC (de )?/, '') ?? null;
  const al = texteAllureLigne(ligne, profil, decalageSeuil1(profil, ZONES_DU_PROFIL))?.replace('/km', '')
    .replace(/^Plus lent que (.+)$/, '$1 et plus lent') ?? null;
  const attendue = Boolean(ligne.allure_vc || ligne.allure_sous_vc !== undefined);
  return {
    fc: fc ? { texte: fc, connue: true } : { texte: ligne.fc ? 'à mesurer' : 'RPE seul', connue: false },
    allure: al ? { texte: al, connue: true } : { texte: attendue && profil.vc_ms === null ? 'à mesurer' : 'RPE seul', connue: false },
  };
}

// exemple : avant le premier test (retouche 3 du coach, 05/12/2026), les zones du coureur inventé de lib/app/coureurExemple.ts, affichées
// comme les vraies et marquées « Exemple » ; une phrase dit de quels repères elles sortent, et qu'elles laissent la place aux siennes.
export default function Zones({ profil, exemple = false }: { profil: Profil; exemple?: boolean }) {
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
          colonnes alignées (zone, FC, allure) pour lire la progression de haut en bas ; la note du seuil 2 passe sous la liste. */}
      <ul className={s.zones}>
        <li className={s.zonesTete} aria-hidden="true"><span /><span>Zone</span><span>RPE</span><span>FC</span><span>Allure /km</span></li>
        {NOMS_DES_ZONES.map((z, i) => {
          const v = valeursDeZone(i, profil);
          return (
            <li key={z.nom} className={s.zone}>
              <div className={s.n}><i style={{ background: z.couleur }} /><b>{z.nom}</b><span className={s.rpe}>RPE {z.rpe}</span></div>
              <div className={s.v}><span>FC</span><b className={clsx(!v.fc.connue && s.am)}>{v.fc.texte}</b></div>
              <div className={s.v}><span>Allure /km</span><b className={clsx(!v.allure.connue && s.am)}>{v.allure.texte}</b></div>
              {/* Exemples de séances de la zone (coach, 05/12/2026) : plat, vallonné, côte, tirés de ses gabarits. */}
              <details className={s.zoneSeances}>
                <summary>Exemples de séances</summary>
                <ul>
                  {exemplesDeSeances(i, v).map((e) => (
                    <li key={e.terrain + e.texte}>{e.terrain && <b>{e.terrain}</b>}<span>{e.texte}</span></li>
                  ))}
                </ul>
              </details>
            </li>
          );
        })}
      </ul>
      <p className={s.note}><b>Seuil 2.</b> {NOTE_SEUIL2}</p>
      <p className={s.note}>{NOTE_EXEMPLES}</p>
      <p className={s.note}>Les allures valent sur le plat ; en côte, la FC et le RPE ; en descente, le RPE seul. Le RPE prime toujours.</p>
    </>
  );
}
