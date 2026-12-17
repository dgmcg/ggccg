-- ============================================================================
-- Sistema GGCCG — Migração 004: Sugestões de melhoria do sistema.
-- Rode no SQL Editor do Supabase do GGCCG, DEPOIS da 001, da 002 e da 003.
-- Pode ser rodada mais de uma vez.
--
-- O que muda:
--   * todo usuário ativo envia sugestões (melhoria, erro, nova funcionalidade),
--     com até 5 anexos: imagem, PDF, Word ou Excel, de até 10 MB cada;
--   * cada pessoa acompanha as próprias sugestões e a resposta do desenvolvedor;
--   * só o administrador vê todas, muda a situação e responde;
--   * os anexos ficam num espaço de arquivos PRIVADO ("sugestoes"): só o autor
--     e o administrador abrem;
--   * o aviso por e-mail ao desenvolvedor é feito pela função "notificar-sugestao".
-- ============================================================================

create table if not exists sugestoes (
  id uuid primary key default gen_random_uuid(),
  numero bigint generated always as identity unique,
  autor_id uuid not null default auth.uid(),
  autor_nome text,
  autor_email text,
  autor_perfil text,
  categoria text not null check (categoria in ('melhoria', 'erro', 'nova_funcao', 'outro')),
  tela text,
  titulo text not null check (char_length(titulo) between 5 and 150),
  descricao text not null check (char_length(descricao) between 10 and 10000),
  anexos jsonb not null default '[]'::jsonb check (jsonb_typeof(anexos) = 'array' and jsonb_array_length(anexos) <= 5),
  status text not null default 'nova' check (status in ('nova', 'em_analise', 'planejada', 'implementada', 'recusada')),
  resposta text,
  respondido_por uuid,
  respondido_em timestamptz,
  email_enviado_em timestamptz,
  email_erro text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index if not exists sugestoes_autor on sugestoes (autor_id, criado_em desc);
create index if not exists sugestoes_status on sugestoes (status, criado_em desc);

-- Na inclusão: autor, nome e data vêm do login (não da tela), a sugestão nasce "nova"
-- e os anexos precisam estar na pasta do próprio autor.
create or replace function preparar_sugestao() returns trigger
language plpgsql security definer set search_path = public as $$
declare p record; a jsonb;
begin
  if auth.uid() is null then return new; end if;   -- SQL Editor / chave de serviço
  select nome, email, perfil into p from perfis where id = auth.uid() and ativo and not excluido;
  if not found then raise exception 'Seu acesso não está liberado para enviar sugestões.'; end if;
  new.autor_id := auth.uid();
  new.autor_nome := p.nome; new.autor_email := p.email; new.autor_perfil := p.perfil;
  new.status := 'nova'; new.resposta := null; new.respondido_por := null; new.respondido_em := null;
  new.email_enviado_em := null; new.email_erro := null;
  new.criado_em := now(); new.atualizado_em := now();
  for a in select * from jsonb_array_elements(new.anexos) loop
    if coalesce(a->>'caminho', '') not like auth.uid()::text || '/' || new.id::text || '/%' then
      raise exception 'Anexo fora da pasta da sugestão.';
    end if;
  end loop;
  return new;
end $$;
drop trigger if exists tg_preparar_sugestao on sugestoes;
create trigger tg_preparar_sugestao before insert on sugestoes for each row execute function preparar_sugestao();

-- Na alteração: só o administrador muda (situação e resposta). O texto enviado
-- pelo autor não muda. A função de e-mail (chave de serviço) só grava o envio.
create or replace function proteger_sugestao() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return new; end if;
  if coalesce(perfil_atual(), '') <> 'admin' then
    raise exception 'Só o administrador do sistema altera as sugestões.';
  end if;
  if (new.autor_id, new.autor_nome, new.autor_email, new.categoria, new.tela, new.titulo, new.descricao, new.anexos, new.criado_em, new.numero)
     is distinct from (old.autor_id, old.autor_nome, old.autor_email, old.categoria, old.tela, old.titulo, old.descricao, old.anexos, old.criado_em, old.numero) then
    raise exception 'O conteúdo enviado pelo autor não pode ser alterado.';
  end if;
  if new.status is distinct from old.status or new.resposta is distinct from old.resposta then
    new.respondido_por := auth.uid(); new.respondido_em := now();
  end if;
  new.atualizado_em := now();
  return new;
end $$;
drop trigger if exists tg_proteger_sugestao on sugestoes;
create trigger tg_proteger_sugestao before update on sugestoes for each row execute function proteger_sugestao();

alter table sugestoes enable row level security;
drop policy if exists leitura on sugestoes;
create policy leitura on sugestoes for select using (autor_id = auth.uid() or perfil_atual() = 'admin');
drop policy if exists inclusao on sugestoes;
create policy inclusao on sugestoes for insert with check (perfil_atual() is not null and autor_id = auth.uid());
drop policy if exists alteracao on sugestoes;
create policy alteracao on sugestoes for update using (perfil_atual() = 'admin') with check (perfil_atual() = 'admin');
drop policy if exists exclusao on sugestoes;
create policy exclusao on sugestoes for delete using (perfil_atual() = 'admin');

grant select, insert, update, delete on sugestoes to authenticated;
grant all on sugestoes to service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;

-- ---------------------------------------------------------------- anexos (espaço privado)
-- Pasta de cada anexo: <id do autor>/<id da sugestão>/<arquivo>.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('sugestoes', 'sugestoes', false, 10485760, array[
  'image/png', 'image/jpeg', 'image/gif', 'image/webp',
  'application/pdf',
  'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- Envia: usuário ativo, só na própria pasta.
drop policy if exists sugestoes_envio on storage.objects;
create policy sugestoes_envio on storage.objects for insert to authenticated
  with check (bucket_id = 'sugestoes' and (storage.foldername(name))[1] = auth.uid()::text and public.perfil_atual() is not null);
-- Abre: o autor e o administrador.
drop policy if exists sugestoes_leitura on storage.objects;
create policy sugestoes_leitura on storage.objects for select to authenticated
  using (bucket_id = 'sugestoes' and ((storage.foldername(name))[1] = auth.uid()::text or public.perfil_atual() = 'admin'));
-- Apaga: o administrador; o autor só apaga anexo de envio que não chegou a ser gravado.
drop policy if exists sugestoes_remocao on storage.objects;
create policy sugestoes_remocao on storage.objects for delete to authenticated
  using (bucket_id = 'sugestoes' and (public.perfil_atual() = 'admin'
    or ((storage.foldername(name))[1] = auth.uid()::text
        and not exists (select 1 from public.sugestoes s where s.id::text = (storage.foldername(name))[2]))));
