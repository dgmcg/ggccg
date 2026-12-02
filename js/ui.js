// Pequenos utilitários de interface (sem framework).
import { brl, mesExtenso } from './nucleo/util.js';

/** Cria um elemento: h('div', {class: 'x', onclick: fn}, 'texto', outroElemento). */
export function h(tag, attrs = {}, ...filhos) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, v);
  }
  for (const f of filhos.flat(Infinity)) {
    if (f === null || f === undefined || f === false) continue;
    el.append(f instanceof Node ? f : document.createTextNode(String(f)));
  }
  return el;
}

export function limpar(el) { while (el.firstChild) el.removeChild(el.firstChild); return el; }

let toastTimer;
export function aviso(msg, tipo = '') {
  document.querySelectorAll('.toast').forEach((t) => t.remove());
  const t = h('div', { class: `toast ${tipo}`, role: 'status' }, msg);
  document.body.append(t);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.remove(), tipo === 'erro' ? 7000 : 3500);
}

/** Janela modal simples. Devolve uma promessa resolvida com o valor do botão clicado. */
export function modal({ titulo, corpo, botoes = [{ texto: 'Fechar', valor: null }] }) {
  return new Promise((resolve) => {
    const fundo = h('div', { class: 'modal-fundo' });
    const fechar = (v) => { fundo.remove(); resolve(v); };
    const caixa = h('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true' },
      h('h2', {}, titulo), corpo,
      h('div', { class: 'rodape' }, botoes.map((b) => h('button', { class: b.classe || '', onclick: () => fechar(typeof b.valor === 'function' ? b.valor() : b.valor) }, b.texto))));
    fundo.append(caixa);
    fundo.addEventListener('click', (e) => { if (e.target === fundo) fechar(null); });
    document.body.append(fundo);
    caixa.querySelector('input, textarea, select')?.focus();
  });
}

export const ROTULO_STATUS = {
  em_analise: 'Em análise', pendencia_oss: 'Pendência com a OSS', parecer: 'Em parecer', publicada: 'Publicada', substituida: 'Substituída', excluida: 'Excluída',
};
export const ROTULO_EXCLUSAO = {
  arquivo_outra_unidade: 'Arquivo de outra unidade', competencia_errada: 'Competência errada',
  duplicidade: 'Registro em duplicidade', arquivo_errado: 'Arquivo errado, incompleto ou corrompido', outro: 'Outro motivo',
};
export const ROTULO_GRAVIDADE = { bloqueante: 'Bloqueante', atencao: 'Atenção', informativo: 'Informativo', ok: 'Sem pendências' };
export const ROTULO_AJUSTE = {
  juros_multa: 'Juros / multa', processos_judiciais: 'Processos judiciais', glosa_folha: 'Glosa de folha de pagamento',
  glosa_simulacao_rescisao: 'Glosa de simulação de rescisão', glosa_estoque: 'Glosa de estoque', glosa_prestacao_servico: 'Glosa de prestação de serviço',
  glosa_provisoes: 'Despesas com provisões não acatadas', ajuste_turnover: 'Ajuste de turnover', investimento: 'Investimento',
  ajuste_receita: 'Ajuste de receita (diferença PCF × contrato)', outro: 'Outro ajuste',
};

export const etiquetaStatus = (s) => h('span', { class: `etiqueta st-${s}` }, ROTULO_STATUS[s] || s);
export const etiquetaGravidade = (g) => h('span', { class: `etiqueta ${g}` }, ROTULO_GRAVIDADE[g] || g);
export const dinheiro = (v, classe = true) => h('span', { class: classe && v < 0 ? 'neg' : '' }, brl(v));
export const competenciaTexto = (c) => mesExtenso(String(c).slice(0, 7));
export const dataBr = (d) => (d ? new Date(String(d).length === 10 ? `${d}T12:00:00` : d).toLocaleDateString('pt-BR') : '—');
export const dataHoraBr = (d) => (d ? new Date(d).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—');
export const pct = (v, casas = 1) => (v === null || v === undefined || Number.isNaN(Number(v)) ? '—' : `${(Number(v) * 100).toFixed(casas).replace('.', ',')}%`);

/** Lê um arquivo do disco como ArrayBuffer. */
export function lerArquivo(f) {
  return new Promise((ok, erro) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => erro(r.error); r.readAsArrayBuffer(f); });
}
