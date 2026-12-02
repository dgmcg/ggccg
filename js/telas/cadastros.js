// Cadastros e regras (gestão): unidades monitoradas, usuários e regras.
import { api } from '../api.js';
import { h, aviso, modal, ROTULO_GRAVIDADE, ROTULO_EXCLUSAO, competenciaTexto, dataHoraBr } from '../ui.js';
import { DADOS_LOCAIS } from '../modo.js';
import { estado, ehGestao } from '../app.js';

export async function render(el, [aba = 'unidades']) {
  if (!ehGestao()) { el.append(h('div', { class: 'cartao' }, 'Somente a gestora e o administrador acessam esta tela.')); return; }
  const abas = [['unidades', 'Unidades'], ['usuarios', 'Usuários'], ['regras', 'Regras'], ...(DADOS_LOCAIS ? [] : [['excluidos', 'Registros excluídos']])];
  el.append(h('div', { class: 'cabecalho-tela' }, h('div', {}, h('h1', {}, 'Cadastros e regras'), h('p', { class: 'sub' }, 'Unidades monitoradas, perfis de acesso e regras de conferência'))),
    h('div', { class: 'abas' }, abas.map(([k, t]) => h('button', { class: k === aba ? 'ativa' : '', onclick: () => { location.hash = `#/cadastros/${k}`; } }, t))));
  const corpo = h('div'); el.append(corpo);
  if (aba === 'usuarios') return usuarios(corpo);
  if (aba === 'regras') return regras(corpo);
  if (aba === 'excluidos' && !DADOS_LOCAIS) return excluidos(corpo);
  return unidadesTela(corpo);
}

// Registros excluídos por engano (upload errado): somem das telas, mas ficam aqui para a gestão.
async function excluidos(el) {
  const [lista, us, ps] = await Promise.all([api.excluidos(), api.unidades({ todas: true }), api.perfis()]);
  const nomeU = new Map(us.map((u) => [u.codigo, u.nome])), nomeP = new Map(ps.map((p) => [p.id, p.nome || p.email]));
  el.append(h('div', { class: 'cartao' },
    h('p', { class: 'ajuda' }, 'PCFs excluídas por engano de registro. Não aparecem no painel, na fila nem nos cálculos, e não podem ser alteradas. Ficam aqui com quem excluiu, quando e por quê.'),
    lista.length === 0 ? h('div', { class: 'vazio' }, 'Nenhum registro excluído.') :
      h('div', { class: 'rolagem' }, h('table', { class: 'tabela' },
        h('thead', {}, h('tr', {}, ['Excluído em', 'Unidade', 'Competência', 'Versão', 'Arquivos', 'Motivo', 'Justificativa', 'Excluído por'].map((t) => h('th', {}, t)))),
        h('tbody', {}, lista.map((x) => h('tr', {},
          h('td', {}, dataHoraBr(x.excluido_em)), h('td', {}, nomeU.get(x.unidade_codigo) || x.unidade_codigo),
          h('td', {}, h('a', { href: `#/pcf/${x.id}` }, competenciaTexto(x.competencia))), h('td', {}, `v${x.versao}`),
          h('td', { class: 'mini' }, [x.excel_nome, x.pdf_nome].filter(Boolean).join(' · ') || '—'),
          h('td', {}, ROTULO_EXCLUSAO[x.exclusao_motivo] || x.exclusao_motivo), h('td', {}, x.exclusao_justificativa),
          h('td', {}, nomeP.get(x.excluido_por) || '—'))))))));
}

