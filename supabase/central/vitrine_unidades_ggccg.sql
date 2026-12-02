-- ============================================================================
-- APLICAR NO SUPABASE DO SEI MONITOR (a base única), NÃO no do GGCCG.
-- Cria a "vitrine" somente leitura que outros sistemas usam para ler unidades,
-- OSS e contrato vigente, sem login no SEI Monitor e sem poder alterar nada.
--
-- Como funciona: cada sistema recebe uma chave própria. A função só responde a
-- quem apresenta uma chave cadastrada e ativa. A chave fica guardada como
-- impressão digital (hash), nunca em texto.
-- Pode ser rodada mais de uma vez.
-- ============================================================================
create extension if not exists pgcrypto;

create table if not exists cad_vitrine_chaves (
  sistema text primary key,
  chave_hash text not null,
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  ultimo_uso timestamptz
);
alter table cad_vitrine_chaves enable row level security;  -- ninguém lê pela API
revoke all on cad_vitrine_chaves from anon, authenticated;

create or replace function vitrine_unidades(p_sistema text, p_chave text)
returns setof jsonb
language plpgsql security definer set search_path = public, extensions as $$
begin
  if not exists (
    select 1 from cad_vitrine_chaves
    where sistema = p_sistema and ativo and chave_hash = encode(digest(p_chave, 'sha256'), 'hex')
  ) then
    raise exception 'Chave da vitrine inválida para o sistema %', p_sistema using errcode = '28000';
  end if;
  update cad_vitrine_chaves set ultimo_uso = now() where sistema = p_sistema;
  -- Lê a mesma visão que o SEI Monitor usa (unidade + contrato vigente + OSS).
  return query select to_jsonb(v) from vw_cad_unidades v;
end $$;

revoke all on function vitrine_unidades(text, text) from public;
grant execute on function vitrine_unidades(text, text) to anon, authenticated;

-- ----------------------------------------------------------------------------
-- Depois de rodar o bloco acima, cadastre a chave do GGCCG (troque o texto abaixo
-- por uma senha longa que só você conhece e guarde-a: ela vai na função de
-- sincronização do Supabase do GGCCG).
--
-- insert into cad_vitrine_chaves (sistema, chave_hash)
-- values ('ggccg', encode(digest('TROQUE-POR-UMA-CHAVE-LONGA', 'sha256'), 'hex'))
-- on conflict (sistema) do update set chave_hash = excluded.chave_hash, ativo = true;
-- ----------------------------------------------------------------------------
