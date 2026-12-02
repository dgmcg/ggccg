// Ficha da unidade: linha do tempo do ano, maiores despesas e variações.
import { api } from '../api.js';
import { h, dinheiro, pct, competenciaTexto, ROTULO_STATUS } from '../ui.js';
import { ir } from '../app.js';
import { ITENS } from '../nucleo/plano-contas.js';
import { brl } from '../nucleo/util.js';

export async function render(el, [codigo, anoParam]) {
  const unidades = await api.unidades({ todas: false });
  const ano = Number(anoParam) || new Date().getFullYear();
  const sel = h('select', { style: { width: 'auto', minWidth: '280px' } }, h('option', { value: '' }, 'Escolha a unidade…'), unidades.map((u) => h('option', { value: u.codigo, selected: u.codigo === codigo }, `${u.sigla || u.nome} — ${u.oss_sigla || ''}`)));
  const selAno = h('select', { style: { width: 'auto' } }, [ano + 1, ano, ano - 1, ano - 2].map((a) => h('option', { value: a, selected: a === ano }, a)));
  const go = () => sel.value && ir(`/unidade/${sel.value}/${selAno.value}`);
  sel.onchange = go; selAno.onchange = go;
  el.append(h('div', { class: 'cabecalho-tela' }, h('div', {}, h('h1', {}, 'Ficha da unidade'), h('p', { class: 'sub' }, 'Resultados do ano, mês a mês')), h('div', { class: 'acoes' }, sel, selAno)));
  const u = unidades.find((x) => x.codigo === codigo);
  if (!u) { el.append(h('div', { class: 'cartao vazio' }, 'Escolha uma unidade monitorada.')); return; }

  const rs = await api.resultadosUnidade(codigo, ano);
  const hist = await api.historico(codigo, `${ano + 1}-01-01`, 24);
  const doAno = hist.filter((x) => x.competencia.startsWith(String(ano)));

  el.append(h('div', { class: 'cartao' },
    h('dl', { class: 'lista-def' },
      h('dt', {}, 'Unidade'), h('dd', {}, `${u.nome}${u.sigla ? ` (${u.sigla})` : ''}`),
      h('dt', {}, 'OSS'), h('dd', {}, u.oss_nome || u.oss_sigla || '—'),
      h('dt', {}, 'Contrato de gestão'), h('dd', {}, `${u.contrato_numero || '—'}${u.contrato_modalidade ? ` · ${u.contrato_modalidade}` : ''}`),
      h('dt', {}, 'Tipo e porte'), h('dd', {}, [u.tipo, u.porte].filter(Boolean).join(' · ') || '—'))));

  if (!rs.length) { el.append(h('div', { class: 'cartao vazio' }, `Nenhuma PCF registrada para ${ano}.`)); return; }

  const soma = (k) => rs.reduce((s, x) => s + Number(x[k] || 0), 0);
  el.append(h('div', { class: 'grade c4', style: { marginBottom: '14px' } },
    kp('Receita acumulada', dinheiro(soma('receita'))), kp('Despesa após provisões acumulada', dinheiro(soma('despesa_apos'))),
    kp('Resultado após provisões acumulado', dinheiro(soma('resultado_apos'))), kp('Resultado apurado acumulado', dinheiro(soma('resultado_apurado')))));

  el.append(h('div', { class: 'cartao' }, h('h2', {}, 'Resultado mês a mês'), grafico(rs),
    h('div', { style: { overflowX: 'auto' } }, h('table', { class: 'tabela' },
      h('thead', {}, h('tr', {}, ['Competência', 'Situação', 'Receita', 'Despesa após provisões', 'Resultado antes', 'Resultado após (oficial)', 'Ajustes', 'Resultado apurado', 'Execução', 'Saldo de provisões'].map((t, i) => h('th', { class: i > 1 ? 'num' : '' }, t)))),
      h('tbody', {}, rs.map((x) => h('tr', { class: 'clicavel', onclick: () => ir(`/pcf/${x.pcf_id}`) },
        h('td', {}, competenciaTexto(x.competencia)), h('td', {}, ROTULO_STATUS[x.status]),
        h('td', { class: 'num' }, dinheiro(num(x.receita))), h('td', { class: 'num' }, dinheiro(num(x.despesa_apos))),
        h('td', { class: 'num' }, dinheiro(num(x.resultado_antes))), h('td', { class: 'num' }, dinheiro(num(x.resultado_apos))),
        h('td', { class: 'num' }, x.despesas_nao_acatadas ? dinheiro(num(x.despesas_nao_acatadas), false) : '—'),
        h('td', { class: 'num' }, dinheiro(num(x.resultado_apurado))), h('td', { class: 'num' }, pct(x.execucao_financeira)), h('td', { class: 'num' }, dinheiro(num(x.provisoes_fim))))))))));

  // Maiores despesas e variações do último mês do ano em relação ao anterior.
  if (doAno.length) {
    const ult = doAno[doAno.length - 1];
    const ant = hist[hist.indexOf(ult) - 1];
    const folhas = ITENS.filter((i) => i.codigo && !ITENS.some((j) => j.pai === i.chave));
    const maiores = folhas.map((i) => ({ i, v: ult.valores[i.chave] || 0 })).sort((a, b) => b.v - a.v).slice(0, 8);
    const variacoes = ant ? folhas.map((i) => ({ i, a: ant.valores[i.chave] || 0, v: ult.valores[i.chave] || 0 })).map((x) => ({ ...x, d: x.v - x.a })).filter((x) => Math.abs(x.d) > 0.005).sort((a, b) => Math.abs(b.d) - Math.abs(a.d)).slice(0, 8) : [];
    el.append(h('div', { class: 'grade c2' },
      h('div', { class: 'cartao' }, h('h3', {}, `Maiores despesas — ${competenciaTexto(ult.competencia)}`), h('table', { class: 'tabela' }, h('tbody', {}, maiores.map((x) => h('tr', {}, h('td', {}, x.i.rotulo.trim()), h('td', { class: 'num' }, brl(x.v))))))),
      h('div', { class: 'cartao' }, h('h3', {}, ant ? `Maiores variações — ${competenciaTexto(ant.competencia)} → ${competenciaTexto(ult.competencia)}` : 'Maiores variações'),
        variacoes.length ? h('table', { class: 'tabela' }, h('tbody', {}, variacoes.map((x) => h('tr', {}, h('td', {}, x.i.rotulo.trim()), h('td', { class: 'num' }, brl(x.a)), h('td', { class: 'num' }, brl(x.v)), h('td', { class: 'num' }, dinheiro(x.d))))))
          : h('p', { class: 'mini' }, 'É preciso ter o mês anterior registrado para comparar.'))));
  }
}

