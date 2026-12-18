import { NextResponse, type NextRequest } from 'next/server';
import { planOuvert } from '@/lib/planAcces';
import { planVenduPermis } from '@/lib/app/apercuLimite';
import { lirePositionsSL } from '@/lib/planVendu';
import { jourParis } from '@/lib/apercu';

// Les quatre positions de la sortie longue de départ (516), lues avant la question : la course et la formule seulement.
// Même porte que le reste de l'achat (planOuvert, sinon 404). Rien n'est gardé ici.
const TAILLE_MAX = 2_000;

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
  if (!(await planVenduPermis(request.headers, 'positions'))) return NextResponse.json({ type: 'indisponible' }, { status: 429 });
  return NextResponse.json(await lirePositionsSL(questionnaire, jourParis()));
}
