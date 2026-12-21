/**
 * AC4 (décision coach du 01/11/2026, « A ») : moins de 80 % de la charge prévue tenue trois semaines de suite (la dernière
 * écrite ces 8 derniers jours). Plus d'alerte une fois la course passée : une course terminée n'a plus de plan à tenir.
 * Pur, pour être essayé sans base.
 */
import { ajouterJours } from './plan';

// La part de la charge prévue sous laquelle une semaine compte « sous le plan ».
export const SOUS_LE_PLAN = 0.8;
type Ligne = { numero: unknown; realise?: unknown; ecrite_le?: unknown };
type ChargeRealisee = { charge_prevue: number; charge_tenue: number };

export function sousLePlanTroisSemaines(semaines: Ligne[], jour: string, courseDate: string | null | undefined): boolean {
  if (!courseDate || courseDate < jour) return false;
  const num = (n: unknown) => Number(String(n).replace('S', ''));
  const trois = [...semaines].sort((x, y) => num(y.numero) - num(x.numero)).slice(0, 3);
  const sous = (l: Ligne) => {
    const r = l.realise as ChargeRealisee | null;
    return Boolean(r && r.charge_prevue > 0 && r.charge_tenue < SOUS_LE_PLAN * r.charge_prevue);
  };
  return trois.length === 3 && trois.every((l, i) => i === 0 || num(trois[i - 1].numero) === num(l.numero) + 1)
    && trois.every(sous) && String(trois[0].ecrite_le).slice(0, 10) >= ajouterJours(jour, -8);
}
