-- ============================================================================
-- Sistema GGCCG — Monitoramento Financeiro dos Contratos de Gestão
-- Migração 001: estrutura do banco (rode no SQL Editor do Supabase do sistema).
-- Pode ser rodada mais de uma vez sem duplicar nada.
--
-- Regras de ouro:
--   * a unidade é identificada pelo CÓDIGO da base única do SEI Monitor (ex.: un_001);
--   * a PCF nunca é apagada: uma nova versão substitui a anterior, que fica no histórico;
--   * registro feito por engano (upload errado) é EXCLUÍDO com motivo: some das telas,
--     mas fica guardado com quem, quando e por quê (consulta só da gestão);
--   * todo ajuste da análise é formal (tipo, valor, justificativa, SEI, autor);
--   * toda alteração relevante fica na trilha de auditoria (quem, quando, antes e depois).
-- ============================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- perfis
create table if not exists perfis (
  id uuid primary key references auth.users(id) on delete cascade,
  nome text,
  email text,
  perfil text not null default 'leitura' check (perfil in ('admin', 'gestora', 'analista', 'leitura')),
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);

-- Cria o perfil automaticamente quando alguém é cadastrado no Auth.
-- O primeiro usuário do sistema vira administrador. Os demais nascem BLOQUEADOS
-- (ativo = false) e só enxergam dados depois que a gestão os libera na tela Usuários.
create or replace function criar_perfil_novo_usuario() returns trigger
language plpgsql security definer set search_path = public as $$
declare primeiro boolean;
begin
  primeiro := (select count(*) from perfis) = 0;
  insert into perfis (id, email, nome, perfil, ativo)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'nome', split_part(new.email, '@', 1)),
          case when primeiro then 'admin' else 'leitura' end, primeiro)
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists tg_novo_usuario on auth.users;
create trigger tg_novo_usuario after insert on auth.users for each row execute function criar_perfil_novo_usuario();

create or replace function perfil_atual() returns text
language sql stable security definer set search_path = public as $$
  select perfil from perfis where id = auth.uid() and ativo
$$;
create or replace function eh_gestao() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(perfil_atual() in ('admin', 'gestora'), false)
$$;
create or replace function pode_analisar() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(perfil_atual() in ('admin', 'gestora', 'analista'), false)
$$;

-- ---------------------------------------------------------------- unidades (espelho da base única)
-- Cópia SOMENTE LEITURA da base única do SEI Monitor. Atualizada pela função
-- "sincronizar-unidades" (ou pelo administrador, enquanto a vitrine não estiver no ar).
create table if not exists unidades (
  codigo text primary key,            -- código fixo da base única (un_001…)
  nome text not null,
  sigla text,
  tipo text,
  porte text,
  municipio text,
  oss_codigo text,
  oss_sigla text,
  oss_nome text,
  contrato_numero text,
  contrato_modalidade text,
  contrato_inicio date,
  contrato_fim date,
  valor_mensal numeric(16, 2),
  valor_global numeric(16, 2),
  ativo boolean not null default true,
  origem text not null default 'base_unica' check (origem in ('base_unica', 'manual')),
  sincronizado_em timestamptz
);

-- Configuração própria do GGCCG para cada unidade (não é sobrescrita pela sincronização).
create table if not exists unidades_config (
  unidade_codigo text primary key references unidades(codigo),
  monitorada boolean not null default false,  -- entra no painel e na fila
  piloto boolean not null default false,
  analista_id uuid references perfis(id),
  base_provisao numeric(16, 2),               -- média dos ordenados do ano anterior (Portaria 091/2026)
  observacoes text,
  atualizado_em timestamptz not null default now()
);

-- ---------------------------------------------------------------- regras
create table if not exists regras (
  codigo text primary key,
  grupo text not null,
  descricao text not null,
  gravidade text not null check (gravidade in ('bloqueante', 'atencao', 'informativo')),
  ativa boolean not null default true,
  parametros jsonb not null default '{}'::jsonb,
  atualizado_por uuid references perfis(id),
  atualizado_em timestamptz not null default now()
);

