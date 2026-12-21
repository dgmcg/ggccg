// Camada de dados. Fala com o Supabase do GGCCG ou, sem configuração, com o
// MODO DEMONSTRAÇÃO (dados guardados só neste navegador).
import { CONFIG } from './config.js';
import { MODO_TREINO, DADOS_LOCAIS } from './modo.js';
import { CATALOGO, situacaoGeral } from './nucleo/regras.js';

const anoDe = (c) => Number(String(c).slice(0, 4));
const compData = (c) => (String(c).length === 7 ? `${c}-01` : String(c).slice(0, 10));
const novoId = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => { const r = (crypto.getRandomValues(new Uint8Array(1))[0] & 15); return (c === 'x' ? r : (r & 3) | 8).toString(16); }));

// Anexos das sugestões: tipos aceitos (o espaço de arquivos do Supabase confere de novo).
export const TIPOS_ANEXO = {
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', pdf: 'application/pdf',
  doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
};
export const LIMITE_ANEXO = 10 * 1024 * 1024;
export const MAX_ANEXOS = 5;
export const extensao = (nome) => String(nome).toLowerCase().split('.').pop();
const nomeSeguro = (nome) => String(nome).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9._-]+/g, '_').replace(/_+/g, '_').slice(-80);

// ============================================================ SUPABASE
function apiSupabase() {
  const sb = window.supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY, { auth: { persistSession: true } });
  const ok = ({ data, error }) => { if (error) throw new Error(traduzirErro(error.message)); return data; };
  let perfilCache = null;
  // Chama uma Edge Function e traz a mensagem de erro dela (e não a genérica "non-2xx").
  async function invocar(nome, corpo) {
    const { data, error } = await sb.functions.invoke(nome, { body: corpo });
    if (error) {
      let msg = error.message;
      try { const j = await error.context.json(); if (j?.erro) msg = j.erro; } catch { /* sem corpo */ }
      if (/Failed to send a request|not found|404/i.test(msg)) msg = `A função "${nome}" não foi encontrada no Supabase. Veja o guia de implantação.`;
      throw new Error(traduzirErro(msg));
    }
    if (data?.erro) throw new Error(data.erro);
    return data;
  }

  // Registro de atividades feitas pela tela (entrada, saída, usuários, unidades).
  // Nunca interrompe a ação principal: se falhar, segue sem registrar.
  const registrar = async (acao, descricao, alvo = null, detalhes = {}) => {
    try { await sb.rpc('registrar_atividade', { p_acao: acao, p_descricao: descricao, p_alvo: alvo, p_detalhes: detalhes }); } catch { /* sem registro */ }
  };
  const ROTULO_PERFIL_REG = { admin: 'administrador', gestora: 'gestora', analista: 'analista', leitura: 'leitura' };

  return {
    demo: false,
    async sessao() {
      const { data } = await sb.auth.getSession();
      if (!data.session) return null;
      if (!perfilCache || perfilCache.id !== data.session.user.id) {
        perfilCache = ok(await sb.from('perfis').select('*').eq('id', data.session.user.id).maybeSingle());
      }
      return perfilCache ? { ...perfilCache, email: data.session.user.email } : null;
    },
    async entrar(email, senha) {
      ok(await sb.auth.signInWithPassword({ email, password: senha })); perfilCache = null;
      const u = await this.sessao();
      if (u?.ativo) await registrar('login', 'Entrou no sistema');
      return u;
    },
    // Primeiro uso do dia de quem já estava conectado (o banco ignora repetições no mesmo dia).
    async marcarAcesso() { await registrar('acesso', 'Acessou o sistema (já estava conectado)'); },
    async cadastrar(email, senha, nome) { return ok(await sb.auth.signUp({ email, password: senha, options: { data: { nome } } })); },
    async redefinirSenha(email) { return ok(await sb.auth.resetPasswordForEmail(email, { redirectTo: location.href.split('#')[0] })); },
    async sair() { await registrar('logout', 'Saiu do sistema'); await sb.auth.signOut(); perfilCache = null; },
    async definirSenha(nova) { const r = ok(await sb.auth.updateUser({ password: nova })); await registrar('senha_propria', 'Definiu ou trocou a própria senha'); return r; },

    async unidades({ todas = false } = {}) {
      const us = ok(await sb.from('unidades').select('*').order('nome'));
      const cfg = ok(await sb.from('unidades_config').select('*'));
      const m = new Map(cfg.map((c) => [c.unidade_codigo, c]));
      return us.map((u) => ({ ...u, config: m.get(u.codigo) || { unidade_codigo: u.codigo, monitorada: false, piloto: false } }))
        .filter((u) => todas || (u.ativo && u.config.monitorada));
    },
    async salvarConfigUnidade(codigo, campos) { return ok(await sb.from('unidades_config').upsert({ unidade_codigo: codigo, ...campos, atualizado_em: new Date().toISOString() })); },
    async incluirUnidadeManual(u) {
      const r = ok(await sb.from('unidades').insert({ ...u, origem: 'manual' }));
      await registrar('unidade_incluida', `Incluiu manualmente a unidade ${u.codigo} · ${u.nome}`, [u.sigla, u.nome].filter(Boolean).join(' · '));
      return r;
    },
    async sincronizarUnidades() {
      const r = await invocar('sincronizar-unidades', {});
      await registrar('unidades_sincronizadas', `Atualizou as unidades pela base única do SEI Monitor${r?.recebidas !== undefined ? ` (${r.recebidas} recebidas, ${r.desativadas || 0} desativadas)` : ''}`);
      return r;
    },
    // Cadastro, exclusão e senha de usuários (função "gerenciar-usuarios"; só admin e gestora).
    async gerenciarUsuario(acao, dados = {}) {
      const alvo = dados.id ? (await sb.from('perfis').select('nome, email').eq('id', dados.id).maybeSingle()).data : null;
      const r = await invocar('gerenciar-usuarios', { acao, site: location.href.split('#')[0], ...dados });
      const quem = alvo ? `${alvo.nome || alvo.email}` : '';
      const sobre = alvo ? [alvo.nome, alvo.email].filter(Boolean).join(' · ') : null;
      if (acao === 'criar') await registrar('usuario_criado', `Cadastrou ${dados.nome || dados.email} como ${ROTULO_PERFIL_REG[dados.perfil] || dados.perfil}, ${dados.modo === 'convite' ? 'com convite por e-mail' : 'com senha provisória'}`, [dados.nome, dados.email].filter(Boolean).join(' · '));
      if (acao === 'excluir') await registrar('usuario_excluido', `Excluiu o usuário ${quem}`, sobre);
      if (acao === 'senha') await registrar('usuario_senha', `Definiu uma senha provisória para ${quem}`, sobre);
      if (acao === 'link') await registrar('usuario_link', `Enviou link de redefinição de senha para ${quem}`, sobre);
      return r;
    },
    async perfis() { return ok(await sb.from('perfis').select('*').order('nome')); },
    async salvarPerfil(id, campos) { perfilCache = null; return ok(await sb.from('perfis').update(campos).eq('id', id)); },
    async regras() { return ok(await sb.from('regras').select('*').order('codigo')); },
    async salvarRegra(codigo, campos) { return ok(await sb.from('regras').update({ ...campos, atualizado_em: new Date().toISOString() }).eq('codigo', codigo)); },

    async painel(ano) {
      return ok(await sb.from('vw_painel').select('*').gte('competencia', `${ano}-01-01`).lte('competencia', `${ano}-12-01`));
    },
    async resultadosUnidade(codigo, ano) {
      return ok(await sb.from('vw_resultados').select('*').eq('unidade_codigo', codigo).gte('competencia', `${ano}-01-01`).lte('competencia', `${ano}-12-01`).order('competencia'));
    },
    async pcf(id) {
      const pcf = ok(await sb.from('pcfs').select('*').eq('id', id).single());
      const [valores, alertas, ajustes, eventos, resultado, unidade, versoes] = await Promise.all([
        sb.from('pcf_valores').select('*').eq('pcf_id', id).then(ok),
        sb.from('alertas').select('*').eq('pcf_id', id).order('criado_em').then(ok),
        sb.from('ajustes').select('*').eq('pcf_id', id).order('criado_em').then(ok),
        sb.from('eventos').select('*, perfis(nome)').eq('pcf_id', id).order('em', { ascending: false }).then(ok),
        sb.from('vw_resultados').select('*').eq('pcf_id', id).maybeSingle().then(ok),
        sb.from('unidades').select('*').eq('codigo', pcf.unidade_codigo).single().then(ok),
        sb.from('pcfs').select('id, versao, status, criado_em').eq('unidade_codigo', pcf.unidade_codigo).eq('competencia', pcf.competencia).neq('status', 'excluida').order('versao').then(ok),
      ]);
      return { pcf, valores: Object.fromEntries(valores.map((v) => [v.chave, v])), alertas, ajustes, eventos: eventos.map((e) => ({ ...e, por_nome: e.perfis?.nome })), resultado, unidade, versoes };
    },
    async historico(codigo, antesDe, n = 12) {
      const pcfs = ok(await sb.from('pcfs').select('id, competencia, status').eq('unidade_codigo', codigo).not('status', 'in', '(substituida,excluida)')
        .lt('competencia', compData(antesDe)).order('competencia', { ascending: false }).limit(n));
      if (!pcfs.length) return [];
      const vals = ok(await sb.from('pcf_valores').select('pcf_id, chave, valor').in('pcf_id', pcfs.map((p) => p.id)));
      return pcfs.reverse().map((p) => ({ competencia: String(p.competencia).slice(0, 7), pcf_id: p.id, status: p.status, valores: Object.fromEntries(vals.filter((v) => v.pcf_id === p.id).map((v) => [v.chave, v.valor === null ? null : Number(v.valor)])) }));
    },
    async procurarHash(hash) {
      if (!hash) return [];
      return ok(await sb.from('pcfs').select('id, unidade_codigo, competencia, versao, excel_hash, pdf_hash').or(`excel_hash.eq.${hash},pdf_hash.eq.${hash}`).neq('status', 'excluida'));
    },
    async registrarPcf({ pcf, valores, alertas }) {
      const nova = ok(await sb.from('pcfs').insert({ ...pcf, competencia: compData(pcf.competencia), situacao_alertas: situacaoGeral(alertas) }).select('id').single());
      for (let i = 0; i < valores.length; i += 500) ok(await sb.from('pcf_valores').insert(valores.slice(i, i + 500).map((v) => ({ ...v, pcf_id: nova.id }))));
      if (alertas.length) ok(await sb.from('alertas').insert(alertas.map((a) => ({ ...a, pcf_id: nova.id }))));
      ok(await sb.from('eventos').insert({ pcf_id: nova.id, tipo: 'registro', descricao: `PCF registrada (${alertas.length} alerta(s))` }));
      return nova.id;
    },
    async decidirAlerta(id, status, justificativa) {
      const a = ok(await sb.from('alertas').update({ status, justificativa: justificativa || null }).eq('id', id).select('pcf_id').single());
      await this._recalcularSituacao(a.pcf_id);
    },
    async _recalcularSituacao(pcfId) {
      const al = ok(await sb.from('alertas').select('gravidade, status').eq('pcf_id', pcfId));
      ok(await sb.from('pcfs').update({ situacao_alertas: situacaoGeral(al.filter((a) => a.status !== 'descartado')) }).eq('id', pcfId));
    },
    async incluirAjuste(dados) { return ok(await sb.from('ajustes').insert(dados)); },
    async desativarAjuste(id) { return ok(await sb.from('ajustes').update({ ativo: false }).eq('id', id)); },
    async mudarStatus(id, status) { return ok(await sb.from('pcfs').update({ status }).eq('id', id)); },
    async atualizarPcf(id, campos) { return ok(await sb.from('pcfs').update(campos).eq('id', id)); },
    // Uso real: a exclusão guarda o registro, com motivo, autor e data (só a gestão consulta).
    async excluirPcf(id, motivo, justificativa) {
      return ok(await sb.from('pcfs').update({ status: 'excluida', exclusao_motivo: motivo, exclusao_justificativa: justificativa }).eq('id', id));
    },
    async excluidos() {
      return ok(await sb.from('pcfs').select('id, unidade_codigo, competencia, versao, excel_nome, pdf_nome, exclusao_motivo, exclusao_justificativa, excluido_por, excluido_em')
        .eq('status', 'excluida').order('excluido_em', { ascending: false }));
    },
    async registrarEvento(pcfId, tipo, descricao) { return ok(await sb.from('eventos').insert({ pcf_id: pcfId, tipo, descricao })); },

    // ---------------------------------------------------------------- registro de atividades (só administrador)
    async atividades({ de, ate, por, area, busca, automaticos = false, pagina = 0, tamanho = 50 } = {}) {
      let q = sb.from('vw_atividades').select('*', { count: 'exact' }).order('em', { ascending: false }).order('id', { ascending: false });
      if (de) q = q.gte('em', de);
      if (ate) q = q.lt('em', ate);
      if (por) q = q.eq('por', por);
      if (area) q = q.eq('area', area);
      if (!automaticos) q = q.eq('automatico', false);
      if (busca) q = q.ilike('texto', `%${busca.toLowerCase().replace(/[%_\\]/g, (c) => `\\${c}`)}%`);
      const { data, count, error } = await q.range(pagina * tamanho, pagina * tamanho + tamanho - 1);
      if (error) throw new Error(/vw_atividades/.test(error.message) ? 'O registro de atividades ainda não foi criado. Rode a migração 005 no Supabase.' : traduzirErro(error.message));
      return { linhas: data, total: count ?? data.length };
    },

    // ---------------------------------------------------------------- sugestões
    // Cada pessoa vê as próprias; o administrador vê todas (regras da migração 004).
    async sugestoes() { return ok(await sb.from('sugestoes').select('*').order('criado_em', { ascending: false })); },
    async contarSugestoesNovas() {
      const { count, error } = await sb.from('sugestoes').select('id', { count: 'exact', head: true }).eq('status', 'nova');
      return error ? 0 : count || 0;
    },
    // Sobe os anexos, grava a sugestão e pede o aviso por e-mail ao desenvolvedor.
    async enviarSugestao(dados, arquivos = [], progresso = () => {}) {
      const { data: sessao } = await sb.auth.getSession();
      const uid = sessao.session?.user?.id;
      if (!uid) throw new Error('Sessão expirada. Entre de novo no sistema.');
      const id = novoId();
      const anexos = [];
      let nova;
      try {
        for (const [i, f] of arquivos.entries()) {
          progresso(`Enviando anexo ${i + 1} de ${arquivos.length}: ${f.name}…`);
          const tipo = TIPOS_ANEXO[extensao(f.name)];
          const caminho = `${uid}/${id}/${i + 1}-${nomeSeguro(f.name)}`;
          const { error } = await sb.storage.from('sugestoes').upload(caminho, f, { contentType: tipo, upsert: false });
          if (error) throw new Error(`Não foi possível enviar o anexo "${f.name}": ${traduzirErro(error.message)}`);
          anexos.push({ caminho, nome: f.name, tipo, tamanho: f.size });
        }
        progresso('Gravando a sugestão…');
        nova = ok(await sb.from('sugestoes').insert({ id, ...dados, anexos }).select('id, numero').single());
      } catch (e) {
        if (anexos.length) await sb.storage.from('sugestoes').remove(anexos.map((a) => a.caminho)).catch(() => {});
        throw e;
      }
      progresso('Avisando o desenvolvedor por e-mail…');
      let email;
      try { email = await invocar('notificar-sugestao', { id, site: location.href.split('#')[0] }); } catch (e) { email = { enviado: false, motivo: e.message }; }
      return { ...nova, email };
    },
    async reenviarEmailSugestao(id) { return invocar('notificar-sugestao', { id, reenviar: true, site: location.href.split('#')[0] }); },
    async responderSugestao(id, campos) { return ok(await sb.from('sugestoes').update(campos).eq('id', id)); },
    async excluirSugestao(s) {
      if (s.anexos?.length) await sb.storage.from('sugestoes').remove(s.anexos.map((a) => a.caminho));
      return ok(await sb.from('sugestoes').delete().eq('id', s.id));
    },
    async abrirAnexo(a) {
      const { data, error } = await sb.storage.from('sugestoes').createSignedUrl(a.caminho, 300, { download: a.nome });
      if (error) throw new Error(traduzirErro(error.message));
      return data.signedUrl;
    },
  };
}

