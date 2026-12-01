import Image from 'next/image';
import Link from 'next/link';

// L'en-tête unique de toute l'app (refonte de l'app payante, étape (a), décisions du coach du 16/11/2026), au logo SEUL
// (décision du coach du 30/11/2026 : plus de nom écrit à côté) : il ramène à l'accueil ; à droite, ce que la page y met (les
// initiales qui ouvrent le compte, « Me connecter », « Fermer »). Les trois en-têtes (gratuit, athlète, simple) l'habillent.
export default function EnTeteMarque({ accueil = '/app', droite = null }: { accueil?: string; droite?: React.ReactNode }) {
  return (
    <header data-entete className="bg-white border-b border-indigo/[0.08]">
      <div className="mx-auto max-w-2xl h-16 px-4 flex items-center justify-between gap-3">
        <Link href={accueil} aria-label="CTS, accueil" className="flex items-center min-h-11 shrink-0">
          <Image src="/app/logo.png" alt="" width={48} height={47} className="w-12 h-auto" />
        </Link>
        {droite}
      </div>
    </header>
  );
}

// Les initiales de l'athlète, qui ouvrent son compte (maquette « Compte » de l'app payante).
export function PastilleCompte({ href, initiales }: { href: string; initiales: string }) {
  return (
    <Link href={href} aria-label="Ton compte"
      className="w-9 h-9 rounded-full bg-[#E1EFEA] text-teal-dark flex items-center justify-center text-[0.8125rem] font-bold shrink-0">
      {initiales}
    </Link>
  );
}