-- ---------------------------------------------------------------- PCF
create table if not exists pcfs (
  id uuid primary key default gen_random_uuid(),
  unidade_codigo text not null references unidades(codigo),
  competencia date not null check (extract(day from competencia) = 1),
  versao int not null default 1,
  status text not null default 'em_analise'
    check (status in ('em_analise', 'pendencia_oss', 'parecer', 'publicada', 'substituida', 'excluida')),
  status_antes_substituicao text,    -- para restaurar a versão anterior se a nova for excluída
  situacao_alertas text check (situacao_alertas in ('ok', 'atencao', 'bloqueante')),
  data_entrega date,                 -- data em que a OSS anexou no SIPEF
  data_conferencia_sipef date,       -- data em que o analista conferiu a validade no SIPEF
  modelo text,                       -- versão do modelo da PCF lida do arquivo
  excel_nome text, excel_hash text,
  pdf_nome text, pdf_hash text, pdf_tipo text check (pdf_tipo in ('texto', 'imagem', 'misto')), pdf_paginas int,
  sei_processo text, sei_documento text,
  meta jsonb not null default '{}'::jsonb,          -- cabeçalho lido do Excel
  certificado jsonb not null default '{}'::jsonb,   -- envelope e signatários
  conferencia jsonb not null default '{}'::jsonb,   -- resumo da conferência Excel × PDF
  parecer_texto text,
  analista_id uuid references perfis(id),
  criado_por uuid references perfis(id) default auth.uid(),
  criado_em timestamptz not null default now(),
  publicado_por uuid references perfis(id),
  publicado_em timestamptz,
  -- exclusão por engano (upload errado): o registro some das telas, mas fica guardado
  exclusao_motivo text,
  exclusao_justificativa text,
  excluido_por uuid references perfis(id),
  excluido_em timestamptz,
  unique (unidade_codigo, competencia, versao),
  check (status <> 'excluida' or (exclusao_motivo is not null and length(trim(coalesce(exclusao_justificativa, ''))) >= 10))
);
-- Só uma versão "valendo" por unidade e competência.
create unique index if not exists pcfs_vigente on pcfs (unidade_codigo, competencia) where status not in ('substituida', 'excluida');
create index if not exists pcfs_comp on pcfs (competencia);

create table if not exists pcf_valores (
  pcf_id uuid not null references pcfs(id) on delete cascade,
  chave text not null,
  valor numeric(20, 6),          -- valor declarado no Excel
  valor_pdf numeric(20, 6),      -- valor lido no PDF (quando lido)
  situacao_pdf text,             -- ok | divergente | nao_lido | nao_localizado
  primary key (pcf_id, chave)
);

-- Ajustes formais da análise (glosas e demais ajustes).
create table if not exists ajustes (
  id uuid primary key default gen_random_uuid(),
  pcf_id uuid not null references pcfs(id),
  tipo text not null check (tipo in (
    'juros_multa', 'processos_judiciais', 'glosa_folha', 'glosa_simulacao_rescisao', 'glosa_estoque',
    'glosa_prestacao_servico', 'glosa_provisoes', 'ajuste_turnover', 'investimento', 'ajuste_receita', 'outro')),
  chave text,                     -- rubrica afetada (opcional)
  valor numeric(16, 2) not null,  -- despesas não acatadas: valor positivo; ajuste de receita: com sinal
  justificativa text not null check (length(trim(justificativa)) >= 5),
  sei text,
  ativo boolean not null default true,  -- ajuste não se apaga: desativa-se, com registro na auditoria
  criado_por uuid references perfis(id) default auth.uid(),
  criado_em timestamptz not null default now()
);