const num = (v) => (v === null || v === undefined ? null : Number(v));
function kp(rot, v) { return h('div', { class: 'kpi' }, h('div', { class: 'rot' }, rot), h('div', { class: 'val' }, v)); }

/** Gráfico de barras simples (SVG) do resultado após as provisões e do apurado, por mês. */
function grafico(rs) {
  const W = 900, H = 220, m = { l: 70, r: 16, t: 16, b: 34 };
  const vals = rs.flatMap((x) => [num(x.resultado_apos) || 0, num(x.resultado_apurado) || 0]);
  const max = Math.max(1, ...vals.map(Math.abs));
  const y = (v) => m.t + (H - m.t - m.b) / 2 - (v / max) * ((H - m.t - m.b) / 2);
  const bw = (W - m.l - m.r) / 12;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', 'Resultado após as provisões e resultado apurado por mês');
  svg.style.width = '100%'; svg.style.maxHeight = '240px';
  const add = (tag, at, txt) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); Object.entries(at).forEach(([k, v]) => e.setAttribute(k, v)); if (txt) e.textContent = txt; svg.append(e); return e; };
  add('line', { x1: m.l, x2: W - m.r, y1: y(0), y2: y(0), stroke: '#9aa3b5' });
  [max, max / 2, -max / 2, -max].forEach((v) => { add('line', { x1: m.l, x2: W - m.r, y1: y(v), y2: y(v), stroke: '#eef1f6' }); add('text', { x: m.l - 6, y: y(v) + 4, 'text-anchor': 'end', 'font-size': 10.5, fill: '#7a8396' }, `${(v / 1e6).toFixed(1).replace('.', ',')} mi`); });
  add('text', { x: m.l - 6, y: y(0) + 4, 'text-anchor': 'end', 'font-size': 10.5, fill: '#7a8396' }, '0');
  const meses = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  rs.forEach((x) => {
    const i = Number(String(x.competencia).slice(5, 7)) - 1;
    const cx = m.l + i * bw;
    [[num(x.resultado_apos) || 0, '#3155A4', 0.18], [num(x.resultado_apurado) || 0, '#00AD4A', 0.52]].forEach(([v, cor, off]) => {
      const r = add('rect', { x: cx + bw * off, y: Math.min(y(v), y(0)), width: bw * 0.3, height: Math.max(1, Math.abs(y(v) - y(0))), fill: v < 0 ? (cor === '#3155A4' ? '#C34342' : '#e58e8d') : cor, rx: 2 });
      r.append(Object.assign(document.createElementNS('http://www.w3.org/2000/svg', 'title'), { textContent: `${meses[i]}: ${brl(v)}` }));
    });
  });
  meses.forEach((t, i) => add('text', { x: m.l + i * bw + bw / 2, y: H - 12, 'text-anchor': 'middle', 'font-size': 11, fill: '#4b5468' }, t));
  return h('div', {}, svg, h('div', { class: 'legenda' }, h('span', {}, h('i', { style: { background: '#3155A4' } }), 'Resultado após as provisões (declarado)'), h('span', {}, h('i', { style: { background: '#00AD4A' } }), 'Resultado apurado pela SES'), h('span', {}, h('i', { style: { background: '#C34342' } }), 'Déficit')));
}
