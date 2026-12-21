// Registro de atividades (só administrador): tudo o que foi feito no sistema,
// por quem e quando. Lê a consulta "vw_atividades" (migração 005). Somente leitura.
import { api } from '../api.js';
import { h, aviso, modal, dataHoraBr, dataBr, ROTULO_STATUS, ROTULO_EXCLUSAO, ROTULO_AJUSTE } from '../ui.js';
import { brl } from '../nucleo/util.js';
import { DADOS_LOCAIS } from '../modo.js';
import { estado } from '../app.js';

const ROTULO_PERFIL = { admin: 'Administrador', gestora: 'Gestora', analista: 'Analista', leitura: 'Leitura' };
const ROTULO_SITUACAO_SUG = { nova: 'Nova', em_analise: 'Em análise', planejada: 'Planejada', implementada: 'Implementada', recusada: 'Não será feita' };
const AREAS = { acesso: 'Acessos', pcf: 'PCFs', ajuste: 'Ajustes', alerta: 'Alertas', unidade: 'Unidades', regra: 'Regras', usuario: 'Usuários', sugestao: 'Sugestões' };
const CAMPOS = {
  status: 'Situação', analista_id: 'Analista responsável', data_entrega: 'Data de entrega', data_conferencia_sipef: 'Conferência no SIPEF',
  sei_processo: 'Processo SEI', sei_documento: 'Documento SEI', parecer_texto: 'Texto do parecer', situacao_alertas: 'Situação dos alertas',
  publicado_por: 'Publicado por', publicado_em: 'Publicado em', exclusao_motivo: 'Motivo da exclusão', exclusao_justificativa: 'Justificativa da exclusão',
  excluido_por: 'Excluído por', excluido_em: 'Excluído em', status_antes_substituicao: 'Situação antes da substituição', versao: 'Versão',
  competencia: 'Competência', unidade_codigo: 'Unidade', excel_nome: 'Arquivo Excel', pdf_nome: 'Arquivo PDF', modelo: 'Modelo da PCF',
  meta: 'Cabeçalho lido do Excel', certificado: 'Certificado e signatários', conferencia: 'Conferência Excel × PDF',
  tipo: 'Tipo', chave: 'Rubrica', valor: 'Valor', justificativa: 'Justificativa', sei: 'SEI', ativo: 'Ativo', ativa: 'Ativa',
  regra: 'Regra', gravidade: 'Gravidade', titulo: 'Título', detalhe: 'Detalhe', decidido_por: 'Decidido por', decidido_em: 'Decidido em',
  parametros: 'Parâmetros', descricao: 'Descrição', grupo: 'Grupo',
  monitorada: 'Monitorada', piloto: 'Piloto', base_provisao: 'Base da provisão', observacoes: 'Observações',
  nome: 'Nome', email: 'E-mail', perfil: 'Perfil', excluido: 'Excluído',
  categoria: 'Tipo', tela: 'Tela', resposta: 'Resposta', respondido_por: 'Respondido por', respondido_em: 'Respondido em',
  email_enviado_em: 'E-mail enviado em', email_erro: 'Erro no e-mail', anexos: 'Anexos', numero: 'Número',
};
const OCULTOS = new Set(['id', 'pcf_id', 'recorte', 'criado_em', 'criado_por', 'atualizado_em', 'atualizado_por', 'autor_id', 'excel_hash', 'pdf_hash']);

let nomes = new Map();   // id do perfil → nome (para "analista responsável", "decidido por"...)
const nomeDe = (id) => (id ? nomes.get(id) || 'usuário removido' : '—');
const rotuloCampo = (k) => CAMPOS[k] || k.replace(/_/g, ' ');
const listaCampos = (cs) => (cs || []).filter((k) => !OCULTOS.has(k)).map(rotuloCampo).join(', ');
const simNao = (v) => (v === true || v === 'true' ? 'Sim' : v === false || v === 'false' ? 'Não' : v);