create table if not exists alertas (
  id uuid primary key default gen_random_uuid(),
  pcf_id uuid not null references pcfs(id) on delete cascade,
  regra text not null references regras(codigo),
  gravidade text not null check (gravidade in ('bloqueante', 'atencao', 'informativo')),
  titulo text not null,
  detalhe text,
  chave text,
  valor_a numeric(20, 6),
  valor_b numeric(20, 6),
  pagina_pdf int,
  recorte text,                   -- imagem (PNG em base64) da linha do PDF, quando houver
  requer_confirmacao boolean not null default false,
  status text not null default 'aberto' check (status in ('aberto', 'confirmado', 'descartado')),
  justificativa text,
  decidido_por uuid references perfis(id),
  decidido_em timestamptz,
  criado_em timestamptz not null default now(),
  check (status <> 'descartado' or length(trim(coalesce(justificativa, ''))) >= 5)
);
create index if not exists alertas_pcf on alertas (pcf_id);

-- Linha do tempo da PCF (o que aconteceu, por quem e quando).
create table if not exists eventos (
  id bigint generated always as identity primary key,
  pcf_id uuid not null references pcfs(id) on delete cascade,
  tipo text not null,
  descricao text,
  por uuid references perfis(id) default auth.uid(),
  em timestamptz not null default now()
);

-- ---------------------------------------------------------------- auditoria
create table if not exists auditoria (
  id bigint generated always as identity primary key,
  tabela text not null,
  registro text,
  acao text not null,
  antes jsonb,
  depois jsonb,
  por uuid default auth.uid(),
  em timestamptz not null default now()
);
create or replace function registrar_auditoria() returns trigger
language plpgsql security definer set search_path = public as $$
declare chave text;
begin
  chave := coalesce(
    case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end ->> 'id',
    case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end ->> 'codigo',
    case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end ->> 'unidade_codigo');
  insert into auditoria (tabela, registro, acao, antes, depois)
  values (tg_table_name, chave, tg_op,
          case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) - 'recorte' end,
          case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) - 'recorte' end);
  return coalesce(new, old);
end $$;
do $$ declare t text; begin
  foreach t in array array['pcfs', 'ajustes', 'alertas', 'regras', 'unidades_config', 'perfis'] loop
    execute format('drop trigger if exists tg_auditoria on %I', t);
    execute format('create trigger tg_auditoria after insert or update or delete on %I for each row execute function registrar_auditoria()', t);
  end loop;
end $$;

-- ---------------------------------------------------------------- regras de negócio no banco
-- Mudança de status: publicar exige gestora/admin e nenhum alerta bloqueante em aberto.
create or replace function validar_status_pcf() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.status = 'excluida' then
    raise exception 'Este registro foi excluído e não pode mais ser alterado.';
  end if;
  -- Restauração automática da versão anterior quando a nova é excluída (ver restaurar_versao_anterior).
  if old.status = 'substituida' and current_setting('ggccg.restaurando', true) = 'sim' then
    return new;
  end if;
  if new.status is distinct from old.status then
    if new.status = 'excluida' then
      if old.status not in ('em_analise', 'pendencia_oss', 'parecer') then
        raise exception 'Só é possível excluir PCF em análise, em pendência com a OSS ou em parecer. PCF publicada precisa ser reaberta pela gestora antes.';
      end if;
      if not pode_analisar() then raise exception 'O seu perfil não pode excluir registros.'; end if;
      if old.status = 'parecer' and not eh_gestao() then
        raise exception 'Na fase de parecer, só a gestora ou o administrador excluem o registro.';
      end if;
      if not eh_gestao() and old.criado_por is distinct from auth.uid() then
        raise exception 'Só quem registrou a PCF (ou a gestão) pode excluí-la.';
      end if;
      if new.exclusao_motivo is null or length(trim(coalesce(new.exclusao_justificativa, ''))) < 10 then
        raise exception 'Informe o motivo e a justificativa da exclusão (mínimo de 10 caracteres).';
      end if;
      new.excluido_por := auth.uid(); new.excluido_em := now();
      insert into eventos (pcf_id, tipo, descricao)
        values (new.id, 'exclusao', 'Registro excluído (' || new.exclusao_motivo || '): ' || left(new.exclusao_justificativa, 300));
      return new;
    end if;
    if new.status = 'publicada' then
      if not eh_gestao() then raise exception 'Só a gestora ou o administrador publicam a PCF.'; end if;
      if exists (select 1 from alertas a where a.pcf_id = new.id and a.gravidade = 'bloqueante' and a.status <> 'descartado') then
        raise exception 'Há alerta bloqueante em aberto ou confirmado. Resolva-o (ou peça nova versão à OSS) antes de publicar.';
      end if;
      new.publicado_por := auth.uid(); new.publicado_em := now();
    end if;
    if old.status = 'publicada' and new.status <> 'substituida' and not eh_gestao() then
      raise exception 'PCF publicada só pode ser reaberta pela gestora.';
    end if;
    insert into eventos (pcf_id, tipo, descricao) values (new.id, 'status', old.status || ' → ' || new.status);
  end if;
  return new;