async function unidadesTela(el) {
  const [us, perfis] = await Promise.all([api.unidades({ todas: true }), api.perfis()]);
  const analistas = perfis.filter((p) => ['analista', 'gestora', 'admin'].includes(p.perfil) && p.ativo);
  const sincronizar = h('button', { class: 'primario', disabled: estado.usuario.perfil !== 'admin' }, '⟳ Atualizar da base única (SEI Monitor)');
  sincronizar.onclick = async () => {
    sincronizar.disabled = true;
    try { const r = await api.sincronizarUnidades(); aviso(`${r.recebidas} unidade(s) recebida(s) da base única; ${r.desativadas} desativada(s).`, 'ok'); location.reload(); } catch (e) { aviso(e.message, 'erro'); sincronizar.disabled = false; }
  };
  const ultimaSync = us.map((u) => u.sincronizado_em).filter(Boolean).sort().pop();
  el.append(h('div', { class: 'cartao' },
    h('div', { style: { display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap', marginBottom: '12px' } }, sincronizar,
      estado.usuario.perfil === 'admin' ? h('button', { onclick: incluirManual }, '+ Incluir unidade manualmente') : null,
      h('span', { class: 'mini' }, ultimaSync ? `Última atualização: ${new Date(ultimaSync).toLocaleString('pt-BR')}` : 'Unidades, OSS e contratos vêm da base única do SEI Monitor, pelo código fixo da unidade.')),
    h('div', { class: 'rolagem' }, h('table', { class: 'tabela' },
      h('thead', {}, h('tr', {}, ['Unidade', 'OSS', 'Contrato', 'Monitorada', 'Piloto', 'Analista responsável', 'Base da provisão (média dos ordenados do ano anterior)'].map((t) => h('th', {}, t)))),
      h('tbody', {}, us.map((u) => {
        const c = u.config;
        const salvar = async (campos) => { try { await api.salvarConfigUnidade(u.codigo, { monitorada: c.monitorada, piloto: c.piloto, analista_id: c.analista_id || null, base_provisao: c.base_provisao ?? null, ...campos }); Object.assign(c, campos); aviso('Salvo.', 'ok'); } catch (e) { aviso(e.message, 'erro'); } };
        const chk = (campo) => h('input', { type: 'checkbox', style: { width: 'auto' }, checked: Boolean(c[campo]), onchange: (e) => salvar({ [campo]: e.target.checked }) });
        const an = h('select', { onchange: (e) => salvar({ analista_id: e.target.value || null }) }, h('option', { value: '' }, '—'), analistas.map((p) => h('option', { value: p.id, selected: p.id === c.analista_id }, p.nome || p.email)));
        const base = h('input', { type: 'text', inputmode: 'decimal', value: c.base_provisao ? Number(c.base_provisao).toLocaleString('pt-BR', { minimumFractionDigits: 2 }) : '', placeholder: 'R$', onchange: (e) => { const v = Number(String(e.target.value).replace(/\./g, '').replace(',', '.')); salvar({ base_provisao: Number.isNaN(v) || !e.target.value ? null : v }); } });
        return h('tr', { style: { opacity: u.ativo ? 1 : 0.5 } },
          h('td', {}, h('strong', {}, u.sigla || u.nome), h('div', { class: 'mini' }, `${u.nome} · ${u.codigo}${u.ativo ? '' : ' · inativa'}${u.origem === 'manual' ? ' · incluída manualmente' : ''}`)),
          h('td', {}, u.oss_sigla || '—'), h('td', {}, u.contrato_numero || '—', u.contrato_modalidade ? h('div', { class: 'mini' }, u.contrato_modalidade) : null),
          h('td', {}, chk('monitorada')), h('td', {}, chk('piloto')), h('td', {}, an), h('td', {}, base));
      }))))));

  async function incluirManual() {
    const campos = { codigo: h('input', { placeholder: 'mesmo código da base única (ex.: un_001)' }), nome: h('input'), sigla: h('input'), oss_sigla: h('input'), contrato_numero: h('input', { placeholder: '023/2022' }) };
    const ok = await modal({ titulo: 'Incluir unidade manualmente', corpo: h('div', {},
      h('p', { class: 'ajuda' }, 'Use só enquanto a vitrine da base única não estiver no ar. Use o mesmo código da base única, para a sincronização reconhecer a unidade depois.'),
      Object.entries(campos).map(([k, inp]) => h('div', { class: 'campo' }, h('label', {}, { codigo: 'Código', nome: 'Nome', sigla: 'Sigla', oss_sigla: 'OSS (sigla)', contrato_numero: 'Nº do contrato de gestão' }[k]), inp))),
    botoes: [{ texto: 'Cancelar', valor: false }, { texto: 'Incluir', valor: true, classe: 'primario' }] });
    if (!ok) return;
    try { await api.incluirUnidadeManual(Object.fromEntries(Object.entries(campos).map(([k, i]) => [k, i.value.trim() || null]))); aviso('Unidade incluída. Marque-a como monitorada.', 'ok'); location.reload(); } catch (e) { aviso(e.message, 'erro'); }
  }
}

// Usuários: a gestão cadastra, edita, exclui e redefine senhas (função "gerenciar-usuarios").
// As mesmas regras valem no banco: a gestora não mexe em administradores; ninguém muda o
// próprio perfil nem se exclui; sempre sobra um administrador ativo.
const ROTULO_PERFIL = { admin: 'Administrador', gestora: 'Gestora', analista: 'Analista', leitura: 'Leitura' };
function gerarSenha() {
  const letras = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz', digitos = '23456789';
  const r = (n) => { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] % n; };
  let s = ''; for (let i = 0; i < 6; i++) s += letras[r(letras.length)];
  for (let i = 0; i < 4; i++) s += digitos[r(digitos.length)];
  return s;
}

async function usuarios(el) {
  const souAdmin = estado.usuario.perfil === 'admin';
  const ps = (await api.perfis()).filter((p) => !p.excluido).sort((a, b) => (a.nome || a.email || '').localeCompare(b.nome || b.email || ''));
  const perfisPermitidos = souAdmin ? ['leitura', 'analista', 'gestora', 'admin'] : ['leitura', 'analista', 'gestora'];
  el.append(h('div', { class: 'cartao' },
    h('div', { style: { display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap', marginBottom: '12px' } },
      h('button', { class: 'primario', onclick: novo }, '+ Novo usuário'),
      h('span', { class: 'ajuda', style: { margin: 0 } }, souAdmin ? 'Nome, perfil e acesso salvam sozinhos ao alterar.' : 'Nome, perfil e acesso salvam sozinhos ao alterar. Administradores só podem ser alterados pelo administrador.')),
    h('div', { class: 'rolagem' }, h('table', { class: 'tabela' },
      h('thead', {}, h('tr', {}, ['Nome', 'E-mail', 'Perfil', 'Acesso liberado', 'Ações'].map((t) => h('th', {}, t)))),
      h('tbody', {}, ps.map((p) => {
        const proprio = p.id === estado.usuario.id, protegido = !souAdmin && p.perfil === 'admin';
        const dica = proprio ? 'Você não pode mudar o próprio perfil, o próprio acesso nem se excluir.' : protegido ? 'Só o administrador altera administradores.' : '';
        return h('tr', {},
          h('td', {}, h('input', { value: p.nome || '', disabled: protegido, onchange: (e) => salvar(p, { nome: e.target.value.trim() }) })),
          h('td', {}, p.email || '—', p.ativo ? null : h('div', { class: 'mini', style: { color: 'var(--vermelho)' } }, 'aguardando liberação')),
          h('td', {}, h('select', { disabled: proprio || protegido, title: dica, onchange: (e) => salvar(p, { perfil: e.target.value }) },
            (protegido ? ['admin'] : perfisPermitidos).map((x) => h('option', { value: x, selected: x === p.perfil }, ROTULO_PERFIL[x])))),
          h('td', {}, h('input', { type: 'checkbox', style: { width: 'auto' }, checked: p.ativo, disabled: proprio || protegido, title: dica, onchange: (e) => salvar(p, { ativo: e.target.checked }) })),
          h('td', { style: { whiteSpace: 'nowrap' } },
            h('button', { class: 'pequeno', disabled: protegido, title: dica, onclick: () => senha(p) }, 'Senha'), ' ',
            h('button', { class: 'pequeno perigo', disabled: proprio || protegido, title: dica, onclick: () => excluir(p) }, 'Excluir')));
      }))))));

  function recarregar() { el.replaceChildren(); usuarios(el); }
  async function salvar(p, campos) {
    try { await api.salvarPerfil(p.id, campos); Object.assign(p, campos); aviso('Salvo.', 'ok'); }
    catch (e) { aviso(e.message, 'erro'); recarregar(); }
  }
  const executar = async (acao, dados, sucesso) => {
    try { await api.gerenciarUsuario(acao, dados); aviso(sucesso, 'ok'); recarregar(); return true; }
    catch (e) { aviso(e.message, 'erro'); recarregar(); return false; }
  };

  async function novo() {
    const nome = h('input', { placeholder: 'Nome como deve aparecer no sistema' });
    const email = h('input', { type: 'email', placeholder: 'nome@saude.pe.gov.br' });
    const perfil = h('select', {}, perfisPermitidos.map((x) => h('option', { value: x, selected: x === 'analista' }, ROTULO_PERFIL[x])));
    const sp = h('input', { value: gerarSenha(), style: { fontFamily: 'monospace' } });
    const modoSenha = h('input', { type: 'radio', name: 'modo', checked: true, style: { width: 'auto' } });
    const modoConvite = h('input', { type: 'radio', name: 'modo', style: { width: 'auto' } });
    const r = await modal({ titulo: 'Novo usuário', corpo: h('div', {},
      h('div', { class: 'campo' }, h('label', {}, 'Nome'), nome),
      h('div', { class: 'campo' }, h('label', {}, 'E-mail'), email),
      h('div', { class: 'campo' }, h('label', {}, 'Perfil'), perfil),
      h('div', { class: 'campo' }, h('label', {}, 'Primeiro acesso'),
        h('label', { style: { display: 'flex', gap: '6px', alignItems: 'center', fontWeight: 400 } }, modoSenha, 'Senha provisória (passe à pessoa; ela pode trocar em "Minha senha")'),
        sp,
        h('label', { style: { display: 'flex', gap: '6px', alignItems: 'center', fontWeight: 400, marginTop: '8px' } }, modoConvite, 'Convite por e-mail (a pessoa define a senha pelo link)'),
        h('p', { class: 'ajuda' }, 'O e-mail gratuito do Supabase envia poucas mensagens por hora. Se o convite não chegar, use a senha provisória.'))),
      botoes: [{ texto: 'Cancelar', valor: null }, { texto: 'Cadastrar', classe: 'primario',
        valor: () => ({ nome: nome.value.trim(), email: email.value.trim(), perfil: perfil.value, modo: modoConvite.checked ? 'convite' : 'senha', senha: sp.value.trim() }) }] });
    if (!r) return;
    const ok = await executar('criar', r, r.modo === 'convite' ? `Convite enviado para ${r.email}.` : `Usuário cadastrado. Senha provisória: ${r.senha}`);
    if (ok && r.modo === 'senha') await modal({ titulo: 'Anote a senha provisória', corpo: h('div', {},
      h('p', {}, `E-mail: ${r.email}`), h('p', {}, 'Senha provisória: ', h('b', { style: { fontFamily: 'monospace', fontSize: '16px' } }, r.senha)),
      h('p', { class: 'ajuda' }, 'Passe a senha pessoalmente ou por canal seguro (não pelo SEI). No primeiro acesso, a pessoa troca em "Minha senha", no topo.')) });
  }

  async function senha(p) {
    const sp = h('input', { value: gerarSenha(), style: { fontFamily: 'monospace' } });
    const r = await modal({ titulo: `Senha de ${p.nome || p.email}`, corpo: h('div', {},
      h('p', {}, 'Escolha como redefinir:'),
      h('div', { class: 'campo' }, h('label', {}, 'Nova senha provisória'), sp),
      h('p', { class: 'ajuda' }, 'Ou envie um link para o e-mail da pessoa, para ela mesma criar a senha.')),
      botoes: [{ texto: 'Cancelar', valor: null }, { texto: 'Enviar link por e-mail', valor: 'link' }, { texto: 'Definir senha provisória', valor: 'senha', classe: 'primario' }] });
    if (!r) return;
    if (r === 'link') return executar('link', { id: p.id }, `Link de redefinição enviado para ${p.email}.`);
    const nova = sp.value.trim();
    const ok = await executar('senha', { id: p.id, senha: nova }, 'Senha provisória definida.');
    if (ok) await modal({ titulo: 'Anote a senha provisória', corpo: h('div', {}, h('p', {}, `E-mail: ${p.email}`),
      h('p', {}, 'Senha provisória: ', h('b', { style: { fontFamily: 'monospace', fontSize: '16px' } }, nova))) });
  }

  async function excluir(p) {
    const ok = await modal({ titulo: `Excluir ${p.nome || p.email}?`, corpo: h('div', {},
      h('p', {}, 'A pessoa perde o acesso ao sistema na hora e o login dela é apagado.'),
      h('p', { class: 'ajuda' }, 'O nome continua aparecendo no histórico das PCFs em que ela trabalhou. Para só suspender o acesso por um tempo, desmarque "Acesso liberado" em vez de excluir.')),
      botoes: [{ texto: 'Cancelar', valor: false }, { texto: 'Excluir', valor: true, classe: 'perigo' }] });
    if (ok) await executar('excluir', { id: p.id }, 'Usuário excluído.');
  }
}

async function regras(el) {
  const rs = await api.regras();
  el.append(h('div', { class: 'cartao' },
    h('p', { class: 'ajuda' }, 'A gravidade decide o que acontece: "bloqueante" impede publicar a PCF enquanto o alerta não for descartado; "atenção" e "informativo" só sinalizam. As regras marcadas como Fase 2 dependem dos extratos e da planilha de custos.'),
    h('table', { class: 'tabela' }, h('thead', {}, h('tr', {}, ['Código', 'Grupo', 'Regra', 'Gravidade', 'Ativa', 'Parâmetros'].map((t) => h('th', {}, t)))),
      h('tbody', {}, rs.map((r) => {
        const par = h('input', { value: JSON.stringify(r.parametros || {}), style: { fontFamily: 'monospace', fontSize: '12px' }, onchange: (e) => { try { salvar(r, { parametros: JSON.parse(e.target.value || '{}') }); } catch { aviso('Parâmetros inválidos (use o formato {"chave": valor}).', 'erro'); } } });
        return h('tr', {}, h('td', {}, h('strong', {}, r.codigo)), h('td', {}, r.grupo), h('td', {}, r.descricao),
          h('td', {}, h('select', { onchange: (e) => salvar(r, { gravidade: e.target.value }) }, ['bloqueante', 'atencao', 'informativo'].map((g) => h('option', { value: g, selected: g === r.gravidade }, ROTULO_GRAVIDADE[g])))),
          h('td', {}, h('input', { type: 'checkbox', style: { width: 'auto' }, checked: r.ativa, onchange: (e) => salvar(r, { ativa: e.target.checked }) })),
          h('td', {}, Object.keys(r.parametros || {}).length ? par : h('span', { class: 'mini' }, '—')));
      })))));
  async function salvar(r, campos) { try { await api.salvarRegra(r.codigo, campos); Object.assign(r, campos); aviso('Regra atualizada.', 'ok'); } catch (e) { aviso(e.message, 'erro'); } }
}
