/**
 * LA FRISE DU PLAN (page « Ton plan », décision 679 du coach, 17/12/2026) : un relief qui monte jusqu'à la course, une case par
 * semaine, les étapes dessous. Le relief suit le VRAI volume du moteur (683), sans aucun chiffre sur la courbe : le départ à
 * la hauteur de la semaine 1, le sommet à la plus grosse semaine, les creux des allégées, la baisse avant le drapeau. Les tests se posent sur la crête, au jour où ils tombent. Dans l'app, ce qui
 * est fait se remplit et « Tu es ici » marque la semaine en cours. Les largeurs sont en parts de la frise : elle tient de 12 à 24
 * semaines et plus, sur téléphone comme sur ordinateur. Sans état.
 */
import clsx from 'clsx';
import type { TypeSemaine, VueTonPlan } from '@/lib/tonPlan';
import s from './tonPlan.module.css';
import { jourEtMois, lundiDe, rangDuJour, semaineDe } from './tonPlanDates';

// Le relief, de 0 (le haut) à 100 (le sol) : la hauteur du sommet. Le sol vaut zéro minute.
const SOMMET = 16;
const NOMS: Record<TypeSemaine, string> = { charge: 'Semaine de charge', allegee: 'Semaine allégée', affutage: 'Semaine d’affûtage', course: 'Semaine de course' };

export default function FriseDuPlan({ plan, enCours = null }: { plan: VueTonPlan; enCours?: number | null }) {
  const n = plan.semaines.length;
  const max = Math.max(1, ...plan.volumes);
  // La crête : le volume de chaque semaine au milieu de sa case, la moyenne de deux semaines à leur frontière.
  const milieux = plan.volumes.map((v) => 100 - (v / max) * (100 - SOMMET));
  const bords = Array.from({ length: n + 1 }, (_, i) => (milieux[Math.max(0, i - 1)] + milieux[Math.min(n - 1, i)]) / 2);
  const crete: [number, number][] = [[0, bords[0]], ...milieux.flatMap((m, i): [number, number][] => [[i + 0.5, m], [i + 1, bords[i + 1]]])];
  // La hauteur de la crête en un point (en semaines depuis le départ).
  const hauteur = (x: number) => {
    const k = Math.min(crete.length - 2, Math.max(0, Math.floor(x * 2)));
    return crete[k][1] + (crete[k + 1][1] - crete[k][1]) * (x * 2 - k);
  };
  const tests = plan.rendezVous.filter((r) => r.genre === 'test').map((r) => {
    const sem = semaineDe(plan.debut, r.date);
    return { ...r, sem, x: sem - 1 + (rangDuJour(r.date) + 0.5) / 7 };
  });
  const types = (['charge', 'allegee', 'affutage', 'course'] as TypeSemaine[]).filter((t) => plan.semaines.includes(t));
  const resume = `Ton plan en ${n} semaines : ${plan.etapes.map((e) => `${e.nom}, ${e.de === e.a ? `semaine ${e.de}` : `semaines ${e.de} à ${e.a}`}`).join(' ; ')}.`;
  return (
    <div>
      <div className={s.frise} style={{ '--n': n } as React.CSSProperties}>
        <div className={s.relief}>
          <svg viewBox={`0 0 ${n} 100`} preserveAspectRatio="none" role="img" aria-label={resume}>
            {plan.semaines.map((t, i) => (
              <path key={i} d={`M${i} ${bords[i]}L${i + 0.5} ${milieux[i]}L${i + 1} ${bords[i + 1]}V100H${i}Z`}
                className={clsx(s.aire, t !== 'charge' && t !== 'course' && s.legere, enCours && i + 1 < enCours && s.faite, enCours === i + 1 && s.semaineEnCours)} />
            ))}
            {plan.etapes.slice(1).map((e) => <line key={e.cle} x1={e.de - 1} x2={e.de - 1} y1={bords[e.de - 1]} y2={100} className={s.limite} />)}
            <line x1={0} x2={n} y1={100} y2={100} className={s.sol} />
            <polyline points={crete.map(([x, v]) => `${x},${v}`).join(' ')} className={s.crete} />
          </svg>
          {tests.map((t) => (
            <i key={t.date} className={clsx(s.test, enCours && t.sem < enCours && s.passe)} style={{ left: `${(t.x / n) * 100}%`, top: `${hauteur(t.x)}%` }}
              role="img" aria-label={`${t.titre}, ${jourEtMois(t.date)}`} />
          ))}
          <svg className={s.drapeau} viewBox="0 0 16 24" style={{ left: '100%', top: `${bords[n]}%` }} aria-hidden>
            <line x1="1" y1="24" x2="1" y2="1" /><path d="M1 1 L15 5.5 L1 10 Z" />
          </svg>
          {enCours && (
            <span className={s.ici} style={{ left: `${((enCours - 0.5) / n) * 100}%`, top: `${hauteur(enCours - 0.5)}%` }}><b>Tu es ici</b><i /></span>
          )}
        </div>
        <ol className={s.semaines} aria-hidden>
          {plan.semaines.map((t, i) => (
            <li key={i} title={`Semaine ${i + 1}, du ${jourEtMois(lundiDe(plan.debut, i + 1))}`}
              className={clsx(t !== 'charge' && s[t], enCours && i + 1 < enCours && s.passee, enCours === i + 1 && s.enCours)} />
          ))}
        </ol>
        <ol className={s.axe} aria-hidden>
          {plan.etapes.map((e, i) => (
            <li key={e.cle} className={clsx(e.a - e.de >= 2 && s.long)} style={{ gridColumn: `${e.de} / ${e.a + 1}` }}><i className={s.num}>{i + 1}</i><span>{e.nom}</span></li>
          ))}
        </ol>
      </div>
      <ul className={s.legende}>
        {types.map((t) => <li key={t}><i className={clsx(t !== 'charge' && s[t])} />{NOMS[t]}</li>)}
        {tests.length > 0 && <li><i className={s.rond} />Test</li>}
      </ul>
    </div>
  );
}
