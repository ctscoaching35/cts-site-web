import type { Consigne } from '@/lib/app/strategiePure';

// « Comment t'en servir » (09/12/2026) : les consignes du calculateur, gardées avec la stratégie, sous un volet. Le gras du
// calculateur arrive en **…** ; rien d'autre que du texte.
function Gras({ texte }: { texte: string }) {
  return <>{texte.split('**').map((t, i) => (i % 2 ? <strong key={i} className="text-indigo">{t}</strong> : <span key={i}>{t}</span>))}</>;
}

export default function ConsignesStrategie({ consignes }: { consignes?: Consigne[] | null }) {
  if (!consignes?.length) return null;
  return (
    <details className="group rounded-xl border border-bord bg-white">
      <summary className="flex items-center justify-between gap-3 min-h-11 px-4 py-2 cursor-pointer list-none text-sm font-bold text-indigo">
        Comment t’en servir
        <span aria-hidden className="text-gris group-open:rotate-90 transition-transform">›</span>
      </summary>
      <div className="px-4 pb-3 space-y-3">
        {consignes.map((c) => (
          <div key={c.titre}>
            <h4 className="text-sm font-extrabold text-indigo">{c.titre}</h4>
            <ul className="mt-1 list-disc pl-5 space-y-1.5 text-sm text-gris leading-relaxed">
              {c.points.map((p, i) => <li key={i}><Gras texte={p} /></li>)}
            </ul>
          </div>
        ))}
      </div>
    </details>
  );
}
