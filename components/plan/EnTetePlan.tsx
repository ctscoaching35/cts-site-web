import Image from 'next/image';

// site : l'en-tête d'une page de vente du site, indigo et à sa largeur (components/Nav.tsx, une fois la page descendue).
export default function EnTetePlan({ site = false }: { site?: boolean }) {
  if (site) {
    return (
      <header className="bg-indigo">
        <div className="mx-auto max-w-6xl px-6 lg:px-10 py-4 flex items-center justify-between gap-4">
          <a href="/" className="flex items-center gap-3 group" aria-label="CTS Coaching — accueil">
            <Image src="/logo/cts-logo-rond-navy.png" alt="CTS Coaching" width={48} height={48} className="w-10 h-10 lg:w-12 lg:h-12 object-contain transition-transform group-hover:scale-105" />
            <span className="whitespace-nowrap text-white font-extrabold tracking-cts text-xs sm:text-sm lg:text-base">CTS COACHING</span>
          </a>
          <a href="/" className="whitespace-nowrap text-white/90 hover:text-white text-xs sm:text-[0.8125rem] font-medium tracking-cts-tight uppercase transition-colors">
            Retour au site
          </a>
        </div>
      </header>
    );
  }
  return (
    // L'en-tête de l'app (décision coach du 20/10/2026 : le parcours d'achat en prend la forme).
    <header className="bg-white border-b border-indigo/[0.08]">
      <div className="mx-auto max-w-2xl px-4 h-14 flex items-center justify-between">
        <a href="/" className="flex items-center gap-2.5" aria-label="CTS Coaching — accueil">
          <Image src="/logo/cts-logo-rond-navy.png" alt="CTS Coaching" width={36} height={36} className="w-9 h-9 object-contain" />
          <span className="font-extrabold tracking-cts text-[0.8125rem] text-indigo">CTS COACHING</span>
        </a>
        <a href="/" className="text-[#5E5C78] hover:text-indigo text-xs font-semibold">
          Retour au site
        </a>
      </div>
    </header>
  );
}
