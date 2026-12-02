// Painel geral: mapa de calor unidades × meses e resumo do ano.
import { api } from '../api.js';
import { h, dinheiro, pct, ROTULO_STATUS, competenciaTexto } from '../ui.js';
import { ir } from '../app.js';

const MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

export async function render(el) {
  const hoje = new Date();
  let ano = Number(sessionStorage.getItem('ggccg-ano')) || hoje.getFullYear();
  const filtroTipo = h('select', { style: { width: 'auto' } });
  const filtroOss = h('select', { style: { width: 'auto' } });
  const seletorAno = h('select', { style: { width: 'auto' } }, [hoje.getFullYear() + 1, hoje.getFullYear(), hoje.getFullYear() - 1, hoje.getFullYear() - 2].map((a) => h('option', { value: a, selected: a === ano }, a)));
  const corpo = h('div');
  el.append(
    h('div', { class: 'cabecalho-tela' },
      h('div', {}, h('h1', {}, 'Painel'), h('p', { class: 'sub' }, 'Situação de cada PCF por unidade e competência')),
      h('div', { class: 'acoes' }, h('label', { style: { margin: 0, alignSelf: 'center' } }, 'Ano'), seletorAno, filtroTipo, filtroOss)),
    corpo);

  const unidades = await api.unidades();
  const tipos = [...new Set(unidades.map((u) => u.tipo).filter(Boolean))].sort();
  const osss = [...new Set(unidades.map((u) => u.oss_sigla).filter(Boolean))].sort();
  filtroTipo.append(h('option', { value: '' }, 'Todos os tipos'), ...tipos.map((t) => h('option', { value: t }, t)));
  filtroOss.append(h('option', { value: '' }, 'Todas as OSS'), ...osss.map((t) => h('option', { value: t }, t)));

  async function desenhar() {
    corpo.replaceChildren(h('div', { class: 'vazio' }, 'Carregando…'));
    const linhas = await api.painel(ano);
    const us = unidades.filter((u) => (!filtroTipo.value || u.tipo === filtroTipo.value) && (!filtroOss.value || u.oss_sigla === filtroOss.value));
    const doAno = linhas.filter((l) => us.some((u) => u.codigo === l.unidade_codigo));
    const porCelula = new Map(doAno.map((l) => [`${l.unidade_codigo}|${Number(String(l.competencia).slice(5, 7))}`, l]));

    // ---- indicadores do ano
    const emAnalise = doAno.filter((l) => ['em_analise', 'pendencia_oss', 'parecer'].includes(l.status));
    const comBloqueio = doAno.filter((l) => l.bloqueantes_abertos > 0 && l.status !== 'publicada');
    const publicadas = doAno.filter((l) => l.status === 'publicada');
    const ultimoPorUnidade = new Map();
    doAno.forEach((l) => { const a = ultimoPorUnidade.get(l.unidade_codigo); if (!a || a.competencia < l.competencia) ultimoPorUnidade.set(l.unidade_codigo, l); });
    const emDeficit = [...ultimoPorUnidade.values()].filter((l) => Number(l.resultado_apos) < 0);
    const kpis = h('div', { class: 'grade c4', style: { marginBottom: '16px' } },
      kpi('PCFs registradas', doAno.length, `${us.length} unidade(s) monitorada(s)`),
      kpi('Em análise', emAnalise.length, `${emAnalise.filter((l) => l.status === 'pendencia_oss').length} com pendência da OSS`),
      kpi('Com alerta bloqueante', comBloqueio.length, 'precisam de decisão ou nova versão', comBloqueio.length ? 'neg' : ''),
      kpi('Publicadas', publicadas.length, `${emDeficit.length} unidade(s) em déficit no último mês`));

    // ---- mapa de calor
    const mapa = h('table', { class: 'mapa' },
      h('thead', {}, h('tr', {}, h('th', { class: 'unid' }, 'Unidade'), MESES.map((m) => h('th', {}, m)))),
      h('tbody', {}, us.length ? us.map((u) => h('tr', {},
        h('td', { class: 'unid' }, h('a', { href: `#/unidade/${u.codigo}` }, u.sigla || u.nome), ' ', h('small', {}, u.oss_sigla || '')),
        MESES.map((_, i) => celula(porCelula.get(`${u.codigo}|${i + 1}`), u, i + 1))))
        : h('tr', {}, h('td', { colspan: 13, class: 'vazio' }, 'Nenhuma unidade monitorada. Marque as unidades em Cadastros e regras.'))));

    // ---- último resultado por unidade
    const ult = [...ultimoPorUnidade.values()].sort((a, b) => (a.unidade_sigla || '').localeCompare(b.unidade_sigla || ''));
    const tabela = h('table', { class: 'tabela' },
      h('thead', {}, h('tr', {}, ['Unidade', 'Competência', 'Situação', 'Resultado antes das provisões', 'Resultado após as provisões (oficial)', 'Resultado apurado pela SES', 'Execução financeira'].map((t, i) => h('th', { class: i > 2 ? 'num' : '' }, t)))),
      h('tbody', {}, ult.length ? ult.map((l) => h('tr', { class: 'clicavel', onclick: () => ir(`/pcf/${l.pcf_id}`) },
        h('td', {}, l.unidade_sigla || l.unidade_nome), h('td', {}, competenciaTexto(l.competencia)), h('td', {}, ROTULO_STATUS[l.status]),
        h('td', { class: 'num' }, dinheiro(Number(l.resultado_antes))), h('td', { class: 'num' }, dinheiro(Number(l.resultado_apos))),
        h('td', { class: 'num' }, dinheiro(Number(l.resultado_apurado))), h('td', { class: 'num' }, pct(l.execucao_financeira))))
        : h('tr', {}, h('td', { colspan: 7, class: 'vazio' }, 'Ainda não há PCF registrada neste ano.'))));

    corpo.replaceChildren(kpis,
      h('div', { class: 'cartao' }, h('h2', {}, `Mapa das PCFs — ${ano}`), h('div', { style: { overflowX: 'auto' } }, mapa),
        h('div', { class: 'legenda' },
          leg('publicada', 'Publicada'), leg('ok', 'Em análise, sem pendências'), leg('atencao', 'Com alerta de atenção'),
          leg('bloqueante', 'Com alerta bloqueante'), leg('pendencia_oss', 'Pendência com a OSS'), leg('vazia', 'Não registrada'))),
      h('div', { class: 'cartao' }, h('h2', {}, 'Último resultado registrado por unidade'), h('div', { style: { overflowX: 'auto' } }, tabela)));
  }

  seletorAno.onchange = () => { ano = Number(seletorAno.value); sessionStorage.setItem('ggccg-ano', ano); desenhar(); };
  filtroTipo.onchange = desenhar; filtroOss.onchange = desenhar;
  await desenhar();
}

