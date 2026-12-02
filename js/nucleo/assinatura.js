// Lê o certificado de assinatura eletrônica que vem na última página do PDF da PCF.
// Funciona com texto extraído do PDF ou com texto de OCR (tolerante a erros de leitura).
import { normalizar } from './util.js';

const MESES = { janeiro: 1, fevereiro: 2, marco: 3, abril: 4, maio: 5, junho: 6, julho: 7, agosto: 8, setembro: 9, outubro: 10, novembro: 11, dezembro: 12 };
const RE_DATA = /(\d{1,2})\s+(janeiro|fevereiro|mar.o|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro),?\s+(\d{4})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?/i;

/** Indica se o texto de uma página parece ser um certificado de assinatura. */
export function pareceCertificado(texto) {
  const n = normalizar(texto);
  return /certificado de assinatura/.test(n) || (/assinado por/.test(n) && /assinatura eletronica/.test(n));
}

/**
 * Extrai envelope, signatários e datas.
 * @returns {{envelope: string|null, signatarios: Array<{nome, data_hora, email}>}}
 */
export function lerCertificado(texto) {
  const linhas = String(texto || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const envelope = (String(texto).match(/[A-Z0-9]{7,9}-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{10,12}/i) || [null])[0];
  const signatarios = [];
  for (let i = 0; i < linhas.length; i++) {
    const l = linhas[i];
    const posGmt = l.search(/GMT\s*[-+]\s*\d/i);
    const m = l.match(RE_DATA);
    if (posGmt < 0 || !m) continue;
    let nome = l.slice(0, posGmt).replace(/^BRA\s+/i, '').trim();
    // Nome que quebrou em duas linhas: o resto vem no início da linha seguinte.
    const prox = linhas[i + 1] || '';
    if (prox && !/^BRA\b/i.test(prox) && !/@|[êQ]h?m?a?\./.test(prox.split(' ')[0])) {
      const resto = prox.split(/identificador/i)[0].trim();
      if (resto && resto.length < 40 && /^[A-ZÀ-Ú][a-zà-ú]/.test(resto)) nome = `${nome} ${resto}`;
    }
    const mes = MESES[normalizar(m[2]).replace('mar o', 'marco').replace(/^mar.o$/, 'marco')] || MESES[normalizar(m[2])];
    // O OCR às vezes troca dígitos do ano (ex.: 2926): o ano tem de começar por 20.
    if (!/^20\d\d$/.test(m[3])) m[3] = `20${m[3].slice(2)}`;
    const data_hora = mes ? `${m[3]}-${String(mes).padStart(2, '0')}-${m[1].padStart(2, '0')}T${m[4].padStart(2, '0')}:${m[5]}:${m[6] || '00'}-03:00` : null;
    // E-mail: nas linhas próximas; o OCR costuma trocar "@" por "ê" ou "Q".
    let email = null;
    for (let j = i; j < Math.min(linhas.length, i + 4); j++) {
      const e = linhas[j].replace(/\s*\.\s*/g, '.').match(/([a-z0-9._-]+)\s*[@êQO]\s*([a-z0-9-]+(?:\.[a-z0-9-]+)+)/);
      if (e) { email = `${e[1]}@${e[2].replace(/\s+/g, '')}`.toLowerCase(); break; }
    }
    if (nome) signatarios.push({ nome: nome.replace(/\s+/g, ' '), data_hora, email });
  }
  return { envelope, signatarios };
}
