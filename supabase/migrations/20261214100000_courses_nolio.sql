-- CTS — l'app : une course saisie une seule fois (demande du coach du 14/12/2026). À exécuter une fois dans le projet
-- Supabase : SQL Editor, coller ce fichier, Run. Sans lui, rien ne casse : l'app lit toujours les courses de Nolio, mais
-- n'écrit rien dans Nolio.
--
-- courses_nolio : ce que l'app a écrit dans le calendrier Nolio d'un coaché, pour le corriger ou le retirer ensuite, et ne
-- jamais toucher à ce qu'elle n'a pas écrit. Lue et écrite par le serveur seul (aucune règle pour les comptes).

create table public.courses_nolio (
  compte_id uuid not null references public.comptes (id) on delete cascade,
  course_id uuid not null,
  nolio_id text not null check (char_length(nolio_id) between 1 and 60),
  empreinte text not null,
  ecrite_le timestamptz not null default now(),
  primary key (compte_id, course_id)
);
comment on table public.courses_nolio is 'Les compétitions que l''app a écrites dans Nolio depuis le calendrier d''un coaché.';

alter table public.courses_nolio enable row level security;