function valorTexto(k, v) {
  if (v === null || v === undefined || v === '') return '—';
  if (k.endsWith('_id') || k.endsWith('_por')) return nomeDe(v);
  if (typeof v === 'boolean') return simNao(v);
  if (k === 'status') return ROTULO_STATUS[v] || ROTULO_SITUACAO_SUG[v] || v;
  if (k === 'perfil') return ROTULO_PERFIL[v] || v;
  if (k === 'exclusao_motivo') return ROTULO_EXCLUSAO[v] || v;
  if (k === 'tipo' && ROTULO_AJUSTE[v]) return ROTULO_AJUSTE[v];
  if (['valor', 'base_provisao'].includes(k) && !Number.isNaN(Number(v))) return brl(Number(v));
  if (k === 'competencia') return String(v).slice(0, 7).split('-').reverse().join('/');
  if (/_em$/.test(k)) return dataHoraBr(v);
  if (/^data_/.test(k)) return dataBr(v);
  if (k === 'anexos' && Array.isArray(v)) return v.length ? v.map((a) => a.nome).join(', ') : 'nenhum';
  if (typeof v === 'object') return '(dados técnicos — veja abaixo)';
  const t = String(v);
  return t.length > 400 ? `${t.slice(0, 400)}…` : t;
}

// Frase do que foi feito, a partir do evento e dos dados antes/depois.
export function descrever(l) {
  const a = l.antes || {}, d = l.depois || {}, x = { ...a, ...d };
  switch (l.evento) {
    case 'login': return 'Entrou no sistema';
    case 'acesso': return 'Acessou o sistema (já estava conectado)';
    case 'logout': return 'Saiu do sistema';
    case 'senha_propria': return 'Definiu ou trocou a própria senha';
    case 'usuario_criado': case 'usuario_excluido': case 'usuario_senha': case 'usuario_link':
    case 'unidades_sincronizadas': case 'unidade_incluida': return d.descricao || l.evento;
    case 'pcf_registrada': return `Registrou a PCF (versão ${x.versao ?? '?'})`;
    case 'pcf_publicada': return 'Publicou a PCF';
    case 'pcf_excluida': return `Excluiu o registro da PCF. Motivo: ${ROTULO_EXCLUSAO[d.exclusao_motivo] || d.exclusao_motivo || '—'}`;
    case 'pcf_substituida': return 'PCF substituída por uma versão mais nova';
    case 'pcf_situacao': return `Mudou a situação da PCF: ${ROTULO_STATUS[a.status] || a.status} → ${ROTULO_STATUS[d.status] || d.status}`;
    case 'pcf_dados': return `Alterou dados da PCF: ${listaCampos(l.campos) || 'sem mudança visível'}`;
    case 'pcf_apagada': return 'Apagou o registro da PCF';
    case 'ajuste_incluido': return `Incluiu ajuste: ${ROTULO_AJUSTE[d.tipo] || d.tipo} de ${brl(Number(d.valor))}`;
    case 'ajuste_desativado': return `Desativou ajuste: ${ROTULO_AJUSTE[x.tipo] || x.tipo} de ${brl(Number(x.valor))}`;
    case 'ajuste_alterado': return `Alterou ajuste: ${listaCampos(l.campos)}`;
    case 'alerta_gerado': return `Alerta gerado na conferência: ${d.regra} · ${d.titulo}`;
    case 'alerta_confirmado': return `Confirmou o alerta ${x.regra} · ${x.titulo}`;
    case 'alerta_descartado': return `Descartou o alerta ${x.regra} · ${x.titulo}`;
    case 'alerta_aberto': return `Reabriu o alerta ${x.regra} · ${x.titulo}`;
    case 'alerta_alterado': return `Alterou o alerta ${x.regra}: ${listaCampos(l.campos)}`;
    case 'alerta_apagado': return `Apagou o alerta ${x.regra}`;
    case 'regra_incluida': return `Regra cadastrada: ${x.codigo}`;
    case 'regra_alterada':
      if ((l.campos || []).includes('ativa')) return `${d.ativa ? 'Ativou' : 'Desativou'} a regra ${x.codigo}`;
      return `Alterou a regra ${x.codigo}: ${listaCampos(l.campos)}`;
    case 'unidade_configurada':
      if (l.acao === 'INSERT') return `Configurou a unidade: monitorada ${simNao(d.monitorada).toLowerCase()}, piloto ${simNao(d.piloto).toLowerCase()}`;
      return `Alterou a configuração da unidade: ${(l.campos || []).map((k) => `${rotuloCampo(k).toLowerCase()} ${valorTexto(k, d[k])}`).join('; ')}`;
    case 'usuario_cadastrado': return `Usuário criado: ${x.nome || x.email}`;
    case 'usuario_perfil': return `Mudou o perfil de ${x.nome || x.email}: ${ROTULO_PERFIL[a.perfil] || a.perfil} → ${ROTULO_PERFIL[d.perfil] || d.perfil}`;
    case 'usuario_liberado': return `Liberou o acesso de ${x.nome || x.email}`;
    case 'usuario_suspenso': return `Suspendeu o acesso de ${x.nome || x.email}`;
    case 'usuario_excluido_marca': case 'usuario_excluido_auto': return `Usuário ${x.nome || x.email} marcado como excluído`;
    case 'usuario_dados': return `Alterou dados do usuário ${x.nome || x.email}: ${listaCampos(l.campos)}`;
    case 'sugestao_enviada': return `Enviou a sugestão nº ${d.numero}: ${d.titulo}`;
    case 'sugestao_respondida':
      return `Atualizou a sugestão nº ${x.numero}${a.status !== d.status ? `: situação ${ROTULO_SITUACAO_SUG[d.status] || d.status}` : ''}${a.resposta !== d.resposta ? ' (resposta ao autor)' : ''}`;
    case 'sugestao_excluida': return `Excluiu a sugestão nº ${a.numero}: ${a.titulo}`;
    case 'sugestao_email': return `Envio do e-mail da sugestão nº ${x.numero}${d.email_erro ? ' (falhou)' : ''}`;
    default: return `${l.tabela}: ${l.acao}`;
  }
}