function kpi(rot, val, det, classe = '') {
  return h('div', { class: 'kpi' }, h('div', { class: 'rot' }, rot), h('div', { class: `val ${classe}` }, String(val)), h('div', { class: 'det' }, det));
}
function leg(classe, texto) { return h('span', {}, h('i', { class: `celula ${classe}`, style: { height: '14px', minWidth: '14px' } }), texto); }

function celula(l, u, mes) {
  if (!l) return h('td', {}, h('div', { class: 'celula vazia', title: `${u.sigla || u.nome} · mês ${mes}: não registrada` }, '—'));
  let classe = 'ok', txt = '✓';
  if (l.status === 'publicada') { classe = 'publicada'; txt = 'Pub.'; }
  else if (l.status === 'pendencia_oss') { classe = 'pendencia_oss'; txt = 'OSS'; }
  else if (l.bloqueantes_abertos > 0) { classe = 'bloqueante'; txt = `${l.bloqueantes_abertos} bloq.`; }
  else if (l.atencao_abertos > 0) { classe = 'atencao'; txt = `${l.atencao_abertos} at.`; }
  if (l.versao > 1) txt += ` v${l.versao}`;
  const titulo = `${u.sigla || u.nome} · ${competenciaTexto(l.competencia)}\n${ROTULO_STATUS[l.status]} · versão ${l.versao}\nAlertas em aberto: ${l.alertas_abertos}`;
  return h('td', {}, h('div', { class: `celula ${classe}`, title: titulo, role: 'button', tabindex: 0, onclick: () => ir(`/pcf/${l.pcf_id}`), onkeydown: (e) => { if (e.key === 'Enter') ir(`/pcf/${l.pcf_id}`); } }, txt));
}
