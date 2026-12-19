import Link from 'next/link';
import clsx from 'clsx';
import s from './habillage/habillage.module.css';
import { Ic } from './habillage/Pieces';
import type { CarteTonPlan as Carte } from '@/lib/app/carteTonPlanPur';

// La carte « Ton plan » de l'accueil de l'acheteur (19/12/2026) : sa course et où il en est, toute la carte mène à sa
// page « Ton plan ». Un rang de la trame, comme « À faire ». Quand elle se montre : lib/app/carteTonPlanPur.ts.
export default function CarteTonPlan({ carte }: { carte: Carte }) {
  return (
    <Link href="/app/plan" className={clsx(s.rang, s.press)}>
      <span className={clsx(s.rond, s.v)}><Ic p="agenda" taille="m" /></span>
      <span className={s.txt}>
        <span className={s.eyebrow}>Ton plan</span>
        <b>{carte.nom}</b>
        <span>{carte.ligne}</span>
      </span>
      <Ic p="chevron" />
    </Link>
  );
}