// O banco marca "usuario_excluido" tanto na ação da tela quanto na mudança do perfil.
const eventoTela = (l) => (l.tabela === 'perfis' && l.evento === 'usuario_excluido' ? { ...l, evento: 'usuario_excluido_marca' } : l);

function navegador(ua) {
  if (!ua) return '';
  const b = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'Navegador';
  const s = /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iPhone/iPad' : /Windows/.test(ua) ? 'Windows' : /Mac OS/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : '';
  return [b, s].filter(Boolean).join(' · ');
}

const hojeISO = () => new Date().toLocaleDateString('sv-SE');   // aaaa-mm-dd no fuso do computador
const somarDias = (iso, n) => { const t = new Date(`${iso}T12:00:00`); t.setDate(t.getDate() + n); return t.toLocaleDateString('sv-SE'); };
const inicioDoDia = (iso) => new Date(`${iso}T00:00:00`).toISOString();

export async function render(el) {
  if (estado.usuario?.perfil !== 'admin') { el.append(h('div', { class: 'cartao vazio' }, 'Só o administrador do sistema vê o registro de atividades.')); return; }
  el.append(h('div', { class: 'cabecalho-tela' }, h('div', {},
    h('h1', {}, 'Registro de atividades'),
    h('p', { class: 'sub' }, 'Tudo o que foi feito no sistema, por quem e quando. Os registros não podem ser alterados nem apagados.'))));
  if (DADOS_LOCAIS) { el.append(h('div', { class: 'cartao vazio' }, 'O registro de atividades só existe no sistema oficial (não no treinamento nem na demonstração).')); return; }

  try { nomes = new Map((await api.perfis()).map((p) => [p.id, p.nome || p.email])); } catch { nomes = new Map(); }

  const periodo = h('select', { style: { width: 'auto' } },
    [['hoje', 'Hoje'], ['7', 'Últimos 7 dias'], ['30', 'Últimos 30 dias'], ['mes', 'Este mês'], ['tudo', 'Todo o período'], ['outro', 'Escolher datas…']]
      .map(([v, t]) => h('option', { value: v, selected: v === '7' }, t)));
  const de = h('input', { type: 'date', value: somarDias(hojeISO(), -6), style: { width: 'auto' } });
  const ate = h('input', { type: 'date', value: hojeISO(), style: { width: 'auto' } });
  const datas = h('span', { class: 'oculto', style: { display: 'inline-flex', gap: '6px', alignItems: 'center' } }, de, 'até', ate);
  const usuario = h('select', { style: { width: 'auto' } }, h('option', { value: '' }, 'Todas as pessoas'),
    [...nomes.entries()].sort((x, y) => x[1].localeCompare(y[1])).map(([id, n]) => h('option', { value: id }, n)));
  const area = h('select', { style: { width: 'auto' } }, h('option', { value: '' }, 'Todas as áreas'), Object.entries(AREAS).map(([k, t]) => h('option', { value: k }, t)));
  const busca = h('input', { type: 'search', placeholder: 'Procurar (unidade, nome, justificativa…)', style: { maxWidth: '280px' } });
  const automaticos = h('input', { type: 'checkbox', style: { width: 'auto' } });
  const exportar = h('button', { class: 'pequeno', title: 'Baixar em Excel o que está filtrado' }, '⬇ Exportar Excel');
  const resumo = h('div', { class: 'mini', style: { margin: '4px 0 10px' } });
  const corpo = h('tbody');
  const mais = h('button', { class: 'oculto' }, 'Carregar mais');
  const vazio = h('div', { class: 'vazio oculto' }, 'Nenhuma atividade com estes filtros.');

  el.append(h('div', { class: 'cartao' },
    h('div', { class: 'at-filtros' }, periodo, datas, usuario, area, busca,
      h('label', { class: 'at-check', title: 'Alertas gerados pela conferência, substituição de versão, envios de e-mail e mudanças feitas pelo próprio sistema' }, automaticos, 'Mostrar registros automáticos'),
      exportar),
    resumo,
    h('div', { class: 'rolagem' }, h('table', { class: 'tabela at-tabela' },
      h('thead', {}, h('tr', {}, ['Quando', 'Quem', 'Área', 'O que fez', 'Sobre'].map((t) => h('th', {}, t)))), corpo)),
    vazio, h('div', { style: { textAlign: 'center', marginTop: '10px' } }, mais)));

  function filtros() {
    const hoje = hojeISO();
    let i = null, f = null;
    if (periodo.value === 'hoje') i = hoje;
    else if (periodo.value === '7') i = somarDias(hoje, -6);
    else if (periodo.value === '30') i = somarDias(hoje, -29);
    else if (periodo.value === 'mes') i = `${hoje.slice(0, 8)}01`;
    else if (periodo.value === 'outro') { i = de.value || null; f = ate.value || null; }
    return { de: i ? inicioDoDia(i) : null, ate: f ? inicioDoDia(somarDias(f, 1)) : null,
      por: usuario.value || null, area: area.value || null, busca: busca.value.trim() || null, automaticos: automaticos.checked };
  }

  let pagina = 0, total = 0, mostradas = 0, pedido = 0;
  async function carregar(reiniciar = true) {
    const meu = ++pedido;
    if (reiniciar) { pagina = 0; mostradas = 0; corpo.replaceChildren(); resumo.textContent = 'Carregando…'; }
    mais.disabled = true;
    try {
      const r = await api.atividades({ ...filtros(), pagina });
      if (meu !== pedido) return;
      total = r.total; mostradas += r.linhas.length;
      corpo.append(...r.linhas.map(linha));
      resumo.textContent = total ? `${total.toLocaleString('pt-BR')} registro(s) · mostrando ${mostradas.toLocaleString('pt-BR')}` : '';
      vazio.classList.toggle('oculto', total > 0);
      mais.classList.toggle('oculto', mostradas >= total);
      pagina += 1;
    } catch (e) { resumo.textContent = ''; aviso(e.message, 'erro'); }
    mais.disabled = false;
  }
  function linha(l0) {
    const l = eventoTela(l0);
    return h('tr', { class: `clicavel${l.automatico ? ' at-auto' : ''}`, onclick: () => detalhe(l) },
      h('td', { style: { whiteSpace: 'nowrap' } }, dataHoraBr(l.em)),
      h('td', {}, l.por_nome, l.por_perfil ? h('div', { class: 'mini' }, ROTULO_PERFIL[l.por_perfil] || l.por_perfil) : null),
      h('td', {}, h('span', { class: `etiqueta at-${l.area}` }, AREAS[l.area] || l.area)),
      h('td', {}, descrever(l), l.automatico ? h('span', { class: 'mini' }, ' · automático') : null),
      h('td', { class: 'mini' }, l.alvo || '—'));
  }

  function detalhe(l) {
    const d = l.depois || {}, a = l.antes || {};
    const campos = l.acao === 'UPDATE' ? (l.campos || []).filter((k) => !OCULTOS.has(k))
      : Object.keys(l.acao === 'DELETE' ? a : d).filter((k) => !OCULTOS.has(k) && !(l.tabela === 'sistema' && ['descricao', 'alvo', 'ip', 'navegador'].includes(k)));
    const mudancas = campos.length ? h('table', { class: 'tabela at-diff' },
      h('thead', {}, h('tr', {}, h('th', {}, 'Campo'), l.acao === 'UPDATE' ? h('th', {}, 'Antes') : null, h('th', {}, l.acao === 'UPDATE' ? 'Depois' : 'Valor'))),
      h('tbody', {}, campos.map((k) => h('tr', {}, h('td', {}, rotuloCampo(k)),
        l.acao === 'UPDATE' ? h('td', {}, valorTexto(k, a[k])) : null,
        h('td', {}, valorTexto(k, l.acao === 'DELETE' ? a[k] : d[k])))))) : null;
    const corpoModal = h('div', { class: 'at-detalhe' },
      h('dl', { class: 'lista-def' },
        h('dt', {}, 'Quando'), h('dd', {}, new Date(l.em).toLocaleString('pt-BR')),
        h('dt', {}, 'Quem'), h('dd', {}, l.por_nome, l.por_perfil ? ` (${ROTULO_PERFIL[l.por_perfil] || l.por_perfil})` : ''),
        h('dt', {}, 'Área'), h('dd', {}, AREAS[l.area] || l.area),
        l.alvo ? [h('dt', {}, 'Sobre'), h('dd', {}, l.alvo)] : null,
        d.ip ? [h('dt', {}, 'Endereço IP'), h('dd', {}, d.ip)] : null,
        d.navegador ? [h('dt', {}, 'Navegador'), h('dd', {}, navegador(d.navegador), h('div', { class: 'mini' }, d.navegador))] : null,
        l.por === null ? [h('dt', {}, 'Observação'), h('dd', { class: 'mini' }, 'Feito pelo próprio sistema ou direto no painel do Supabase, sem usuário do sistema.')] : null),
      mudancas ? [h('h3', { style: { margin: '14px 0 6px', fontSize: '14px' } }, l.acao === 'UPDATE' ? 'O que mudou' : 'Dados registrados'), mudancas] : null,
      h('details', { class: 'at-tecnico' }, h('summary', {}, 'Dados técnicos (como gravado no banco)'),
        h('pre', {}, JSON.stringify({ tabela: l.tabela, acao: l.acao, registro: l.registro, antes: l.antes, depois: l.depois }, null, 2))));
    modal({ titulo: descrever(l), corpo: corpoModal });
  }

  async function baixarExcel() {
    if (!window.XLSX) return aviso('A biblioteca de Excel não carregou. Recarregue a página.', 'erro');
    exportar.disabled = true;
    const original = exportar.textContent;
    try {
      const f = filtros(), linhas = [];
      for (let p = 0; p < 200; p += 1) {
        exportar.textContent = `Preparando… ${linhas.length}`;
        const r = await api.atividades({ ...f, pagina: p, tamanho: 500 });
        linhas.push(...r.linhas);
        if (linhas.length >= r.total || !r.linhas.length) break;
      }
      const dados = linhas.map((l0) => { const l = eventoTela(l0); return {
        'Data e hora': new Date(l.em).toLocaleString('pt-BR'), Pessoa: l.por_nome, Perfil: ROTULO_PERFIL[l.por_perfil] || '',
        Área: AREAS[l.area] || l.area, 'O que fez': descrever(l), Sobre: l.alvo || '', Automático: l.automatico ? 'Sim' : 'Não',
        'Campos alterados': listaCampos(l.campos), IP: l.depois?.ip || '', Navegador: navegador(l.depois?.navegador), 'Nº do registro': l.id }; });
      const ws = window.XLSX.utils.json_to_sheet(dados);
      ws['!cols'] = [18, 24, 12, 12, 70, 40, 10, 30, 16, 18, 12].map((wch) => ({ wch }));
      const wb = window.XLSX.utils.book_new();
      window.XLSX.utils.book_append_sheet(wb, ws, 'Atividades');
      window.XLSX.writeFile(wb, `GGCCG_registro_de_atividades_${hojeISO()}.xlsx`);
      aviso(`${dados.length} registro(s) exportado(s).`, 'ok');
    } catch (e) { aviso(e.message, 'erro'); }
    exportar.textContent = original; exportar.disabled = false;
  }

  let espera;
  periodo.onchange = () => { datas.classList.toggle('oculto', periodo.value !== 'outro'); carregar(); };
  [de, ate, usuario, area, automaticos].forEach((c) => { c.onchange = () => carregar(); });
  busca.oninput = () => { clearTimeout(espera); espera = setTimeout(() => carregar(), 400); };
  mais.onclick = () => carregar(false);
  exportar.onclick = baixarExcel;
  carregar();
}
