import { couperLAlerte, signatureValide } from '@/lib/app/alerteOuverture';
import { supabaseConfigure } from '@/lib/app/supabase';

// Couper le rappel d'une course (le lien au pied de l'e-mail). Le lien ouvre une page avec un bouton : seul le bouton (POST)
// coupe, pour qu'un lien lu d'avance par une messagerie ne coupe rien.
export const dynamic = 'force-dynamic';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const page = (corps: string) => new Response(
  `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Rappel d’ouverture</title></head>
<body style="margin:0;padding:48px 20px;background:#F3F7F0;font-family:Helvetica,Arial,sans-serif;color:#2F2D4E"><div style="max-width:480px;margin:0 auto;background:#fff;padding:28px">${corps}</div></body></html>`,
  { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
const lire = (u: URL) => ({ c: u.searchParams.get('c') ?? '', k: u.searchParams.get('k') ?? '' });

export async function GET(request: Request) {
  const { c, k } = lire(new URL(request.url));
  if (!UUID.test(c) || !signatureValide(c, k)) return page('<p>Ce lien n’est pas valable.</p>');
  return page(`<p style="line-height:1.55">Tu ne veux plus de rappel pour l’ouverture des inscriptions de cette course ?</p>
<form method="post" action="/api/alertes/arret?c=${c}&amp;k=${k}"><button type="submit" style="background:#0C6E5F;color:#fff;border:0;padding:14px 24px;font-weight:bold;font-size:16px;cursor:pointer">Couper ce rappel</button></form>`);
}

export async function POST(request: Request) {
  const { c, k } = lire(new URL(request.url));
  if (!UUID.test(c) || !signatureValide(c, k) || !supabaseConfigure()) return page('<p>Ce lien n’est pas valable.</p>');
  return page((await couperLAlerte(c)) ? '<p style="line-height:1.55">C’est fait : plus de rappel pour cette course.</p>' : '<p>Ça n’a pas abouti. Réessaie dans un moment.</p>');
}
