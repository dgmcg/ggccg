// Funções utilitárias puras (rodam no navegador e no Node, para testes).

/** Remove acentos, caixa e espaços extras. */
export function normalizar(s) {
  return String(s ?? '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[º°ª]/g, 'o')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Só letras e números, sem espaços: bom para comparar rótulos lidos por OCR. */
export function chaveTexto(s) {
  return normalizar(s).replace(/[^a-z0-9]/g, '');
}

/** Texto do rótulo sem o código inicial (ex.: "1.1.1.1. Médicos" -> "Médicos"). */
export function semCodigo(s) {
  return String(s ?? '').replace(/^\s*[\d.\s]+\.?\s*/, '').trim();
}

/** Arredonda em centavos, evitando lixo de ponto flutuante. */
export function centavos(v) {
  if (v === null || v === undefined || v === '' || Number.isNaN(Number(v))) return null;
  return Math.round(Number(v) * 100) / 100;
}

/**
 * Converte um valor no formato brasileiro lido de PDF/OCR em número.
 * Aceita "R$ 1.234,56", "-R$ 650.266,12", "(1.099.422,10)", "R$ -" (zero) e "-".
 * Devolve null quando não reconhece um valor.
 */
export function lerValorBR(txt) {
  if (txt === null || txt === undefined) return null;
  let s = String(txt).trim();
  if (!s) return null;
  const negativo = /^-\s*R\s*[$S]/i.test(s) || /^\(.*\)$/.test(s.replace(/R\s*[$S]/i, '').trim()) || /^-\s*\d/.test(s.replace(/R\s*[$S]\s*/i, ''));
  s = s.replace(/R\s*[$S5]\s*/i, ' ').replace(/[()|]/g, ' ').trim();
  if (/^-?\s*$/.test(s) || s === '-' || s === '—') return 0;
  // Formato brasileiro (1.234,56) e, por segurança, o americano (1,234.56) de PDFs gerados em outro idioma.
  const br = s.match(/-?\d{1,3}(?:\.\d{3})*,\d{2}|-?\d+,\d{2}/g);
  const us = s.match(/-?\d{1,3}(?:,\d{3})+\.\d{2}|-?\d+\.\d{2}(?!\d)/g);
  let n;
  if (br && (!us || s.lastIndexOf(',') > s.lastIndexOf('.'))) n = Number(br[br.length - 1].replace(/\./g, '').replace(',', '.'));
  else if (us) n = Number(us[us.length - 1].replace(/,/g, ''));
  else return null;
  if (Number.isNaN(n)) return null;
  return negativo ? -Math.abs(n) : n;
}

/** Formata número em reais (R$ 1.234,56). */
export function brl(v) {
  if (v === null || v === undefined || Number.isNaN(Number(v))) return '—';
  return Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

/** Coeficiente de Dice por bigramas: similaridade de 0 a 1 entre dois textos. */
export function similaridade(a, b) {
  a = chaveTexto(a); b = chaveTexto(b);
  if (!a || !b) return 0;
  if (a === b) return 1;
  if (a.length < 2 || b.length < 2) return 0;
  const bg = (s) => { const m = new Map(); for (let i = 0; i < s.length - 1; i++) { const k = s.slice(i, i + 2); m.set(k, (m.get(k) || 0) + 1); } return m; };
  const A = bg(a), B = bg(b);
  let inter = 0;
  for (const [k, n] of A) inter += Math.min(n, B.get(k) || 0);
  return (2 * inter) / (a.length - 1 + b.length - 1);
}

/** "2026-08" a partir de Date, número serial do Excel ou texto "08/2026". */
export function competenciaDe(v) {
  if (v instanceof Date && !Number.isNaN(v.getTime())) {
    return `${v.getUTCFullYear()}-${String(v.getUTCMonth() + 1).padStart(2, '0')}`;
  }
  if (typeof v === 'number' && v > 20000 && v < 80000) { // serial do Excel
    const d = new Date(Math.round((v - 25569) * 86400000));
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
  }
  const m = String(v ?? '').match(/(\d{1,2})\s*\/\s*(\d{4})/);
  if (m) return `${m[2]}-${m[1].padStart(2, '0')}`;
  const m2 = String(v ?? '').match(/(\d{4})-(\d{2})/);
  if (m2) return `${m2[1]}-${m2[2]}`;
  return null;
}

/** Nome do mês por extenso a partir de "2026-08". */
export function mesExtenso(comp) {
  if (!comp) return '';
  const [a, m] = comp.split('-');
  const nomes = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  return `${nomes[Number(m) - 1]}/${a}`;
}

/** Competência anterior ("2026-08" -> "2026-07"). */
export function competenciaAnterior(comp) {
  const [a, m] = comp.split('-').map(Number);
  return m === 1 ? `${a - 1}-12` : `${a}-${String(m - 1).padStart(2, '0')}`;
}

/** Impressão digital SHA-256 de um ArrayBuffer, em hexadecimal (usa Web Crypto). */
export async function sha256Hex(buf) {
  const c = globalThis.crypto?.subtle;
  if (!c) throw new Error('Web Crypto indisponível');
  const h = await c.digest('SHA-256', buf);
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
