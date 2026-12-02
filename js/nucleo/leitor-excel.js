// Leitor da PCF em Excel (aba "CONTÁBIL-FINANCEIRA").
// Lê cada valor pelo RÓTULO e pelo CÓDIGO do item, nunca pela posição da célula,
// para continuar funcionando se o modelo ganhar ou perder linhas.
import { ITENS, CABECALHOS, MODELO_PCF } from './plano-contas.js';
import { normalizar, centavos, competenciaDe, semCodigo } from './util.js';

const COL_ROTULO = 2; // coluna C
const COL_VALOR = 5;  // coluna F

const ITENS_POR_SECAO = ITENS.reduce((m, i) => { (m[i.secao] ||= []).push(i); return m; }, {});
const CAB = CABECALHOS.map((c) => ({ ...c, n: normalizar(c.rotulo) }));
const PERCENTUAIS = new Set(['rh.perc', 'res.turnover', 'rh.limite']);
const DESPESA_POR_CODIGO = new Map(ITENS.filter((i) => i.codigo).map((i) => [i.codigo, i]));

function celula(ws, XLSX, r, c) {
  const cell = ws[XLSX.utils.encode_cell({ r, c })];
  return cell ? cell : null;
}
function valorCelula(cell) {
  if (!cell) return null;
  if (cell.t === 'n') return cell.v;
  if (cell.t === 'd') return cell.v;
  if (cell.t === 'b') return cell.v;
  if (cell.t === 's') return cell.v;
  if (cell.t === 'e') return { erro: cell.w || '#ERRO' };
  return cell.v ?? null;
}
function numero(v) {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v === 'number') return centavos(v);
  if (typeof v === 'string') {
    const s = v.trim();
    if (s === '-' || s === '') return 0;
    const n = Number(s.replace(/\./g, '').replace(',', '.'));
    return Number.isNaN(n) ? null : centavos(n);
  }
  return null;
}

/** Acha a aba do demonstrativo, tolerando espaços e acentos no nome. */
export function acharAbaDemonstrativo(nomes) {
  return nomes.find((n) => { const k = normalizar(n); return k.includes('contabil') && k.includes('financeira'); }) || null;
}

/** Procura, nas primeiras linhas, o valor ao lado ou abaixo de um rótulo. */
function metaPorRotulo(ws, XLSX, rotulo, { abaixo = false, maxLinha = 14 } = {}) {
  const alvo = normalizar(rotulo);
  for (let r = 0; r < maxLinha; r++) {
    for (let c = 0; c < 10; c++) {
      const v = valorCelula(celula(ws, XLSX, r, c));
      if (typeof v === 'string' && normalizar(v).startsWith(alvo)) {
        return abaixo ? valorCelula(celula(ws, XLSX, r + 2, c)) ?? valorCelula(celula(ws, XLSX, r + 1, c))
          : valorCelula(celula(ws, XLSX, r, c + 1));
      }
    }
  }
  return null;
}

function casarRotulo(rotulo, candidatos) {
  const n = normalizar(rotulo);
  let achado = candidatos.find((i) => normalizar(i.rotulo) === n);
  if (achado) return achado;
  // Rótulos longos podem ter pequenas variações no fim; aceita prefixo de pelo menos 14 caracteres.
  achado = candidatos.find((i) => { const k = normalizar(i.rotulo); return n.length >= 14 && (k.startsWith(n) || n.startsWith(k)); });
  return achado || null;
}

/**
 * Lê a PCF em Excel.
 * @param {ArrayBuffer|Uint8Array} buf conteúdo do arquivo
 * @param {object} XLSX biblioteca SheetJS
 * @returns {{meta, valores, linhas, naoMapeados, conferencias, avisos}}
 */
