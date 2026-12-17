// Edge Function do Supabase do GGCCG: "notificar-sugestao".
// Manda ao desenvolvedor, por e-mail, cada sugestão registrada na tela Sugestões,
// com os anexos. O envio usa o Resend (resend.com), gratuito até 100 e-mails por dia.
//
// Segredos (Edge Functions → Secrets):
//   RESEND_API_KEY        obrigatório: a chave criada no Resend (começa com "re_").
//   EMAIL_DESENVOLVEDOR   opcional: quem recebe (padrão: ggccg.sistema@gmail.com).
//                         Sem domínio próprio verificado no Resend, só é possível
//                         enviar para o e-mail com que a conta do Resend foi criada.
//   EMAIL_REMETENTE       opcional: padrão "Sistema GGCCG <onboarding@resend.dev>".
// SUPABASE_URL, SUPABASE_ANON_KEY e SUPABASE_SERVICE_ROLE_KEY já existem por padrão.
//
// Se o e-mail falhar, a sugestão continua gravada e aparece para o administrador
// no sistema, com o botão "Reenviar e-mail".
import { createClient } from "npm:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const resposta = (corpo: unknown, status = 200) =>
  new Response(JSON.stringify(corpo), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const recusa = (erro: string, status = 400) => resposta({ erro }, status);

const CATEGORIA: Record<string, string> = {
  melhoria: "Melhoria", erro: "Algo não funciona", nova_funcao: "Nova funcionalidade", outro: "Outro assunto",
};
const LIMITE_ANEXOS = 18 * 1024 * 1024;   // acima disso, vão como links (o Resend aceita até 40 MB no total)

const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const tamanho = (n: number) => (n >= 1048576 ? `${(n / 1048576).toFixed(1).replace(".", ",")} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
function base64(bytes: Uint8Array) {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

type Anexo = { caminho: string; nome: string; tipo?: string; tamanho?: number };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
    const comoUsuario = createClient(url, anon, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
    const { data: eu, error: eEu } = await comoUsuario.auth.getUser();
    if (eEu || !eu?.user) return recusa("Sessão inválida. Entre de novo no sistema.", 401);
    const { data: meuPerfil } = await comoUsuario.rpc("perfil_atual");
    if (!meuPerfil) return recusa("Seu acesso não está liberado.", 403);

    const corpo = await req.json().catch(() => ({}));
    const adm = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: s, error: eS } = await adm.from("sugestoes").select("*").eq("id", String(corpo.id ?? "")).maybeSingle();
    if (eS) return recusa(eS.message, 500);
    if (!s) return recusa("Sugestão não encontrada.", 404);
    if (s.autor_id !== eu.user.id && meuPerfil !== "admin") return recusa("Sem permissão para esta sugestão.", 403);
    if (s.email_enviado_em && !(corpo.reenviar && meuPerfil === "admin")) return resposta({ enviado: true, ja_enviado: true });

    const registrar = (campos: Record<string, unknown>) => adm.from("sugestoes").update(campos).eq("id", s.id);
    const chave = Deno.env.get("RESEND_API_KEY");
    if (!chave) {
      const motivo = "Envio de e-mail ainda não configurado (falta o segredo RESEND_API_KEY).";
      await registrar({ email_erro: motivo });
      return resposta({ enviado: false, motivo });
    }
    const destino = Deno.env.get("EMAIL_DESENVOLVEDOR") || "ggccg.sistema@gmail.com";
    const remetente = Deno.env.get("EMAIL_REMETENTE") || "Sistema GGCCG <onboarding@resend.dev>";
    const site = typeof corpo.site === "string" && /^https?:\/\//.test(corpo.site) ? corpo.site.split("#")[0] : "";

    // Anexos: vão junto no e-mail; se passarem do limite, vão como links válidos por 7 dias.
    const anexos: Anexo[] = Array.isArray(s.anexos) ? s.anexos : [];
    const anexados: { filename: string; content: string }[] = [];
    const links: { nome: string; url: string; tamanho?: number }[] = [];
    let total = 0;
    for (const a of anexos) {
      const { data: blob, error } = await adm.storage.from("sugestoes").download(a.caminho);
      if (error || !blob) { links.push({ nome: `${a.nome} (não foi possível ler o arquivo)`, url: "" }); continue; }
      if (total + blob.size <= LIMITE_ANEXOS) {
        total += blob.size;
        anexados.push({ filename: a.nome, content: base64(new Uint8Array(await blob.arrayBuffer())) });
      } else {
        const { data: link } = await adm.storage.from("sugestoes").createSignedUrl(a.caminho, 60 * 60 * 24 * 7);
        links.push({ nome: a.nome, url: link?.signedUrl ?? "", tamanho: blob.size });
      }
    }

    const quando = new Date(s.criado_em).toLocaleString("pt-BR", { timeZone: "America/Recife", dateStyle: "short", timeStyle: "short" });
    const tipo = CATEGORIA[s.categoria] ?? s.categoria;
    const linha = (rotulo: string, valor: string) =>
      `<tr><td style="padding:4px 12px 4px 0;color:#7a8396;white-space:nowrap;vertical-align:top">${rotulo}</td><td style="padding:4px 0;color:#1d2433">${valor}</td></tr>`;
    const html = `<!doctype html><html lang="pt-BR"><body style="margin:0;background:#f5f7fb;font-family:'Segoe UI',Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f5f7fb;padding:24px 0"><tr><td align="center">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#fff;border:1px solid #dde2ec;border-radius:10px;overflow:hidden">
<tr><td style="background:#3155A4;color:#fff;padding:18px 24px;font-size:13px;letter-spacing:.4px">SISTEMA GGCCG · SUGESTÕES</td></tr>
<tr><td><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${["#3155A4", "#C34342", "#FFB511", "#00AD4A"].map((c) => `<td width="25%" style="height:5px;font-size:0;line-height:0;background:${c}">&nbsp;</td>`).join("")}</tr></table></td></tr>
<tr><td style="padding:22px 24px 8px">
  <div style="font-size:12px;color:#7a8396">Sugestão nº ${esc(s.numero)} · ${esc(tipo)}</div>
  <h1 style="font-size:20px;margin:4px 0 14px;color:#1d2433">${esc(s.titulo)}</h1>
  <table role="presentation" cellpadding="0" cellspacing="0" style="font-size:14px">
    ${linha("Enviada por", `${esc(s.autor_nome || "—")} &lt;${esc(s.autor_email || "—")}&gt; · ${esc(s.autor_perfil || "")}`)}
    ${linha("Em", esc(quando))}
    ${linha("Tela", esc(s.tela || "Não informada"))}
  </table>
  <div style="margin:16px 0;padding:14px 16px;background:#f5f7fb;border-left:4px solid #3155A4;border-radius:6px;font-size:14px;color:#1d2433;white-space:pre-wrap">${esc(s.descricao)}</div>
  ${anexados.length ? `<p style="font-size:13px;color:#4b5468;margin:0 0 6px">Anexos neste e-mail: ${anexados.map((a) => esc(a.filename)).join(", ")}.</p>` : ""}
  ${links.length ? `<p style="font-size:13px;color:#4b5468;margin:0 0 6px">Anexos grandes (links válidos por 7 dias):</p><ul style="font-size:13px;margin:0 0 6px">${links.map((l) => `<li>${l.url ? `<a href="${esc(l.url)}">${esc(l.nome)}</a>` : esc(l.nome)}${l.tamanho ? ` (${tamanho(l.tamanho)})` : ""}</li>`).join("")}</ul>` : ""}
  ${site ? `<p style="margin:18px 0 6px"><a href="${esc(site)}#/sugestoes/ver/${esc(s.id)}" style="display:inline-block;background:#3155A4;color:#fff;text-decoration:none;padding:10px 18px;border-radius:6px;font-size:14px">Abrir no sistema</a></p>` : ""}
</td></tr>
<tr><td style="padding:14px 24px 20px;font-size:12px;color:#7a8396;border-top:1px solid #eef1f6">Para responder a quem enviou, use "Responder" neste e-mail. Para registrar a situação (em análise, planejada, implementada), use a tela Sugestões do sistema.</td></tr>
</table></td></tr></table></body></html>`;
    const texto = `Sugestão nº ${s.numero} · ${tipo}\n${s.titulo}\n\nEnviada por: ${s.autor_nome} <${s.autor_email}>\nEm: ${quando}\nTela: ${s.tela || "Não informada"}\n\n${s.descricao}\n` +
      (links.length ? `\nAnexos grandes:\n${links.map((l) => `- ${l.nome}: ${l.url}`).join("\n")}\n` : "") +
      (site ? `\nAbrir no sistema: ${site}#/sugestoes/ver/${s.id}\n` : "");

    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${chave}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: remetente, to: [destino],
        reply_to: s.autor_email || undefined,
        subject: `[GGCCG] Sugestão nº ${s.numero} · ${tipo} · ${String(s.titulo).slice(0, 90)}`,
        html, text: texto,
        attachments: anexados.length ? anexados : undefined,
      }),
    });
    if (!r.ok) {
      const det = await r.json().catch(() => ({}));
      const original = String(det?.message || "");
      let motivo = original || `O Resend recusou o envio (código ${r.status}).`;
      if (/only send testing emails to your own email/i.test(original)) motivo = `Sem domínio verificado, o Resend só envia para o e-mail dono da conta. Crie a conta do Resend com ${destino} ou ajuste o segredo EMAIL_DESENVOLVEDOR.`;
      else if (/api key/i.test(original) || r.status === 401) motivo = "Chave do Resend inválida. Confira o segredo RESEND_API_KEY.";
      else if (r.status === 429) motivo = "Limite diário de e-mails do Resend atingido. Tente reenviar amanhã.";
      await registrar({ email_erro: motivo });
      return resposta({ enviado: false, motivo });
    }
    await registrar({ email_enviado_em: new Date().toISOString(), email_erro: null });
    return resposta({ enviado: true });
  } catch (e) {
    return recusa(e instanceof Error ? e.message : String(e), 400);
  }
});