function traduzirErro(m) {
  if (/Invalid login credentials/i.test(m)) return 'E-mail ou senha incorretos.';
  if (/Email not confirmed/i.test(m)) return 'Confirme o seu e-mail antes de entrar (veja a caixa de entrada).';
  if (/row-level security/i.test(m)) return 'O seu perfil não tem permissão para esta ação.';
  if (/Failed to fetch/i.test(m)) return 'Sem conexão com o servidor. Verifique a internet.';
  if (/mime type .* not supported|invalid_mime_type/i.test(m)) return 'Tipo de arquivo não aceito. Use imagem, PDF, Word ou Excel.';
  if (/exceeded the maximum allowed size|Payload too large|entity too large/i.test(m)) return 'Arquivo maior que o limite de 10 MB.';
  if (/Bucket not found/i.test(m)) return 'O espaço de anexos ainda não foi criado. Rode a migração 004 no Supabase.';
  if (/relation .*sugestoes.* does not exist|Could not find the table 'public.sugestoes'/i.test(m)) return 'A tabela de sugestões ainda não existe. Rode a migração 004 no Supabase.';
  return m;
}

// ============================================================ DEMONSTRAÇÃO
function apiDemo() {
  const CHAVE = MODO_TREINO ? 'ggccg-treino-v1' : 'ggccg-demo-v1';
  const NOME = MODO_TREINO ? 'Usuário de treinamento' : 'Usuário de demonstração';
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random()));
  const semente = () => ({
    usuario: { id: 'demo-gestora', nome: NOME, email: 'demo@ggccg', perfil: 'gestora', ativo: true },
    perfis: [{ id: 'demo-gestora', nome: NOME, email: 'demo@ggccg', perfil: 'gestora', ativo: true }],
    unidades: [
      { codigo: 'un_demo_hma', nome: 'Hospital Miguel Arraes', sigla: 'HMA', tipo: 'Hospital', porte: 'Grande porte', oss_sigla: 'FGH', oss_nome: 'Fundação Gestão Hospitalar Martiniano Fernandes', contrato_numero: '023/2022', ativo: true, origem: 'manual' },
      { codigo: 'un_demo_curado', nome: 'UPA Curado', sigla: 'UPA Curado', tipo: 'UPA', porte: 'Porte III', oss_sigla: 'HTRI', oss_nome: 'Hospital do Tricentenário', contrato_numero: '004/2022', ativo: true, origem: 'manual' },
      { codigo: 'un_demo_upae', nome: 'UPAE Caruaru', sigla: 'UPAE Caruaru', tipo: 'UPAE', porte: 'Porte II', oss_sigla: 'HCP', oss_nome: 'Sociedade Pernambucana de Combate ao Câncer', contrato_numero: '003/2018', ativo: true, origem: 'manual' },
      { codigo: 'un_demo_cmp', nome: 'Carretas da Mulher Pernambucana', sigla: 'CMP', tipo: 'Carreta', porte: '—', oss_sigla: 'CISNE', oss_nome: 'Instituto Cisne', contrato_numero: '001/2024', ativo: true, origem: 'manual' },
    ],
    config: {
      un_demo_hma: { monitorada: true, piloto: true }, un_demo_curado: { monitorada: true, piloto: true },
      un_demo_upae: { monitorada: true, piloto: true }, un_demo_cmp: { monitorada: true, piloto: true },
    },
    regras: CATALOGO.map((r) => ({ codigo: r.codigo, grupo: r.grupo, descricao: r.descricao, gravidade: r.gravidade, ativa: r.ativa, parametros: r.parametros || {} })),
    pcfs: [], valores: [], alertas: [], ajustes: [], eventos: [],
  });
  let db;
  try { db = JSON.parse(localStorage.getItem(CHAVE)) || semente(); } catch { db = semente(); }
  const salvar = () => { try { localStorage.setItem(CHAVE, JSON.stringify(db)); } catch (e) { console.warn('Armazenamento local cheio', e); } };
  const ev = (pcf_id, tipo, descricao) => db.eventos.push({ id: uid(), pcf_id, tipo, descricao, por: db.usuario.id, por_nome: db.usuario.nome, em: new Date().toISOString() });
  const gestao = () => ['admin', 'gestora'].includes(db.usuario.perfil);
  const resultado = (p) => {
    const v = (k) => { const x = db.valores.find((y) => y.pcf_id === p.id && y.chave === k); return x ? Number(x.valor) : null; };
    const aj = db.ajustes.filter((a) => a.pcf_id === p.id && a.ativo);
    const naoAc = aj.filter((a) => a.tipo !== 'ajuste_receita').reduce((s, a) => s + Number(a.valor), 0);
    const ajRec = aj.filter((a) => a.tipo === 'ajuste_receita').reduce((s, a) => s + Number(a.valor), 0);
    const r = {
      pcf_id: p.id, unidade_codigo: p.unidade_codigo, competencia: p.competencia, versao: p.versao, status: p.status, situacao_alertas: p.situacao_alertas,
      receita: v('rec.total'), repasses: v('rec.total_repasses'), despesa_antes: v('res.desp_antes'), resultado_antes: v('res.resultado_antes'),
      saldo_provisoes: v('res.saldo_prov_mes'), despesa_apos: v('res.desp_apos'), resultado_apos: v('res.resultado_apos'), rh_total: v('rh.total'),
      conta_corrente_fim: v('cc.fim'), aplicacoes_fim: v('aplic.fim'), provisoes_fim: v('prov.fim'), despesas_nao_acatadas: naoAc, ajuste_receita: ajRec,
    };
    r.resultado_apurado = (r.receita ?? 0) + ajRec - ((r.despesa_apos ?? 0) - naoAc);
    r.execucao_financeira = r.repasses > 0 ? r.despesa_apos / r.repasses : null;
    return r;
  };
  const sitAlertas = (pcfId) => situacaoGeral(db.alertas.filter((a) => a.pcf_id === pcfId && a.status !== 'descartado'));

  return {
    demo: true,
    async sessao() { return db.usuario; },
    async entrar() { return db.usuario; },
    async sair() {},
    async definirSenha() {},
    async trocarPerfilDemo(perfil) { db.usuario.perfil = perfil; db.perfis[0].perfil = perfil; salvar(); },
    async apagarDemo() { localStorage.removeItem(CHAVE); db = semente(); },
    async unidades({ todas = false } = {}) {
      return db.unidades.map((u) => ({ ...u, config: { unidade_codigo: u.codigo, monitorada: false, piloto: false, ...(db.config[u.codigo] || {}) } }))
        .filter((u) => todas || (u.ativo && u.config.monitorada)).sort((a, b) => a.nome.localeCompare(b.nome));
    },
    async salvarConfigUnidade(codigo, campos) { db.config[codigo] = { ...(db.config[codigo] || {}), ...campos }; salvar(); },
    async incluirUnidadeManual(u) { if (db.unidades.some((x) => x.codigo === u.codigo)) throw new Error('Já existe unidade com este código.'); db.unidades.push({ ...u, ativo: true, origem: 'manual' }); salvar(); },
    async sincronizarUnidades() { throw new Error(MODO_TREINO ? 'No modo treinamento as unidades são fictícias: não há sincronização.' : 'No modo demonstração não há base única para sincronizar.'); },
    async perfis() { return db.perfis; },
    async salvarPerfil(id, campos) { Object.assign(db.perfis.find((p) => p.id === id), campos); if (id === db.usuario.id) Object.assign(db.usuario, campos); salvar(); },
    async gerenciarUsuario(acao, d = {}) {
      if (!gestao()) throw new Error('Só a gestora ou o administrador gerenciam usuários.');
      if (acao === 'criar') {
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email || '')) throw new Error('Informe um e-mail válido.');
        if (db.perfis.some((p) => p.email === d.email.toLowerCase() && !p.excluido)) throw new Error('Já existe um usuário com este e-mail.');
        db.perfis.push({ id: uid(), nome: d.nome, email: d.email.toLowerCase(), perfil: d.perfil, ativo: true, excluido: false });
      } else if (acao === 'excluir') {
        if (d.id === db.usuario.id) throw new Error('Você não pode excluir o próprio usuário.');
        db.perfis = db.perfis.filter((p) => p.id !== d.id);   // no treinamento, apaga de vez
      } else if (acao === 'senha' && String(d.senha || '').length < 8) throw new Error('A senha provisória precisa ter pelo menos 8 caracteres.');
      salvar();
      return { ok: true };
    },
    async regras() { return db.regras; },
    async salvarRegra(codigo, campos) { if (!gestao()) throw new Error('O seu perfil não tem permissão para esta ação.'); Object.assign(db.regras.find((r) => r.codigo === codigo), campos); salvar(); },
    async painel(ano) {
      return db.pcfs.filter((p) => p.status !== 'substituida' && anoDe(p.competencia) === Number(ano)).map((p) => {
        const u = db.unidades.find((x) => x.codigo === p.unidade_codigo) || {};
        const al = db.alertas.filter((a) => a.pcf_id === p.id && a.status === 'aberto');
        const r = resultado(p);
        return { pcf_id: p.id, unidade_codigo: p.unidade_codigo, unidade_nome: u.nome, unidade_sigla: u.sigla, unidade_tipo: u.tipo, porte: u.porte, oss_sigla: u.oss_sigla,
          competencia: p.competencia, versao: p.versao, status: p.status, situacao_alertas: p.situacao_alertas, data_entrega: p.data_entrega, data_conferencia_sipef: p.data_conferencia_sipef,
          analista_id: p.analista_id, analista_nome: db.perfis.find((x) => x.id === p.analista_id)?.nome, criado_em: p.criado_em,
          bloqueantes_abertos: al.filter((a) => a.gravidade === 'bloqueante').length, atencao_abertos: al.filter((a) => a.gravidade === 'atencao').length, alertas_abertos: al.length,
          resultado_antes: r.resultado_antes, resultado_apos: r.resultado_apos, resultado_apurado: r.resultado_apurado, execucao_financeira: r.execucao_financeira };
      });
    },
    async resultadosUnidade(codigo, ano) {
      return db.pcfs.filter((p) => p.unidade_codigo === codigo && p.status !== 'substituida' && anoDe(p.competencia) === Number(ano)).map(resultado).sort((a, b) => a.competencia.localeCompare(b.competencia));
    },
    async pcf(id) {
      const pcf = db.pcfs.find((p) => p.id === id);
      if (!pcf) throw new Error('PCF não encontrada.');
      return {
        pcf, valores: Object.fromEntries(db.valores.filter((v) => v.pcf_id === id).map((v) => [v.chave, v])),
        alertas: db.alertas.filter((a) => a.pcf_id === id), ajustes: db.ajustes.filter((a) => a.pcf_id === id),
        eventos: db.eventos.filter((e) => e.pcf_id === id).sort((a, b) => b.em.localeCompare(a.em)),
        resultado: resultado(pcf), unidade: db.unidades.find((u) => u.codigo === pcf.unidade_codigo),
        versoes: db.pcfs.filter((p) => p.unidade_codigo === pcf.unidade_codigo && p.competencia === pcf.competencia).sort((a, b) => a.versao - b.versao),
      };
    },
    async historico(codigo, antesDe, n = 12) {
      const lim = compData(antesDe);
      return db.pcfs.filter((p) => p.unidade_codigo === codigo && p.status !== 'substituida' && p.competencia < lim)
        .sort((a, b) => a.competencia.localeCompare(b.competencia)).slice(-n)
        .map((p) => ({ competencia: p.competencia.slice(0, 7), pcf_id: p.id, status: p.status, valores: Object.fromEntries(db.valores.filter((v) => v.pcf_id === p.id).map((v) => [v.chave, v.valor === null ? null : Number(v.valor)])) }));
    },
    async procurarHash(hash) { return db.pcfs.filter((p) => hash && (p.excel_hash === hash || p.pdf_hash === hash)); },
    async registrarPcf({ pcf, valores, alertas }) {
      if (!['admin', 'gestora', 'analista'].includes(db.usuario.perfil)) throw new Error('O seu perfil não tem permissão para esta ação.');
      const competencia = compData(pcf.competencia);
      const anteriores = db.pcfs.filter((p) => p.unidade_codigo === pcf.unidade_codigo && p.competencia === competencia);
      anteriores.forEach((p) => { if (p.status !== 'substituida') { ev(p.id, 'status', `${p.status} → substituida`); p.status_antes_substituicao = p.status; p.status = 'substituida'; } });
      const id = uid();
      db.pcfs.push({ ...pcf, id, competencia, versao: Math.max(0, ...anteriores.map((p) => p.versao)) + 1, status: 'em_analise', situacao_alertas: situacaoGeral(alertas), criado_por: db.usuario.id, criado_em: new Date().toISOString() });
      valores.forEach((v) => db.valores.push({ ...v, pcf_id: id }));
      alertas.forEach((a) => db.alertas.push({ id: uid(), status: 'aberto', criado_em: new Date().toISOString(), ...a, pcf_id: id }));
      ev(id, 'registro', `PCF registrada (${alertas.length} alerta(s))`);
      salvar();
      return id;
    },
    async decidirAlerta(id, status, justificativa) {
      const a = db.alertas.find((x) => x.id === id);
      if (status === 'descartado' && (!justificativa || justificativa.trim().length < 5)) throw new Error('Para descartar, escreva a justificativa (mínimo de 5 caracteres).');
      Object.assign(a, { status, justificativa: justificativa || null, decidido_por: db.usuario.id, decidido_em: new Date().toISOString() });
      ev(a.pcf_id, 'alerta', `${a.regra} ${status}: ${a.titulo.slice(0, 120)}`);
      db.pcfs.find((p) => p.id === a.pcf_id).situacao_alertas = sitAlertas(a.pcf_id);
      salvar();
    },
    async incluirAjuste(dados) {
      const p = db.pcfs.find((x) => x.id === dados.pcf_id);
      if (['publicada', 'substituida'].includes(p.status)) throw new Error('Esta PCF já foi publicada ou substituída: os ajustes não podem mais ser alterados.');
      if (!dados.justificativa || dados.justificativa.trim().length < 5) throw new Error('Escreva a justificativa do ajuste.');
      db.ajustes.push({ id: uid(), ativo: true, criado_por: db.usuario.id, criado_em: new Date().toISOString(), ...dados });
      ev(dados.pcf_id, 'ajuste', `Ajuste incluído: ${dados.tipo}`); salvar();
    },
    async desativarAjuste(id) {
      const a = db.ajustes.find((x) => x.id === id);
      const p = db.pcfs.find((x) => x.id === a.pcf_id);
      if (['publicada', 'substituida'].includes(p.status)) throw new Error('Esta PCF já foi publicada ou substituída: os ajustes não podem mais ser alterados.');
      a.ativo = false; ev(a.pcf_id, 'ajuste', `Ajuste desativado: ${a.tipo}`); salvar();
    },
    async mudarStatus(id, status) {
      const p = db.pcfs.find((x) => x.id === id);
      if (status === 'publicada') {
        if (!gestao()) throw new Error('Só a gestora ou o administrador publicam a PCF.');
        if (db.alertas.some((a) => a.pcf_id === id && a.gravidade === 'bloqueante' && a.status !== 'descartado')) throw new Error('Há alerta bloqueante em aberto ou confirmado. Resolva-o (ou peça nova versão à OSS) antes de publicar.');
        p.publicado_por = db.usuario.id; p.publicado_em = new Date().toISOString();
      }
      if (p.status === 'publicada' && !gestao()) throw new Error('PCF publicada só pode ser reaberta pela gestora.');
      ev(id, 'status', `${p.status} → ${status}`); p.status = status; salvar();
    },
    async atualizarPcf(id, campos) { Object.assign(db.pcfs.find((x) => x.id === id), campos); salvar(); },
    // Treinamento e demonstração: a exclusão apaga de vez (não há nada oficial a preservar).
    async excluirPcf(id) {
      const p = db.pcfs.find((x) => x.id === id);
      if (!p) throw new Error('PCF não encontrada.');
      if (!['em_analise', 'pendencia_oss', 'parecer'].includes(p.status)) throw new Error('Só é possível excluir PCF em análise, em pendência com a OSS ou em parecer. PCF publicada precisa ser reaberta pela gestora antes.');
      if (!['admin', 'gestora', 'analista'].includes(db.usuario.perfil)) throw new Error('O seu perfil não pode excluir registros.');
      if (p.status === 'parecer' && !gestao()) throw new Error('Na fase de parecer, só a gestora ou o administrador excluem o registro.');
      db.pcfs = db.pcfs.filter((x) => x.id !== id);
      for (const t of ['valores', 'alertas', 'ajustes', 'eventos']) db[t] = db[t].filter((x) => x.pcf_id !== id);
      const ant = db.pcfs.filter((x) => x.unidade_codigo === p.unidade_codigo && x.competencia === p.competencia && x.status === 'substituida').sort((a, b) => b.versao - a.versao)[0];
      if (ant) { ant.status = ant.status_antes_substituicao || 'em_analise'; delete ant.status_antes_substituicao; ev(ant.id, 'status', `Versão restaurada: a versão ${p.versao} foi apagada.`); }
      salvar();
    },
    async excluidos() { return []; },
    async registrarEvento(pcfId, tipo, descricao) { ev(pcfId, tipo, descricao); salvar(); },

    // Sugestões no treinamento/demonstração: ficam só neste navegador, sem o conteúdo
    // dos anexos (só nome e tamanho), e nada é enviado ao desenvolvedor.
    async sugestoes() {
      const todas = (db.sugestoes || []).slice().sort((a, b) => b.criado_em.localeCompare(a.criado_em));
      return db.usuario.perfil === 'admin' ? todas : todas.filter((x) => x.autor_id === db.usuario.id);
    },
    async contarSugestoesNovas() { return (db.sugestoes || []).filter((x) => x.status === 'nova').length; },
    async enviarSugestao(dados, arquivos = []) {
      if (!db.usuario.ativo) throw new Error('Seu acesso não está liberado para enviar sugestões.');
      db.sugestoes = db.sugestoes || [];
      const id = uid();
      const numero = db.sugestoes.reduce((m, x) => Math.max(m, x.numero), 0) + 1;
      db.sugestoes.push({ ...dados, id, numero, autor_id: db.usuario.id, autor_nome: db.usuario.nome, autor_email: db.usuario.email, autor_perfil: db.usuario.perfil,
        anexos: arquivos.map((f, i) => ({ caminho: `${db.usuario.id}/${id}/${i + 1}`, nome: f.name, tipo: TIPOS_ANEXO[extensao(f.name)], tamanho: f.size })),
        status: 'nova', resposta: null, criado_em: new Date().toISOString() });
      salvar();
      return { id, numero, email: { enviado: false, motivo: MODO_TREINO ? 'No modo treinamento nada é enviado ao desenvolvedor.' : 'No modo demonstração nada é enviado ao desenvolvedor.' } };
    },
    async reenviarEmailSugestao() { throw new Error('No treinamento e na demonstração não há envio de e-mail.'); },
    async responderSugestao(id, campos) {
      if (db.usuario.perfil !== 'admin') throw new Error('Só o administrador do sistema altera as sugestões.');
      Object.assign(db.sugestoes.find((x) => x.id === id), campos, { respondido_por: db.usuario.id, respondido_em: new Date().toISOString() }); salvar();
    },
    async excluirSugestao(s) {
      if (db.usuario.perfil !== 'admin') throw new Error('Só o administrador do sistema exclui sugestões.');
      db.sugestoes = db.sugestoes.filter((x) => x.id !== s.id); salvar();
    },
    async abrirAnexo() { throw new Error('No treinamento e na demonstração o conteúdo dos anexos não é guardado.'); },
    async marcarAcesso() {},
    async atividades() { throw new Error('O registro de atividades só existe no sistema oficial.'); },
  };
}

export const api = DADOS_LOCAIS ? apiDemo() : apiSupabase();
