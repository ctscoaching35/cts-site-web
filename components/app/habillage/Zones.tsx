/**
 * « Tes zones » de la carte d'identité (maquette v5, écran 8) : une carte par zone, avec sa FC et son allure. Les valeurs
 * sortent de lib/app/zones.ts (texteFc, texteAllureLigne, le seuil 1 recoupé), sur le tableau de lib/app/zonesDuProfil.ts.
 * Chaque ligne s'ouvre sur les séances types de sa zone, dessinées (maquette validée par le coach le 21/12/2026, piste A).
 */
import clsx from 'clsx';
import s from './habillage.module.css';
import { NOMS_DES_ZONES, ZONES_DU_PROFIL } from '@/lib/app/zonesDuProfil';
import { decalageSeuil1, kmh, texteAllureLigne, texteFc, type Profil } from '@/lib/app/zones';
import SeancesTypes, { LegendeSeances } from '../SeancesTypes';

export type ValeurDeZone = { texte: string; connue: boolean };

export function valeursDeZone(i: number, profil: Profil): { fc: ValeurDeZone; allure: ValeurDeZone } {
  const ligne = ZONES_DU_PROFIL.tableau.lignes[i]!;
  const fc = texteFc(ligne.fc, profil)?.replace(/^FC (de )?/, '') ?? null;
  const al = texteAllureLigne(ligne, profil, decalageSeuil1(profil, ZONES_DU_PROFIL))?.replace('/km', '')
    .replace(/^Plus lent que (.+)$/, '$1 et plus lent').replace(/^Plus vite que (.+)$/, '$1 et plus vite') ?? null;
  const attendue = Boolean(ligne.allure_vc || ligne.allure_sous_vc !== undefined || ligne.allure_sur_vc !== undefined);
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
          colonnes alignées (zone, RPE, FC, allure) pour lire la progression de haut en bas. La ligne ne change pas ; elle s'ouvre
          sur les séances types de la zone (coach, 21/12/2026 : plus d'encart à part, plus de texte dense). Un accordéon sans
          script : fermé par défaut, un seul volet ouvert à la fois (même `name`). Pour tout le monde, coaché compris : la trame est commune. */}
      <ul className={s.zones}>
        <li className={s.zonesTete} aria-hidden="true"><span /><span>Zone</span><span>RPE</span><span>FC</span><span>Allure /km</span><span /></li>
        {NOMS_DES_ZONES.map((z, i) => {
          const v = valeursDeZone(i, profil);
          return (
            <li key={z.nom} className={clsx(s.zone, s.zoneSeances)}>
              <details name="seances-par-zone">
                <summary>
                  <div className={s.ligne}>
                    <div className={s.n}><i style={{ background: z.couleur }} /><b>{z.nom}</b><span className={s.rpe}>RPE {z.rpe}</span></div>
                    <div className={s.v}><span>FC</span><b className={clsx(!v.fc.connue && s.am)}>{v.fc.texte}</b></div>
                    <div className={s.v}><span>Allure /km</span><b className={clsx(!v.allure.connue && s.am)}>{v.allure.texte}</b></div>
                    <span className={s.chev} aria-hidden="true" />
                  </div>
                </summary>
                <SeancesTypes zone={i} couleur={z.couleur} />
              </details>
            </li>
          );
        })}
      </ul>
      <LegendeSeances />
    </>
  );
}
