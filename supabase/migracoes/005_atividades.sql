-- ============================================================================
-- Sistema GGCCG — Migração 005: Registro de atividades (log do administrador).
-- Rode no SQL Editor do Supabase do GGCCG, DEPOIS da 001 a 004.
-- Pode ser rodada mais de uma vez.
--
-- O banco já guarda, desde a 001, toda inclusão, alteração e exclusão nas PCFs,
-- ajustes, alertas, regras, configuração de unidades e usuários (tabela "auditoria",
-- com quem, quando, antes e depois). Esta migração:
--   * passa a registrar também as sugestões;
--   * registra o que o banco não vê sozinho: entrada e saída do sistema, primeiro
--     acesso do dia, troca da própria senha e ações da tela Usuários e Unidades;
--   * cria a consulta "vw_atividades", que traduz a trilha para a tela Registro
--     de atividades;
--   * deixa a trilha visível só para o administrador. Ninguém altera nem apaga
--     registros da trilha pelo sistema.
-- ============================================================================

-- Sugestões também entram na trilha.
drop trigger if exists tg_auditoria on sugestoes;
create trigger tg_auditoria after insert or update or delete on sugestoes for each row execute function registrar_auditoria();

create index if not exists auditoria_em on auditoria (em desc);
create index if not exists auditoria_por on auditoria (por, em desc);

-- Só o administrador lê a trilha. Não há permissão de alterar nem de apagar.
drop policy if exists leitura on auditoria;
create policy leitura on auditoria for select using (perfil_atual() = 'admin');
revoke insert, update, delete on auditoria from anon, authenticated;

