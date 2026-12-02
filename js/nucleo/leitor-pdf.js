// Leitor da PCF em PDF (roda no navegador).
// Identifica sozinho se o PDF tem texto (gerado por "Salvar como PDF") ou se é imagem
// (gerado por "Imprimir em PDF"); no segundo caso, faz OCR com o Tesseract.
// Devolve as linhas do demonstrativo na ordem de leitura, a competência do cabeçalho
// e o certificado de assinatura.
import { pareceCertificado, lerCertificado } from './assinatura.js';
import { normalizar } from './util.js';

const BASE = new URL('../../vendor/', import.meta.url).href;
let workerPromessa = null;

/** Cria (uma única vez) o trabalhador de OCR com os arquivos locais do site. */
function obterWorker(Tesseract, aviso) {
  if (!workerPromessa) {
    workerPromessa = Tesseract.createWorker('por', 1, {
      workerPath: `${BASE}tesseract/worker.min.js`,
      corePath: `${BASE}tesseract/core`,
      langPath: `${BASE}tesseract/lang`,
      gzip: true,
      logger: (m) => { if (m.status === 'recognizing text' && aviso) aviso({ fase: 'ocr', progresso: m.progress }); },
    }).then(async (w) => {
      await w.setParameters({ tessedit_pageseg_mode: '6', preserve_interword_spaces: '1' });
      return w;
    });
  }
  return workerPromessa;
}

/** Encerra o trabalhador de OCR (libera memória). */
export async function encerrarOcr() {
  if (workerPromessa) { const w = await workerPromessa; await w.terminate(); workerPromessa = null; }
}

/** Escurece o texto, apaga o fundo cinza e as linhas da grade: o OCR erra muito menos. */
function limparImagem(ctx, w, h) {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const escuro = new Uint8Array(w * h);
  for (let i = 0, p = 0; i < d.length; i += 4, p++) {
    const g = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    escuro[p] = g < 150 ? 1 : 0;
  }
  const somaLinha = new Uint32Array(h), somaCol = new Uint32Array(w);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (escuro[y * w + x]) { somaLinha[y]++; somaCol[x]++; }
  for (let y = 0; y < h; y++) if (somaLinha[y] > w * 0.35) for (let x = 0; x < w; x++) escuro[y * w + x] = 0;
  for (let x = 0; x < w; x++) if (somaCol[x] > h * 0.35) for (let y = 0; y < h; y++) escuro[y * w + x] = 0;
  for (let i = 0, p = 0; i < d.length; i += 4, p++) { const v = escuro[p] ? 0 : 255; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; }
  ctx.putImageData(img, 0, 0);
}

async function renderizar(page, larguraAlvo) {
  const v1 = page.getViewport({ scale: 1 });
  const escala = larguraAlvo / v1.width;
  const vp = page.getViewport({ scale: escala });
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(vp.width); canvas.height = Math.round(vp.height);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: ctx, viewport: vp }).promise;
  return { canvas, ctx, escala };
}

/** Linhas a partir do texto embutido no PDF (agrupa os pedaços pela altura). */
function linhasDoTexto(conteudo, alturaPagina) {
  const itens = conteudo.items.filter((i) => i.str && i.str.trim());
  itens.sort((a, b) => (b.transform[5] - a.transform[5]) || (a.transform[4] - b.transform[4]));
  const linhas = [];
  for (const it of itens) {
    const y = it.transform[5];
    const alvo = linhas.find((l) => Math.abs(l.y - y) < 3);
    if (alvo) alvo.partes.push(it); else linhas.push({ y, partes: [it] });
  }
  return linhas.sort((a, b) => b.y - a.y).map((l) => {
    l.partes.sort((a, b) => a.transform[4] - b.transform[4]);
    const x0 = l.partes[0].transform[4];
    const ult = l.partes[l.partes.length - 1];
    return {
      texto: l.partes.map((p) => p.str).join(' ').replace(/\s+/g, ' ').trim(),
      bbox: { x0, y0: alturaPagina - l.y - 10, x1: ult.transform[4] + (ult.width || 0), y1: alturaPagina - l.y + 3, unidade: 'pt' },
    };
  });
}

function classificar(texto) {
  const n = normalizar(texto);
  if (pareceCertificado(texto)) return 'certificado';
  if (/demonstrativo de (resultado|informacoes)|receitas operacionais|despesas operacionais|disponibilidade de recursos|pcf - fev|diretoria geral de financas/.test(n)) return 'demonstrativo';
  // Página de valores mesmo com o cabeçalho mal lido: muitas ocorrências de "R$".
  if ((String(texto).match(/R\s?[$S5§]\s?[\d-]/g) || []).length >= 8) return 'demonstrativo';
  return 'outra';
}

