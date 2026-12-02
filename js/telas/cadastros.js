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

async function usuarios(el) {
  const ps = await api.perfis();
  el.append(h('div', { class: 'cartao' },
    h('p', { class: 'ajuda' }, 'Novos usuários entram como "leitura". O administrador cria o acesso em Supabase → Authentication → Add user (ou convida por e-mail) e depois ajusta o perfil aqui.'),
    h('table', { class: 'tabela' }, h('thead', {}, h('tr', {}, ['Nome', 'E-mail', 'Perfil', 'Ativo'].map((t) => h('th', {}, t)))),
      h('tbody', {}, ps.map((p) => h('tr', {},
        h('td', {}, h('input', { value: p.nome || '', onchange: (e) => salvar(p, { nome: e.target.value }) })), h('td', {}, p.email || '—'),
        h('td', {}, h('select', { onchange: (e) => salvar(p, { perfil: e.target.value }) }, ['leitura', 'analista', 'gestora', 'admin'].map((x) => h('option', { value: x, selected: x === p.perfil }, x)))),
        h('td', {}, h('input', { type: 'checkbox', style: { width: 'auto' }, checked: p.ativo, onchange: (e) => salvar(p, { ativo: e.target.checked }) }))))))));
  async function salvar(p, campos) { try { await api.salvarPerfil(p.id, campos); aviso('Salvo.', 'ok'); } catch (e) { aviso(e.message, 'erro'); } }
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
