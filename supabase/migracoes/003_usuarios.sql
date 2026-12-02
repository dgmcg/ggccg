-- ============================================================================
-- Sistema GGCCG — Migração 003: gestão de usuários dentro do sistema.
-- Rode no SQL Editor do Supabase do GGCCG, DEPOIS da 001 e da 002.
-- Pode ser rodada mais de uma vez.
--
-- O que muda:
--   * o administrador e a gestora cadastram, editam, excluem e redefinem a senha
--     dos usuários pela tela Cadastros e regras → Usuários (com a função
--     "gerenciar-usuarios");
--   * usuário excluído perde o acesso, mas o nome continua no histórico das PCFs
--     (quem registrou, decidiu, publicou...). Por isso o perfil não é apagado:
--     fica marcado como excluído;
--   * regras de proteção valem no banco, e não só na tela.
-- ============================================================================

-- O perfil deixa de depender do login: ao excluir o login, o perfil fica no histórico.
alter table perfis drop constraint if exists perfis_id_fkey;
alter table perfis add column if not exists excluido boolean not null default false;
alter table perfis add column if not exists excluido_em timestamptz;
alter table perfis add column if not exists excluido_por uuid;

-- Usuário excluído ou desativado não tem perfil válido (não enxerga nada).
create or replace function perfil_atual() returns text
language sql stable security definer set search_path = public as $$
  select perfil from perfis where id = auth.uid() and ativo and not excluido
$$;

-- Proteções na alteração de perfis:
--   * quem não é da gestão só muda o próprio nome;
--   * ninguém muda o próprio perfil nem se desativa;
--   * só o administrador mexe em administradores (a gestora não cria, não promove,
--     não altera nem desativa administrador);
--   * sempre sobra pelo menos um administrador ativo;
--   * exclusão só pelo botão Excluir (função gerenciar-usuarios).
-- As chamadas sem usuário logado (função com chave de serviço, SQL Editor) passam.
create or replace function proteger_perfis() returns trigger
language plpgsql security definer set search_path = public as $$
declare eu text;
begin
  if auth.uid() is null then return new; end if;
  eu := perfil_atual();
  if old.excluido then raise exception 'Usuário excluído não pode ser alterado.'; end if;
  if new.excluido is distinct from old.excluido or new.id is distinct from old.id or new.email is distinct from old.email then
    raise exception 'Para excluir ou trocar o e-mail, use os botões da tela Usuários.';
  end if;
  if coalesce(eu, '') not in ('admin', 'gestora') then
    if new.perfil is distinct from old.perfil or new.ativo is distinct from old.ativo then
      raise exception 'Só a gestora ou o administrador alteram perfis e acessos.';
    end if;
    return new;
  end if;
  if old.id = auth.uid() and (new.perfil is distinct from old.perfil or new.ativo is distinct from old.ativo) then
    raise exception 'Você não pode mudar o próprio perfil nem desativar o próprio acesso.';
  end if;
  if eu = 'gestora' and (old.perfil = 'admin' or new.perfil = 'admin') then
    raise exception 'Só o administrador cria, altera ou desativa administradores.';
  end if;
  if old.perfil = 'admin' and old.ativo and (new.perfil <> 'admin' or not new.ativo)
     and not exists (select 1 from perfis where perfil = 'admin' and ativo and not excluido and id <> old.id) then
    raise exception 'É preciso manter pelo menos um administrador ativo.';
  end if;
  return new;
end $$;
drop trigger if exists tg_proteger_perfis on perfis;
create trigger tg_proteger_perfis before update on perfis for each row execute function proteger_perfis();

-- A tela Usuários lista também quem aguarda liberação; a gestão enxerga todos os perfis.
drop policy if exists gestao on perfis;
create policy gestao on perfis for select using (eh_gestao());