/**
 * Lê o PDF da PCF.
 * @param {ArrayBuffer} buf
 * @param {{pdfjsLib, Tesseract, aviso?: (p)=>void, larguraOcr?: number}} libs
 */
export async function lerPcfPdf(buf, { pdfjsLib, Tesseract, aviso = () => {}, larguraOcr = 4000 }) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = `${BASE}pdfjs/pdf.worker.min.mjs`;
  const t0 = performance.now();
  const doc = await pdfjsLib.getDocument({ data: new Uint8Array(buf.slice(0)), isEvalSupported: false }).promise;
  const paginas = [];
  let comTexto = 0;
  for (let n = 1; n <= doc.numPages; n++) {
    const page = await doc.getPage(n);
    const conteudo = await page.getTextContent();
    const caracteres = conteudo.items.reduce((s, i) => s + (i.str || '').trim().length, 0);
    paginas.push({ numero: n, page, conteudo, caracteres });
    if (caracteres > 150) comTexto++;
  }
  const tipo = comTexto === 0 ? 'imagem' : (comTexto === doc.numPages ? 'texto' : 'misto');
  aviso({ fase: 'tipo', tipo, paginas: doc.numPages });

  const saida = { tipo, paginas: [], linhas: [], competencia: null, certificado: { envelope: null, signatarios: [] }, recortes: {}, tempo_ms: 0 };
  for (const p of paginas) {
    const vp1 = p.page.getViewport({ scale: 1 });
    let texto = ''; let linhas = []; let previa = null; let fonte;
    if (p.caracteres > 150) {
      fonte = 'texto';
      linhas = linhasDoTexto(p.conteudo, vp1.height).map((l) => ({ ...l, bbox: { x0: l.bbox.x0 / vp1.width, x1: l.bbox.x1 / vp1.width, y0: l.bbox.y0 / vp1.height, y1: l.bbox.y1 / vp1.height } }));
      texto = linhas.map((l) => l.texto).join('\n');
      const r = await renderizar(p.page, 1400); previa = r.canvas;
    } else {
      fonte = 'ocr';
      const worker = await obterWorker(Tesseract, aviso);
      // 1ª passada leve só para saber que página é (capa, demonstrativo ou certificado).
      aviso({ fase: 'classificando', pagina: p.numero, total: paginas.length });
      const leve = await renderizar(p.page, 1700);
      const r1 = await worker.recognize(leve.canvas);
      const classe1 = classificar(r1.data.text);
      previa = leve.canvas;
      if (classe1 === 'demonstrativo') {
        aviso({ fase: 'lendo', pagina: p.numero, total: paginas.length });
        const r = await renderizar(p.page, larguraOcr);
        limparImagem(r.ctx, r.canvas.width, r.canvas.height);
        const res = await worker.recognize(r.canvas, {}, { text: true, blocks: true });
        const W = r.canvas.width, H = r.canvas.height;
        const ls = (res.data.lines || (res.data.blocks || []).flatMap((b) => b.paragraphs.flatMap((pp) => pp.lines)));
        linhas = ls.map((l) => ({ texto: l.text.replace(/\n/g, ' ').trim(), confianca: l.confidence, bbox: { x0: l.bbox.x0 / W, y0: l.bbox.y0 / H, x1: l.bbox.x1 / W, y1: l.bbox.y1 / H } })).filter((l) => l.texto);
        texto = linhas.map((l) => l.texto).join('\n');
      } else if (classe1 === 'certificado') {
        const r = await renderizar(p.page, 3300);
        limparImagem(r.ctx, r.canvas.width, r.canvas.height);
        await worker.setParameters({ tessedit_pageseg_mode: '4' });
        const res = await worker.recognize(r.canvas);
        await worker.setParameters({ tessedit_pageseg_mode: '6' });
        texto = res.data.text;
      } else {
        texto = r1.data.text;
      }
    }
    const classe = classificar(texto);
    saida.paginas.push({ numero: p.numero, classe, fonte, linhas: linhas.length, amostra: texto.slice(0, 300) });
    if (classe === 'demonstrativo') {
      if (!saida.competencia) {
        const m = texto.match(/\b(0[1-9]|1[0-2])\s*\/\s*(20\d{2})\b/);
        if (m) saida.competencia = `${m[2]}-${m[1]}`;
      }
      linhas.forEach((l) => saida.linhas.push({ ...l, pagina: p.numero }));
      saida.recortes[p.numero] = previa;
    }
    if (classe === 'certificado') {
      const c = lerCertificado(texto);
      saida.certificado.envelope ||= c.envelope;
      saida.certificado.signatarios.push(...c.signatarios);
    }
  }
  saida.tempo_ms = Math.round(performance.now() - t0);
  Object.defineProperty(saida, '_doc', { value: doc, enumerable: false });
  Object.defineProperty(saida, '_libs', { value: { Tesseract, aviso }, enumerable: false });
  return saida;
}