end $$;
drop trigger if exists tg_status_pcf on pcfs;
create trigger tg_status_pcf before update on pcfs for each row execute function validar_status_pcf();

-- Exclusão de uma versão: a versão anterior (se houver) volta a valer, com o status que tinha.
create or replace function restaurar_versao_anterior() returns trigger
language plpgsql security definer set search_path = public as $$
declare ant uuid;
begin
  if new.status = 'excluida' and old.status is distinct from 'excluida' then
    select id into ant from pcfs
      where unidade_codigo = new.unidade_codigo and competencia = new.competencia and status = 'substituida'
      order by versao desc limit 1;
    if ant is not null then
      perform set_config('ggccg.restaurando', 'sim', true);
      update pcfs set status = coalesce(status_antes_substituicao, 'em_analise'), status_antes_substituicao = null where id = ant;
      perform set_config('ggccg.restaurando', '', true);
      insert into eventos (pcf_id, tipo, descricao)
        values (ant, 'status', 'Versão restaurada: a versão ' || new.versao || ' foi excluída por engano de registro.');
    end if;
  end if;
  return null;
end $$;
drop trigger if exists tg_restaurar_versao on pcfs;
create trigger tg_restaurar_versao after update on pcfs for each row execute function restaurar_versao_anterior();

-- Nova versão: a anterior passa a "substituida" automaticamente.
create or replace function registrar_nova_versao() returns trigger
language plpgsql security definer set search_path = public as $$
declare v int;
begin
  select coalesce(max(versao), 0) + 1 into v from pcfs where unidade_codigo = new.unidade_codigo and competencia = new.competencia;
  new.versao := v;
  update pcfs set status_antes_substituicao = status, status = 'substituida'
    where unidade_codigo = new.unidade_codigo and competencia = new.competencia and status not in ('substituida', 'excluida');
  return new;
end $$;
drop trigger if exists tg_nova_versao on pcfs;
create trigger tg_nova_versao before insert on pcfs for each row execute function registrar_nova_versao();

-- Ajuste e alerta: só em PCF que ainda não foi publicada.
create or replace function bloquear_se_publicada() returns trigger
language plpgsql security definer set search_path = public as $$
declare st text;
begin
  select status into st from pcfs where id = coalesce(new.pcf_id, old.pcf_id);
  if st in ('publicada', 'substituida', 'excluida') and tg_table_name = 'ajustes' then
    raise exception 'Esta PCF já foi publicada, substituída ou excluída: os ajustes não podem mais ser alterados.';
  end if;
  return coalesce(new, old);
end $$;
drop trigger if exists tg_bloqueio_ajustes on ajustes;
create trigger tg_bloqueio_ajustes before insert or update or delete on ajustes for each row execute function bloquear_se_publicada();

