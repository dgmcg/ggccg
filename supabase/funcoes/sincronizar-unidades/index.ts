// Edge Function do Supabase do GGCCG: "sincronizar-unidades".
// Lê unidades, OSS e contrato vigente da base única (vitrine do SEI Monitor) e
// atualiza a tabela "unidades" deste sistema. Só o administrador pode acionar.
//
// Segredos (Supabase do GGCCG → Edge Functions → Secrets):
//   CENTRAL_URL        endereço do Supabase do SEI Monitor (https://xxxx.supabase.co)
//   CENTRAL_ANON_KEY   chave "anon" pública do Supabase do SEI Monitor
//   CENTRAL_CHAVE      a chave do GGCCG cadastrada na vitrine (cad_vitrine_chaves)
// SUPABASE_URL, SUPABASE_ANON_KEY e SUPABASE_SERVICE_ROLE_KEY já existem por padrão.
import { createClient } from "npm:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const resposta = (corpo: unknown, status = 200) =>
  new Response(JSON.stringify(corpo), { status, headers: { ...CORS, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    // 1) Quem está chamando? Precisa ser administrador do GGCCG.
    const comoUsuario = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
    });
    const { data: perfil, error: ePerfil } = await comoUsuario.rpc("perfil_atual");
    if (ePerfil) return resposta({ erro: "Não foi possível conferir o seu perfil: " + ePerfil.message }, 401);
    if (perfil !== "admin") return resposta({ erro: "Só o administrador sincroniza as unidades." }, 403);

    // 2) Lê a vitrine da base única.
    const central = Deno.env.get("CENTRAL_URL"), anon = Deno.env.get("CENTRAL_ANON_KEY"), chave = Deno.env.get("CENTRAL_CHAVE");
    if (!central || !anon || !chave) return resposta({ erro: "Faltam os segredos CENTRAL_URL, CENTRAL_ANON_KEY ou CENTRAL_CHAVE." }, 500);
    const r = await fetch(`${central.replace(/\/$/, "")}/rest/v1/rpc/vitrine_unidades`, {
      method: "POST",
      headers: { apikey: anon, Authorization: `Bearer ${anon}`, "Content-Type": "application/json" },
      body: JSON.stringify({ p_sistema: "ggccg", p_chave: chave }),
    });
    if (!r.ok) return resposta({ erro: `A base única respondeu ${r.status}: ${await r.text()}` }, 502);
    const brutos: Record<string, unknown>[] = await r.json();

    // 3) Grava o espelho (com a chave de serviço, que não passa pelo RLS).
    const adm = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const agora = new Date().toISOString();
    const linhas = brutos.filter((u) => u.codigo).map((u: any) => ({
      codigo: u.codigo, nome: u.nome, sigla: u.sigla ?? null,
      tipo: u.tipo_nome ?? u.tipo ?? null, porte: u.porte_nome ?? u.porte ?? null, municipio: u.municipio ?? null,
      oss_codigo: u.oss_codigo ?? null, oss_sigla: u.oss_sigla ?? null, oss_nome: u.oss_nome ?? null,
      contrato_numero: u.contrato_numero ?? null, contrato_modalidade: u.contrato_modalidade ?? null,
      contrato_inicio: u.contrato_inicio ?? null, contrato_fim: u.contrato_fim ?? null,
      valor_mensal: u.valor_mensal ?? null, valor_global: u.contrato_valor_global ?? null,
      ativo: u.ativo !== false, origem: "base_unica", sincronizado_em: agora,
    }));
    const { error: eUp } = await adm.from("unidades").upsert(linhas, { onConflict: "codigo" });
    if (eUp) return resposta({ erro: "Falha ao gravar as unidades: " + eUp.message }, 500);
    // Unidade que saiu da base única é desativada aqui (nunca apagada).
    const codigos = linhas.map((l) => l.codigo);
    const { data: sumiram } = await adm.from("unidades").update({ ativo: false })
      .eq("origem", "base_unica").not("codigo", "in", `(${codigos.map((c) => `"${c}"`).join(",")})`).select("codigo");
    return resposta({ ok: true, recebidas: linhas.length, desativadas: (sumiram ?? []).length, em: agora });
  } catch (e) {
    return resposta({ erro: e instanceof Error ? e.message : String(e) }, 500);
  }
});