/**
 * Recorta a linha do PDF (para o analista conferir a olho) e devolve uma imagem PNG em base64.
 * @param {HTMLCanvasElement} previa  página renderizada
 * @param {{x0,y0,x1,y1}} bbox  em frações da página
 */
export function recortarLinha(previa, bbox, margem = 0.006) {
  if (!previa || !bbox) return null;
  const W = previa.width, H = previa.height;
  const y0 = Math.max(0, Math.floor((bbox.y0 - margem) * H)), y1 = Math.min(H, Math.ceil((bbox.y1 + margem) * H));
  const x0 = Math.max(0, Math.floor(0.04 * W)), x1 = Math.min(W, Math.ceil(0.98 * W));
  const c = document.createElement('canvas');
  c.width = x1 - x0; c.height = Math.max(8, y1 - y0);
  c.getContext('2d').drawImage(previa, x0, y0, c.width, c.height, 0, 0, c.width, c.height);
  return c.toDataURL('image/png');
}

/**
 * Relê, em resolução maior e só com dígitos, as linhas em que o OCR não bateu com o Excel.
 * Se a releitura der o mesmo valor do Excel, o item passa a "ok" (conferido por releitura).
 * @param {object} saidaPdf  retorno de lerPcfPdf (precisa ser do tipo imagem)
 * @param {object} conferencia  retorno de conferirExcelPdf (é alterado no lugar)
 */
export async function relerDivergencias(saidaPdf, conferencia, { lerValor, larguraAlvo = 6000 } = {}) {
  if (!saidaPdf?._doc || saidaPdf.tipo === 'texto') return conferencia;
  const pend = conferencia.itens.filter((i) => (i.situacao === 'divergente' || i.situacao === 'nao_lido') && i.bbox && i.pagina_pdf && !i.percentual);
  if (!pend.length) return conferencia;
  const { Tesseract, aviso } = saidaPdf._libs;
  const worker = await obterWorker(Tesseract, aviso);
  await worker.setParameters({ tessedit_pageseg_mode: '7', tessedit_char_whitelist: '0123456789.,-R$ ' });
  const cache = new Map();
  try {
    for (const it of pend) {
      aviso({ fase: 'relendo', chave: it.chave });
      if (!cache.has(it.pagina_pdf)) {
        const page = await saidaPdf._doc.getPage(it.pagina_pdf);
        const r = await renderizar(page, larguraAlvo);
        limparImagem(r.ctx, r.canvas.width, r.canvas.height);
        cache.set(it.pagina_pdf, r.canvas);
      }
      const pg = cache.get(it.pagina_pdf);
      const W = pg.width, H = pg.height;
      const altura = (it.bbox.y1 - it.bbox.y0) * H;
      const y0 = Math.max(0, Math.floor(it.bbox.y0 * H - altura * 0.35)), y1 = Math.min(H, Math.ceil(it.bbox.y1 * H + altura * 0.35));
      // Só a parte da direita da linha, onde fica o valor.
      const x0 = Math.floor(Math.max(it.bbox.x0, 0.5) * W), x1 = Math.ceil(Math.min(1, it.bbox.x1 + 0.01) * W);
      const c = document.createElement('canvas'); c.width = Math.max(10, x1 - x0); c.height = Math.max(10, y1 - y0);
      c.getContext('2d').drawImage(pg, x0, y0, c.width, c.height, 0, 0, c.width, c.height);
      const res = await worker.recognize(c);
      const txt = res.data.text.trim();
      const v = lerValor(txt.replace(/^.*?R\s?\$\s*/i, '') || '-');
      it.releitura = { texto: txt, valor: v };
      const ok = v !== null && Math.abs((v ?? 0) - (it.valor_excel ?? 0)) < 0.005;
      if (ok) { it.situacao = 'ok'; it.conferido_por_releitura = true; it.valor_pdf = v; }
    }
  } finally {
    await worker.setParameters({ tessedit_pageseg_mode: '6', tessedit_char_whitelist: '' });
  }
  conferencia.contagem = conferencia.itens.reduce((c, i) => { c[i.situacao] = (c[i.situacao] || 0) + 1; return c; }, {});
  return conferencia;
}