-- Ajuste não se apaga (só se desativa).
create or replace function impedir_exclusao() returns trigger language plpgsql as $$
begin raise exception 'Registros desta tabela não são apagados; desative-os.'; end $$;
drop trigger if exists tg_sem_exclusao on ajustes;
create trigger tg_sem_exclusao before delete on ajustes for each row execute function impedir_exclusao();
drop trigger if exists tg_sem_exclusao on pcfs;
create trigger tg_sem_exclusao before delete on pcfs for each row execute function impedir_exclusao();

-- Decisão sobre alerta: carimba quem decidiu e quando.
create or replace function carimbar_decisao() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status is distinct from old.status then
    new.decidido_por := auth.uid(); new.decidido_em := now();
    insert into eventos (pcf_id, tipo, descricao) values (new.pcf_id, 'alerta', new.regra || ' ' || new.status || ': ' || left(new.titulo, 120));
  end if;
  return new;
end $$;
drop trigger if exists tg_decisao on alertas;
create trigger tg_decisao before update on alertas for each row execute function carimbar_decisao();

-- ---------------------------------------------------------------- visões
-- Resultado declarado (PCF) e apurado (PCF + ajustes da SES), por PCF vigente.
create or replace view vw_resultados with (security_invoker = true) as
with v as (
  select pcf_id,
    max(valor) filter (where chave = 'rec.total') as receita,
    max(valor) filter (where chave = 'rec.total_repasses') as repasses,
    max(valor) filter (where chave = 'res.desp_antes') as despesa_antes,
    max(valor) filter (where chave = 'res.resultado_antes') as resultado_antes,
    max(valor) filter (where chave = 'res.saldo_prov_mes') as saldo_provisoes,
    max(valor) filter (where chave = 'res.desp_apos') as despesa_apos,
    max(valor) filter (where chave = 'res.resultado_apos') as resultado_apos,
    max(valor) filter (where chave = 'rh.total') as rh_total,
    max(valor) filter (where chave = 'cc.fim') as conta_corrente_fim,
    max(valor) filter (where chave = 'aplic.fim') as aplicacoes_fim,
    max(valor) filter (where chave = 'prov.fim') as provisoes_fim
  from pcf_valores group by pcf_id
), a as (
  select pcf_id,
    coalesce(sum(valor) filter (where tipo <> 'ajuste_receita'), 0) as despesas_nao_acatadas,
    coalesce(sum(valor) filter (where tipo = 'ajuste_receita'), 0) as ajuste_receita
  from ajustes where ativo group by pcf_id
)
select p.id as pcf_id, p.unidade_codigo, p.competencia, p.versao, p.status, p.situacao_alertas,
  v.receita, v.repasses, v.despesa_antes, v.resultado_antes, v.saldo_provisoes, v.despesa_apos, v.resultado_apos,
  v.rh_total, v.conta_corrente_fim, v.aplicacoes_fim, v.provisoes_fim,
  coalesce(a.despesas_nao_acatadas, 0) as despesas_nao_acatadas,
  coalesce(a.ajuste_receita, 0) as ajuste_receita,
  (v.receita + coalesce(a.ajuste_receita, 0)) - (v.despesa_apos - coalesce(a.despesas_nao_acatadas, 0)) as resultado_apurado,
  case when v.repasses > 0 then v.despesa_apos / v.repasses end as execucao_financeira
from pcfs p join v on v.pcf_id = p.id left join a on a.pcf_id = p.id
where p.status not in ('substituida', 'excluida');

-- Painel: uma linha por PCF vigente, com contagem de alertas que ainda pedem atenção.
create or replace view vw_painel with (security_invoker = true) as
select p.id as pcf_id, p.unidade_codigo, u.nome as unidade_nome, u.sigla as unidade_sigla, u.tipo as unidade_tipo, u.porte,
  u.oss_sigla, p.competencia, p.versao, p.status, p.situacao_alertas, p.data_entrega, p.data_conferencia_sipef,
  p.analista_id, pf.nome as analista_nome, p.criado_em,
  count(al.id) filter (where al.status = 'aberto' and al.gravidade = 'bloqueante') as bloqueantes_abertos,
  count(al.id) filter (where al.status = 'aberto' and al.gravidade = 'atencao') as atencao_abertos,
  count(al.id) filter (where al.status = 'aberto') as alertas_abertos,
  r.resultado_antes, r.resultado_apos, r.resultado_apurado, r.execucao_financeira
