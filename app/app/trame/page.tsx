import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Trame from '@/components/app/habillage/Trame';

export const metadata: Metadata = { title: 'La trame de l’app' };

// La trame visuelle de l'app (proposition du coach à valider, 01/12/2026) : les briques que toutes les pages reprennent.
// Une page de travail : elle n'existe qu'en développement et disparaît (404) en production.
export default function PageTrame() {
  if (process.env.NODE_ENV === 'production') notFound();
  return <Trame />;
}