export function lerPcfExcel(buf, XLSX) {
  const wb = XLSX.read(buf, { type: 'array', cellDates: true, cellFormula: false, cellStyles: false });
  const avisos = [];
  const nomeAba = acharAbaDemonstrativo(wb.SheetNames);
  if (!nomeAba) throw new Error('A planilha não tem a aba "CONTÁBIL-FINANCEIRA". Confira se é o arquivo da PCF.');
  const ws = wb.Sheets[nomeAba];
  const ref = XLSX.utils.decode_range(ws['!ref']);

  // ---- Cabeçalho ----
  const textoVersao = (() => {
    for (let r = 0; r < 3; r++) for (let c = 0; c < 10; c++) {
      const v = valorCelula(celula(ws, XLSX, r, c));
      if (typeof v === 'string' && /^pcf\s*-/i.test(v.trim())) return v.trim();
    }
    return null;
  })();
  const rotuloUnidade = (() => { // linha logo abaixo de "Prestação_de_Contas_..."
    for (let r = 0; r < 14; r++) {
      const v = valorCelula(celula(ws, XLSX, r, COL_ROTULO));
      if (typeof v === 'string' && /presta..o_de_contas_/i.test(v)) {
        return { tipo: v.trim(), unidade: valorCelula(celula(ws, XLSX, r + 1, COL_ROTULO)), oss: valorCelula(celula(ws, XLSX, r + 2, COL_ROTULO)) };
      }
    }
    return {};
  })();
  const competenciaBruta = metaPorRotulo(ws, XLSX, 'MÊS/ANO COMPETÊNCIA', { abaixo: true });
  const meta = {
    aba: nomeAba,
    modelo_texto: textoVersao,
    modelo: /revis.o\s*10\s*-\s*v5/i.test(normalizar(textoVersao || '')) ? MODELO_PCF : null,
    competencia: competenciaDe(competenciaBruta),
    ano_contrato: metaPorRotulo(ws, XLSX, 'ANO CONTRATO', { abaixo: true }),
    tipo_prestacao: rotuloUnidade.tipo || null,
    unidade_texto: rotuloUnidade.unidade ? String(rotuloUnidade.unidade).trim() : null,
    oss_texto: rotuloUnidade.oss ? String(rotuloUnidade.oss).trim() : null,
    responsavel: metaPorRotulo(ws, XLSX, 'RESPONSÁVEL PELA UNIDADE', { abaixo: false }) ?? null,
    isento_pis: (() => { const v = metaPorRotulo(ws, XLSX, 'ISENTO PIS'); return v == null ? null : normalizar(v) === 'sim'; })(),
    cnpj: (() => { const v = metaPorRotulo(ws, XLSX, 'CNPJ'); return v == null ? null : String(v).replace(/\D/g, '').padStart(14, '0'); })(),
    inicio_cg: (() => { const v = metaPorRotulo(ws, XLSX, 'Data Início CG'); return v instanceof Date ? v.toISOString().slice(0, 10) : null; })(),
    numero_cg: (() => { const v = metaPorRotulo(ws, XLSX, 'Nº do CG'); return v == null ? null : String(v).trim(); })(),
  };
  // O responsável fica na linha de baixo do rótulo (coluna E).
  if (meta.responsavel === null || /cnpj|isento/i.test(String(meta.responsavel))) {
    for (let r = 0; r < 14; r++) {
      for (let c = 0; c < 10; c++) {
        const v = valorCelula(celula(ws, XLSX, r, c));
        if (typeof v === 'string' && normalizar(v) === 'responsavel pela unidade') {
          const abaixo = valorCelula(celula(ws, XLSX, r + 1, c));
          meta.responsavel = abaixo ? String(abaixo).trim() : null;
        }
      }
    }
  }
  if (!meta.competencia) avisos.push('Não foi possível ler a competência no cabeçalho da PCF.');
  if (!meta.modelo) avisos.push(`Versão do modelo da PCF diferente da esperada: "${textoVersao || 'não informada'}".`);

  // ---- Corpo: valores por chave ----
  const valores = {};
  const linhas = [];
  const naoMapeados = [];
  let secao = null;
  for (let r = ref.s.r; r <= ref.e.r; r++) {
    const rot = valorCelula(celula(ws, XLSX, r, COL_ROTULO));
    if (typeof rot !== 'string' || !rot.trim()) continue;
    const n = normalizar(rot);
    const cab = CAB.find((c) => c.n === n);
    if (cab) { secao = cab.secao; continue; }
    const bruto = valorCelula(celula(ws, XLSX, r, COL_VALOR));
    let item = null;
    if (secao === 'despesa') {
      const m = rot.trim().match(/^(\d+(?:\.\d+)*)\.?\s+/);
      if (m) item = DESPESA_POR_CODIGO.get(m[1]) || null;
    }
    if (!item && secao && ITENS_POR_SECAO[secao]) item = casarRotulo(rot, ITENS_POR_SECAO[secao]);
    if (!item) item = casarRotulo(rot, ITENS_POR_SECAO.resultado);
    if (!item) {
      if (typeof bruto === 'number') naoMapeados.push({ linha: r + 1, rotulo: rot.trim(), valor: centavos(bruto) });
      continue;
    }
    if (valores[item.chave] !== undefined) continue; // primeira ocorrência vale
    const erro = bruto && typeof bruto === 'object' && bruto.erro ? bruto.erro : null;
    let v = erro ? null : numero(bruto instanceof Date ? null : bruto);
    if (PERCENTUAIS.has(item.chave) && typeof bruto === 'number') v = Math.round(bruto * 1e6) / 1e6;
    valores[item.chave] = v;
    linhas.push({ chave: item.chave, linha: r + 1, rotulo: rot.trim(), valor: v, pagina: item.pagina, erro_celula: erro, texto: typeof bruto === 'string' ? bruto : null });
  }
  const faltando = ITENS.filter((i) => valores[i.chave] === undefined).map((i) => i.chave);

  // ---- Conferências internas da própria planilha ----
  const conferencias = { check_ses_tce: null, celulas_erro: [] };
  const abaConf = wb.SheetNames.find((n) => normalizar(n).startsWith('conferencia ses'));
  if (abaConf) {
    const w = wb.Sheets[abaConf]; const rr = XLSX.utils.decode_range(w['!ref']);
    for (let r = rr.s.r; r <= Math.min(rr.e.r, 80); r++) {
      for (let c = 0; c <= 6; c++) {
        const v = valorCelula(celula(w, XLSX, r, c));
        if (typeof v === 'string' && normalizar(v) === 'check') {
          const x = valorCelula(celula(w, XLSX, r, c + 1));
          if (typeof x === 'number') conferencias.check_ses_tce = centavos(x);
        }
      }
    }
  }
  const visiveis = (wb.Workbook?.Sheets || []).reduce((m, s) => { m[s.name] = !s.Hidden; return m; }, {});
  for (const nome of wb.SheetNames) {
    if (visiveis[nome] === false) continue;
    const w = wb.Sheets[nome];
    for (const end of Object.keys(w)) {
      if (end[0] === '!') continue;
      const c = w[end];
      if (c.t === 's' && /^\s*erro\b/i.test(c.v)) conferencias.celulas_erro.push({ aba: nome, celula: end, texto: String(c.v).trim().slice(0, 160) });
    }
  }

  return { meta, valores, linhas, naoMapeados, faltando, conferencias, avisos, rotulo_unidade_sem_codigo: semCodigo(meta.unidade_texto || '') };
}
