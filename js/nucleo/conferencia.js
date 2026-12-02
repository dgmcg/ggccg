// Conferência Excel × PDF.
// Recebe as linhas lidas do PDF (por texto ou por OCR) e as linhas do Excel, alinha as duas
// sequências pelo rótulo e pelo valor, e diz, item a item, se o valor do PDF bate com o do Excel.
import { ITENS } from './plano-contas.js';
import { lerValorBR, semCodigo, similaridade, centavos } from './util.js';

const ORDEM = new Map(ITENS.map((i, n) => [i.chave, n]));
const POR_CHAVE = new Map(ITENS.map((i) => [i.chave, i]));
// Percentuais: o PDF imprime 72,17% (RH) ou 2,6295133 (turnover); o Excel guarda 0,7217 e 2,6295.
const PERCENTUAIS = { 'rh.perc': 100, 'res.turnover': 1, 'rh.limite': 100 };
function lerPercentual(texto) {
  const m = String(texto || '').match(/(-?\d+(?:[.,]\d+)?)\s*%?\s*\|?\s*$/);
  return m ? Number(m[1].replace(',', '.')) : null;
}

/** Separa uma linha lida do PDF em rótulo e valor. */
export function separarLinha(texto) {
  let t = String(texto || '').replace(/[|¦]/g, ' ').replace(/\s+/g, ' ').trim();
  // Marcador de moeda (o OCR lê "R$" como "RS", "R5" ou "R §").
  const re = /(-\s*)?R\s?[$S5§]\s*/gi;
  let ultimo = null; let m;
  while ((m = re.exec(t))) ultimo = m;
  if (ultimo) {
    const rotulo = t.slice(0, ultimo.index).trim();
    let resto = t.slice(ultimo.index + ultimo[0].length).trim();
    const negativo = Boolean(ultimo[1]) || /^\(/.test(resto);
    resto = corrigirNumeroOcr(resto).replace(/[^\d.,\-()º°o ]/gi, ' ').trim();
    let valor = lerValorBR(resto || '-');
    if (valor === null && /^[-–—oº°.\s]*$/i.test(resto)) valor = 0; // "R$ -" (zero) lido como "R$ o", "R$ º"
    if (valor !== null && negativo) valor = -Math.abs(valor);
    return { rotulo, valor, temMoeda: true, bruto: texto };
  }
  // Sem marcador: tenta um número no fim (ex.: percentuais, ou "R$" perdido pelo OCR).
  const num = t.match(/(-?\(?\d{1,3}(?:\.\d{3})*,\d{2}\)?)\s*$/);
  if (num) return { rotulo: t.slice(0, num.index).trim(), valor: lerValorBR(num[1]), temMoeda: false, bruto: texto };
  return { rotulo: t, valor: null, temMoeda: false, bruto: texto };
}

/** Corrige trocas típicas do OCR dentro de um número: "18./04,63" -> "18.704,63", "1O.2OO,00" -> "10.200,00". */
export function corrigirNumeroOcr(t) {
  let s = String(t || '');
  for (let k = 0; k < 3; k++) {
    s = s.replace(/(\d[.,]?)\/(?=\d)/g, '$17')
      .replace(/(\d[.,]?)[Oo](?=[\d.,\sOo]|$)/g, '$10').replace(/(^|[^\w])[Oo](?=\d)/g, '$10')
      .replace(/(\d[.,]?)[lI|](?=[\d.,\s]|$)/g, '$11')
      .replace(/(\d[.,]?)S(?=[\d.,])/g, '$15').replace(/(\d[.,]?)B(?=[\d.,])/g, '$18')
      .replace(/(\d)\s+(?=[.,]\d)/g, '$1').replace(/([.,])\s+(?=\d)/g, '$1').replace(/\.{2,}/g, '.');
  }
  return s;
}

function iguais(a, b) {
  if (a === null || a === undefined) a = 0;
  if (b === null || b === undefined) b = 0;
  return Math.abs(centavos(a) - centavos(b)) < 0.005;
}

/** Diferença só de dígitos que o OCR costuma confundir (mesma quantidade de dígitos, até 2 trocados). */
function pareceErroDeLeitura(a, b) {
  const s1 = Math.abs(a).toFixed(2), s2 = Math.abs(b).toFixed(2);
  if (s1.length !== s2.length) return false;
  let dif = 0;
  for (let i = 0; i < s1.length; i++) if (s1[i] !== s2[i]) dif++;
  return dif > 0 && dif <= 2;
}

/**
 * Alinha as linhas do PDF às linhas do Excel (alinhamento global, como um "diff").
 * @param {Array<{chave, rotulo, valor, pagina}>} excelLinhas  saída do leitor do Excel
 * @param {Array<{texto, pagina, bbox?}>} pdfLinhas  linhas do PDF, na ordem de leitura
 * @param {{modo: 'texto'|'ocr'}} opcoes
 */
export function conferirExcelPdf(excelLinhas, pdfLinhas, { modo = 'ocr' } = {}) {
  const esperados = excelLinhas
    .filter((l) => POR_CHAVE.has(l.chave))
    .sort((a, b) => ORDEM.get(a.chave) - ORDEM.get(b.chave))
    .map((l) => ({ ...l, alvo: semCodigo(POR_CHAVE.get(l.chave).rotulo) }));
  const lidas = pdfLinhas
    .map((l, idx) => ({ ...l, idx, ...separarLinha(l.texto) }))
    .filter((l) => l.rotulo.replace(/[^a-z]/gi, '').length >= 2 || l.valor !== null);

  const n = esperados.length, m = lidas.length;
  // Pontuação de casamento entre item esperado i e linha lida j.
  const sim = (i, j) => {
    const e = esperados[i], l = lidas[j];
    let s = similaridade(semCodigo(l.rotulo), e.alvo);
    if (l.valor !== null && e.valor !== null && e.valor !== 0 && iguais(l.valor, e.valor)) s += 0.6;
    return s;
  };
  const GAP = -0.15;
  const LIMIAR = 0.42;
  // Programação dinâmica (Needleman–Wunsch).
  const D = Array.from({ length: n + 1 }, () => new Float64Array(m + 1));
  const P = Array.from({ length: n + 1 }, () => new Uint8Array(m + 1)); // 1=diag 2=cima 3=esq
  for (let i = 1; i <= n; i++) { D[i][0] = i * GAP; P[i][0] = 2; }
  for (let j = 1; j <= m; j++) { D[0][j] = j * GAP; P[0][j] = 3; }
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const s = sim(i - 1, j - 1);
      const diag = D[i - 1][j - 1] + (s >= LIMIAR ? s : -1);
      const cima = D[i - 1][j] + GAP;
      const esq = D[i][j - 1] + GAP;
      if (diag >= cima && diag >= esq) { D[i][j] = diag; P[i][j] = 1; }
      else if (cima >= esq) { D[i][j] = cima; P[i][j] = 2; }
      else { D[i][j] = esq; P[i][j] = 3; }
    }
  }
  const par = new Array(n).fill(null);
  for (let i = n, j = m; i > 0 || j > 0;) {
    const p = P[i][j];
    if (p === 1) { if (sim(i - 1, j - 1) >= LIMIAR) par[i - 1] = j - 1; i--; j--; }
    else if (p === 2) i--; else j--;
  }

  const itens = esperados.map((e, i) => {
    const l = par[i] === null ? null : lidas[par[i]];
    let situacao;
    if (l && PERCENTUAIS[e.chave] !== undefined) {
      const p = lerPercentual(l.bruto);
      const esperado = e.valor === null ? null : e.valor * PERCENTUAIS[e.chave];
      l.valor = p;
      situacao = p === null ? (esperado === null ? 'ok' : 'nao_lido') : (esperado !== null && Math.abs(p - esperado) < 0.01 ? 'ok' : 'divergente');
      return { chave: e.chave, rotulo: e.rotulo, pagina_excel: e.pagina, valor_excel: esperado, valor_pdf: p, texto_pdf: l.bruto, pagina_pdf: l.pagina, bbox: l.bbox || null, situacao, provavel_erro_de_leitura: false, percentual: true };
    }
    if (!l) situacao = 'nao_localizado';
    else if (l.valor === null) situacao = (e.valor === null || e.valor === 0) ? 'ok' : 'nao_lido';
    else if (iguais(l.valor, e.valor)) situacao = 'ok';
    else situacao = 'divergente';
    const provavelLeitura = situacao === 'divergente' && modo === 'ocr' && pareceErroDeLeitura(l.valor, e.valor ?? 0);
    return {
      chave: e.chave, rotulo: e.rotulo, pagina_excel: e.pagina, valor_excel: e.valor,
      valor_pdf: l ? l.valor : null, texto_pdf: l ? l.bruto : null, pagina_pdf: l ? l.pagina : null, bbox: l ? l.bbox || null : null,
      situacao, provavel_erro_de_leitura: provavelLeitura,
    };
  });
  const cont = itens.reduce((c, it) => { c[it.situacao] = (c[it.situacao] || 0) + 1; return c; }, {});
  return { modo, total: itens.length, contagem: cont, itens };
}
