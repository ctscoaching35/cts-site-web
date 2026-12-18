import { NextResponse, type NextRequest } from 'next/server';
import { planOuvert } from '@/lib/planAcces';
import { planVenduPermis } from '@/lib/app/apercuLimite';
import { lireResumePlanVendu } from '@/lib/planVendu';
import { jourParis } from '@/lib/apercu';

// La page « Ton plan » avant l'achat (687) : le questionnaire des neuf écrans, relayé au moteur avec le code du serveur.
// Même porte que le reste de l'achat (planOuvert, sinon 404). Rien n'est gardé ici.
const TAILLE_MAX = 500_000; // la trace lue (questionnaire.gpx) en fait l'essentiel

export async function POST(request: NextRequest) {
  if (!(await planOuvert())) return new NextResponse(null, { status: 404 });
  let questionnaire: Record<string, unknown>;
  try {
    const texte = await request.text();
    if (texte.length > TAILLE_MAX) throw new Error('taille');
    questionnaire = JSON.parse(texte)?.questionnaire;
    if (!questionnaire || typeof questionnaire !== 'object' || Array.isArray(questionnaire)) throw new Error('questionnaire');
  } catch {
    return NextResponse.json({ type: 'indisponible' }, { status: 400 });
  }
  if (!(await planVenduPermis(request.headers, 'resume'))) return NextResponse.json({ type: 'indisponible' }, { status: 429 });
  return NextResponse.json(await lireResumePlanVendu(questionnaire, jourParis()));
}
