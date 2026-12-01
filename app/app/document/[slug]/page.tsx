import type { Metadata } from 'next';
import type { ReactElement } from 'react';
import { notFound } from 'next/navigation';
import { Bandeau, Corps, Page, Titre } from '@/components/app/habillage/Bandeau';
import { CarteLecture } from '@/components/app/habillage/Briques';
import LiensDansApp from '@/components/app/LiensDansApp';
import { plansVisibles } from '@/lib/legal';

// Un document du site (CGV, confidentialité, mentions légales) ouvert dans l'app, depuis le Compte (décision coach du
// 19/10/2026 : « tout reste dans l'app »), composé avec les briques de la trame (docs/TRAME_VISUELLE.md). Le texte est celui
// de la page du site, une seule source : on appelle la page et on en prend le titre, la version et le texte, sans son
// en-tête ni son pied. Les CGV seulement quand les plans sont en vente, comme sur le site.
const DOCUMENTS: Record<string, () => Promise<{ default: () => Promise<ReactElement> }>> = {
  cgv: () => import('@/app/cgv/page'),
  confidentialite: () => import('@/app/confidentialite/page'),
  'mentions-legales': () => import('@/app/mentions-legales/page'),
};

export const metadata: Metadata = { title: 'Document' };
export const dynamic = 'force-dynamic';

export default async function Document({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const doc = DOCUMENTS[slug];
  if (!doc || (slug === 'cgv' && !(await plansVisibles()))) notFound();
  const { titre, version, children } = (await (await doc()).default()).props as { titre: string; version?: string; children: React.ReactNode };
  return (
    <Page>
      <Bandeau sousCarte retour={{ href: '/app/compte', libelle: 'Retour' }}>
        <Titre surtitre="Document" titre={titre}>{version && <p>Version du {version}</p>}</Titre>
      </Bandeau>
      <Corps monte>
        <LiensDansApp><CarteLecture>{children}</CarteLecture></LiensDansApp>
      </Corps>
    </Page>
  );
}