from pcfs p
join unidades u on u.codigo = p.unidade_codigo
left join perfis pf on pf.id = p.analista_id
left join alertas al on al.pcf_id = p.id
left join vw_resultados r on r.pcf_id = p.id
where p.status not in ('substituida', 'excluida')
group by p.id, u.codigo, pf.nome, r.resultado_antes, r.resultado_apos, r.resultado_apurado, r.execucao_financeira;

-- ---------------------------------------------------------------- RLS (quem pode o quê)
alter table perfis enable row level security;
alter table unidades enable row level security;
alter table unidades_config enable row level security;
alter table regras enable row level security;
alter table pcfs enable row level security;
alter table pcf_valores enable row level security;
alter table ajustes enable row level security;
alter table alertas enable row level security;
alter table eventos enable row level security;
alter table auditoria enable row level security;

do $$ declare t text; begin
  foreach t in array array['perfis', 'unidades', 'unidades_config', 'regras', 'pcfs', 'pcf_valores', 'ajustes', 'alertas', 'eventos'] loop
    execute format('drop policy if exists leitura on %I', t);
    execute format('create policy leitura on %I for select using (perfil_atual() is not null)', t);
  end loop;
end $$;
-- Cada pessoa sempre enxerga o próprio perfil (para a tela avisar "aguardando liberação").
drop policy if exists proprio on perfis;
create policy proprio on perfis for select using (id = auth.uid());
drop policy if exists leitura on auditoria;
create policy leitura on auditoria for select using (eh_gestao());

-- Perfis: cada um edita o próprio nome; a gestão altera perfis.
drop policy if exists escrita on perfis;
create policy escrita on perfis for update using (eh_gestao() or id = auth.uid())
  with check (eh_gestao() or (id = auth.uid() and perfil = (select perfil from perfis p where p.id = auth.uid())));
-- Unidades: só administrador (a sincronização usa a chave de serviço e não passa pelo RLS).
drop policy if exists escrita on unidades;
create policy escrita on unidades for all using (perfil_atual() = 'admin') with check (perfil_atual() = 'admin');
drop policy if exists escrita on unidades_config;
create policy escrita on unidades_config for all using (eh_gestao()) with check (eh_gestao());
drop policy if exists escrita on regras;
create policy escrita on regras for update using (eh_gestao()) with check (eh_gestao());
-- PCF: analistas incluem e analisam; gestão faz tudo.
drop policy if exists inclusao on pcfs;
create policy inclusao on pcfs for insert with check (pode_analisar());
drop policy if exists alteracao on pcfs;
create policy alteracao on pcfs for update using (pode_analisar()) with check (pode_analisar());
drop policy if exists escrita on pcf_valores;
create policy escrita on pcf_valores for insert with check (pode_analisar());
drop policy if exists escrita_upd on pcf_valores;
create policy escrita_upd on pcf_valores for update using (pode_analisar());
drop policy if exists escrita on ajustes;
create policy escrita on ajustes for insert with check (pode_analisar());
drop policy if exists escrita_upd on ajustes;
create policy escrita_upd on ajustes for update using (pode_analisar());
drop policy if exists escrita on alertas;
create policy escrita on alertas for insert with check (pode_analisar());
drop policy if exists escrita_upd on alertas;
create policy escrita_upd on alertas for update using (pode_analisar());
drop policy if exists escrita on eventos;
create policy escrita on eventos for insert with check (pode_analisar());

grant usage on schema public to anon, authenticated;
grant select, insert, update on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant select on vw_resultados, vw_painel to authenticated;
revoke all on auditoria from anon;