-- ---------------------------------------------------------------- ações registradas pela tela
-- Entrada e saída, acesso do dia, troca de senha, usuários e unidades.
-- Quem fez é sempre o usuário logado (não vem da tela). Senhas nunca são gravadas.
create or replace function registrar_atividade(p_acao text, p_descricao text default null, p_alvo text default null, p_detalhes jsonb default '{}'::jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare cab json; ip text; hoje date := (now() at time zone 'America/Recife')::date;
begin
  if auth.uid() is null then return; end if;
  if p_acao not in ('login', 'acesso', 'logout', 'senha_propria',
                    'usuario_criado', 'usuario_excluido', 'usuario_senha', 'usuario_link',
                    'unidades_sincronizadas', 'unidade_incluida') then
    raise exception 'Ação não reconhecida no registro de atividades.';
  end if;
  if p_acao <> 'logout' and perfil_atual() is null then return; end if;   -- acesso não liberado: nada a registrar
  -- "acesso" é o primeiro uso do dia de quem já estava logado: um por pessoa por dia.
  if p_acao = 'acesso' and exists (select 1 from auditoria where por = auth.uid() and tabela = 'sistema'
       and acao in ('acesso', 'login') and (em at time zone 'America/Recife')::date = hoje) then
    return;
  end if;
  if pg_column_size(p_detalhes) > 4000 then p_detalhes := '{}'::jsonb; end if;
  begin cab := current_setting('request.headers', true)::json; exception when others then cab := null; end;
  ip := nullif(trim(split_part(coalesce(cab->>'x-forwarded-for', cab->>'cf-connecting-ip', cab->>'x-real-ip', ''), ',', 1)), '');
  insert into auditoria (tabela, registro, acao, depois)
  values ('sistema', left(p_alvo, 200), p_acao,
          coalesce(p_detalhes, '{}'::jsonb) - 'senha' || jsonb_strip_nulls(jsonb_build_object(
            'descricao', left(p_descricao, 500), 'alvo', left(p_alvo, 200),
            'ip', ip, 'navegador', left(cab->>'user-agent', 300))));
end $$;
revoke all on function registrar_atividade(text, text, text, jsonb) from public, anon;
grant execute on function registrar_atividade(text, text, text, jsonb) to authenticated;

-- ---------------------------------------------------------------- consulta da tela
-- Uma linha por ação, com área, tipo de evento, alvo (unidade · competência, usuário,
-- regra...) e os campos que mudaram. Respeita as regras de acesso de quem consulta.
create or replace view vw_atividades with (security_invoker = true) as
select a.id, a.em, a.por,
       coalesce(pf.nome, pf.email, case when a.por is null then 'Sistema' else 'Usuário removido' end) as por_nome,
       pf.perfil as por_perfil,
       a.tabela, a.acao, a.registro, a.antes, a.depois,
       x.area, x.evento, x.alvo,
       (x.evento in ('alerta_gerado', 'pcf_substituida', 'sugestao_email')
         or (a.tabela = 'perfis' and a.por is null)
         or (x.evento = 'pcf_dados' and x.campos <@ array['situacao_alertas', 'status_antes_substituicao'])) as automatico,
       x.campos,
       lower(concat_ws(' ', coalesce(pf.nome, pf.email), x.alvo, x.evento, a.depois->>'descricao', a.depois->>'justificativa',
                       a.depois->>'titulo', a.depois->>'exclusao_justificativa', a.registro)) as texto
from auditoria a
left join perfis pf on pf.id = a.por
cross join lateral (select coalesce(a.depois, a.antes) as l) r
cross join lateral (
  select coalesce(array_agg(k order by k), '{}') as campos
  from jsonb_object_keys(coalesce(a.depois, '{}'::jsonb)) k
  where a.acao = 'UPDATE' and k not in ('atualizado_em', 'atualizado_por')
    and (a.depois -> k) is distinct from (a.antes -> k)
) c
left join pcfs pp on a.tabela in ('ajustes', 'alertas') and pp.id::text = r.l->>'pcf_id'
left join unidades un on un.codigo = coalesce(case when a.tabela = 'pcfs' then r.l->>'unidade_codigo' end, pp.unidade_codigo,
                                              case when a.tabela = 'unidades_config' then r.l->>'unidade_codigo' end)
cross join lateral (
  select
    case a.tabela
      when 'pcfs' then 'pcf' when 'ajustes' then 'ajuste' when 'alertas' then 'alerta' when 'regras' then 'regra'
      when 'unidades_config' then 'unidade' when 'perfis' then 'usuario' when 'sugestoes' then 'sugestao'
      when 'sistema' then case when a.acao in ('login', 'acesso', 'logout', 'senha_propria') then 'acesso'
                               when a.acao like 'usuario%' then 'usuario' else 'unidade' end
      else a.tabela end as area,
    case
      when a.tabela = 'sistema' then a.acao
      when a.tabela = 'pcfs' then case
        when a.acao = 'INSERT' then 'pcf_registrada'
        when a.acao = 'DELETE' then 'pcf_apagada'
        when a.depois->>'status' is distinct from a.antes->>'status' then case a.depois->>'status'
          when 'excluida' then 'pcf_excluida' when 'substituida' then 'pcf_substituida'
          when 'publicada' then 'pcf_publicada' else 'pcf_situacao' end
        else 'pcf_dados' end
      when a.tabela = 'ajustes' then case
        when a.acao = 'INSERT' then 'ajuste_incluido'
        when (a.antes->>'ativo')::boolean and not (a.depois->>'ativo')::boolean then 'ajuste_desativado'
        else 'ajuste_alterado' end
      when a.tabela = 'alertas' then case
        when a.acao = 'INSERT' then 'alerta_gerado'
        when a.acao = 'DELETE' then 'alerta_apagado'
        when a.depois->>'status' is distinct from a.antes->>'status' then 'alerta_' || (a.depois->>'status')
        else 'alerta_alterado' end
      when a.tabela = 'regras' then case when a.acao = 'INSERT' then 'regra_incluida' else 'regra_alterada' end
      when a.tabela = 'unidades_config' then 'unidade_configurada'
      when a.tabela = 'perfis' then case
        when a.acao = 'INSERT' then 'usuario_cadastrado'
        when coalesce((a.depois->>'excluido')::boolean, false) and not coalesce((a.antes->>'excluido')::boolean, false) then 'usuario_excluido'
        when a.depois->>'perfil' is distinct from a.antes->>'perfil' then 'usuario_perfil'
        when a.depois->>'ativo' is distinct from a.antes->>'ativo' then case when (a.depois->>'ativo')::boolean then 'usuario_liberado' else 'usuario_suspenso' end
        else 'usuario_dados' end
      when a.tabela = 'sugestoes' then case
        when a.acao = 'INSERT' then 'sugestao_enviada'
        when a.acao = 'DELETE' then 'sugestao_excluida'
        when a.depois->>'status' is distinct from a.antes->>'status' or a.depois->>'resposta' is distinct from a.antes->>'resposta' then 'sugestao_respondida'
        else 'sugestao_email' end
      else lower(a.tabela || '_' || a.acao) end as evento,
    case
      when a.tabela = 'sistema' then a.depois->>'alvo'
      when a.tabela in ('pcfs', 'ajustes', 'alertas') then concat_ws(' · ', coalesce(un.sigla, un.nome, r.l->>'unidade_codigo', pp.unidade_codigo),
             to_char(coalesce((r.l->>'competencia')::date, pp.competencia), 'MM/YYYY'),
             'v' || coalesce(r.l->>'versao', pp.versao::text))
      when a.tabela = 'unidades_config' then coalesce(un.sigla || ' · ' || un.nome, un.nome, r.l->>'unidade_codigo')
      when a.tabela = 'perfis' then concat_ws(' · ', r.l->>'nome', r.l->>'email')
      when a.tabela = 'regras' then concat_ws(' · ', r.l->>'codigo', left(r.l->>'descricao', 80))
      when a.tabela = 'sugestoes' then concat_ws(' · ', 'Sugestão nº ' || (r.l->>'numero'), r.l->>'titulo')
      else a.registro end as alvo,
    c.campos
) x;
grant select on vw_atividades to authenticated;
