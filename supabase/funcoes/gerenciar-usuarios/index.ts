// Edge Function do Supabase do GGCCG: "gerenciar-usuarios".
// Cadastro, exclusão e redefinição de senha de usuários pela tela Cadastros e regras → Usuários.
// Só o administrador e a gestora podem usar. A gestora não mexe em administradores.
// (Nome, perfil e ativo/inativo são editados direto na tabela, com as proteções da migração 003.)
//
// Não precisa de segredos: SUPABASE_URL, SUPABASE_ANON_KEY e SUPABASE_SERVICE_ROLE_KEY já existem por padrão.
import { createClient } from "npm:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const resposta = (corpo: unknown, status = 200) =>
  new Response(JSON.stringify(corpo), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const recusa = (erro: string, status = 400) => resposta({ erro }, status);

const PERFIS = ["admin", "gestora", "analista", "leitura"];
const emailValido = (e: unknown) => typeof e === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim());
function traduzir(msg: string) {
  if (/already been registered|already registered|already exists/i.test(msg)) return "Já existe um usuário com este e-mail.";
  if (/rate limit|too many/i.test(msg)) return "O Supabase atingiu o limite de envio de e-mails por hora. Tente mais tarde ou use senha provisória.";
  if (/password/i.test(msg) && /(short|weak|least)/i.test(msg)) return "Senha fraca ou curta demais (use pelo menos 8 caracteres).";
  return msg;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
    // 1) Quem está pedindo? Precisa ser administrador ou gestora ativos.
    const comoUsuario = createClient(url, anon, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
    const { data: eu, error: eEu } = await comoUsuario.auth.getUser();
    if (eEu || !eu?.user) return recusa("Sessão inválida. Entre de novo no sistema.", 401);
    const { data: meuPerfil } = await comoUsuario.rpc("perfil_atual");
    if (meuPerfil !== "admin" && meuPerfil !== "gestora") return recusa("Só a gestora ou o administrador gerenciam usuários.", 403);

    const adm = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false, autoRefreshToken: false } });
    const corpo = await req.json().catch(() => ({}));
    const acao = corpo.acao as string;

    // Confere se quem pede pode mexer no usuário-alvo.
    async function alvo(id: string) {
      const { data, error } = await adm.from("perfis").select("*").eq("id", id).maybeSingle();
      if (error) throw new Error(error.message);
      if (!data || data.excluido) throw new Error("Usuário não encontrado.");
      if (meuPerfil === "gestora" && data.perfil === "admin") throw new Error("Só o administrador gerencia administradores.");
      return data;
    }

    // ------------------------------------------------ cadastrar
    if (acao === "criar") {
      const email = String(corpo.email ?? "").trim().toLowerCase();
      const nome = String(corpo.nome ?? "").trim();
      const perfil = String(corpo.perfil ?? "");
      if (!emailValido(email)) return recusa("Informe um e-mail válido.");
      if (nome.length < 3) return recusa("Informe o nome da pessoa.");
      if (!PERFIS.includes(perfil)) return recusa("Perfil inválido.");
      if (perfil === "admin" && meuPerfil !== "admin") return recusa("Só o administrador cria administradores.", 403);
      let novoId: string;
      if (corpo.modo === "convite") {
        const { data, error } = await adm.auth.admin.inviteUserByEmail(email, { data: { nome }, redirectTo: corpo.site || undefined });
        if (error) return recusa(traduzir(error.message));
        novoId = data.user.id;
      } else {
        const senha = String(corpo.senha ?? "");
        if (senha.length < 8) return recusa("A senha provisória precisa ter pelo menos 8 caracteres.");
        const { data, error } = await adm.auth.admin.createUser({ email, password: senha, email_confirm: true, user_metadata: { nome } });
        if (error) return recusa(traduzir(error.message));
        novoId = data.user.id;
      }
      // O perfil nasce bloqueado (gatilho da migração 001); quem cadastrou já libera.
      const { error: eP } = await adm.from("perfis").upsert({ id: novoId, email, nome, perfil, ativo: true, excluido: false });
      if (eP) return recusa("Login criado, mas não foi possível gravar o perfil: " + eP.message, 500);
      return resposta({ ok: true, id: novoId });
    }

    // ------------------------------------------------ excluir (perde o acesso; o nome fica no histórico)
    if (acao === "excluir") {
      const p = await alvo(String(corpo.id));
      if (p.id === eu.user.id) return recusa("Você não pode excluir o próprio usuário.");
      if (p.perfil === "admin" && p.ativo) {
        const { count } = await adm.from("perfis").select("id", { count: "exact", head: true }).eq("perfil", "admin").eq("ativo", true).eq("excluido", false).neq("id", p.id);
        if (!count) return recusa("É preciso manter pelo menos um administrador ativo.");
      }
      const { error: eP } = await adm.from("perfis").update({ ativo: false, excluido: true, excluido_em: new Date().toISOString(), excluido_por: eu.user.id }).eq("id", p.id);
      if (eP) return recusa(eP.message, 500);
      const { error: eD } = await adm.auth.admin.deleteUser(p.id);
      if (eD && !/not found/i.test(eD.message)) return recusa("Perfil excluído, mas o login não foi removido: " + eD.message, 500);
      return resposta({ ok: true });
    }

    // ------------------------------------------------ senha provisória
    if (acao === "senha") {
      const p = await alvo(String(corpo.id));
      const senha = String(corpo.senha ?? "");
      if (senha.length < 8) return recusa("A senha provisória precisa ter pelo menos 8 caracteres.");
      const { error } = await adm.auth.admin.updateUserById(p.id, { password: senha });
      if (error) return recusa(traduzir(error.message));
      return resposta({ ok: true });
    }

    // ------------------------------------------------ link de redefinição por e-mail
    if (acao === "link") {
      const p = await alvo(String(corpo.id));
      const publico = createClient(url, anon, { auth: { persistSession: false } });
      const { error } = await publico.auth.resetPasswordForEmail(p.email, { redirectTo: corpo.site || undefined });
      if (error) return recusa(traduzir(error.message));
      return resposta({ ok: true });
    }

    return recusa("Ação desconhecida.");
  } catch (e) {
    return recusa(e instanceof Error ? e.message : String(e), 400);
  }
});
