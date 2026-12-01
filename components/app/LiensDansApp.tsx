'use client';

import { useRouter } from 'next/navigation';

// Un texte du site lu dans l'app (un document) : un renvoi vers un autre document s'ouvre à sa place dans l'app, un lien vers
// un autre site s'ouvre dans un nouvel onglet ; mail et téléphone suivent leur chemin.
const DOCUMENTS = ['cgv', 'confidentialite', 'mentions-legales'];

export default function LiensDansApp({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const clic = (e: React.MouseEvent) => {
    const a = (e.target as Element).closest('a');
    const href = a?.getAttribute('href') ?? '';
    if (!a || !href || /^(mailto|tel):/.test(href)) return;
    const url = new URL(href, window.location.href);
    if (url.origin !== window.location.origin) {
      e.preventDefault();
      window.open(url.href, '_blank', 'noopener');
      return;
    }
    const doc = url.pathname.replace(/\/+$/, '').split('/')[1];
    if (DOCUMENTS.includes(doc)) {
      e.preventDefault();
      router.push(`/app/document/${doc}`);
    }
  };
  return <div onClick={clic}>{children}</div>;
}
