-- CTS — test de vitesse critique : la table des zones d'un plan acceptait une D′ de 20 à 600 m seulement. Depuis le
-- 30/12/2026 (décision coach), un test qui se calcule s'enregistre ; hors de ces valeurs, l'app avertit sans refuser.
-- À exécuter une fois dans le projet Supabase : SQL Editor, coller, Run.
alter table public.zones drop constraint if exists zones_d_prime_m_check;
alter table public.zones add constraint zones_d_prime_m_check check (d_prime_m > 0);
