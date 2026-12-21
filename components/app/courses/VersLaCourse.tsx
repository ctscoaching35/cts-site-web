'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import s from '../habillage/habillage.module.css';
import { Bandeau, Corps, Page, Titre } from '../habillage/Bandeau';
import { avecAncre } from '@/lib/app/modulesFiche';

// L'ancienne adresse d'une fiche (21/12/2026) : la fiche se lit désormais sur la page de sa course, dans le calendrier. Un
// lien gardé ou partagé y mène tout seul, et son ancre (#jour-j, #nutrition) déplie le bon module. Le serveur ne voit pas
// l'ancre d'une adresse : c'est le navigateur qui fait le dernier pas.
export default function VersLaCourse({ adresse }: { adresse: string }) {
  useEffect(() => { window.location.replace(avecAncre(adresse, window.location.hash)); }, [adresse]);
  return (
    <Page className={s.etroite}>
      <Bandeau retour={{ href: '/app/courses', libelle: 'Tes courses' }}>
        <Titre surtitre="Ta fiche de course" titre="Elle s’ouvre sur la page de sa course" />
      </Bandeau>
      <Corps><Link href={adresse} className={s.btn}>Ouvrir la page de la course</Link></Corps>
    </Page>
  );
}
