-- Modelin düşünmesi kapatılabiliyor mu: mandatory (kapatılamaz), optional, none (düşünmeyen model).
-- Hızlı sohbette düşünme kapatılır; "mandatory" modeller o istekte atlanır.
alter table public.model_pool add column reasoning text check (reasoning in ('mandatory', 'optional', 'none'));
