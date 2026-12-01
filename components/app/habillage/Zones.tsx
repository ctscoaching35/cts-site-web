/**
 * « Tes zones » de la carte d'identité (maquette v5, écran 8) : une carte par zone, avec sa FC et son allure. Les valeurs
 * sortent de lib/app/zones.ts (texteFc, texteAllureLigne, le seuil 1 recoupé), sur le tableau de lib/app/zonesDuProfil.ts.
 */
import clsx from 'clsx';
import s from './habillage.module.css';
import { NOMS_DES_ZONES, ZONES_DU_PROFIL } from '@/lib/app/zonesDuProfil';
import { decalageSeuil1, texteAllureLigne, texteFc, type Profil } from '@/lib/app/zones';
import { NOTE_SEUIL2 } from '../ZonesEtStyle';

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

export default function Zones({ profil }: { profil: Profil }) {
  return (
    <>
      <div className={s.titreS}><h2>Tes zones</h2><span className={s.mq}>tirées de tes tests</span></div>
      <ul className={s.zones}>
        {NOMS_DES_ZONES.map((z, i) => {
          const v = valeursDeZone(i, profil);
          return (
            <li key={z.nom} className={s.zone}>
              <div className={s.n}><i style={{ background: z.couleur }} /><b>{z.nom}</b><span className={s.rpe}>RPE {z.rpe}</span></div>
              <div className={s.v}><span>FC</span><b className={clsx(!v.fc.connue && s.am)}>{v.fc.texte}</b></div>
              <div className={s.v}><span>Allure /km</span><b className={clsx(!v.allure.connue && s.am)}>{v.allure.texte}</b></div>
              {z.nom === 'Seuil 2' && <p>{NOTE_SEUIL2}</p>}
            </li>
          );
        })}
      </ul>
      <p className={s.note}>Les allures valent sur le plat ; en côte, la FC et le RPE ; en descente, le RPE seul. Le RPE prime toujours.</p>
    </>
  );
}
