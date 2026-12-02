// Requer Node 18+ e o pacote xlsx: npm install xlsx
import fs from 'node:fs';
import * as XLSX from 'xlsx';
import { lerPcfExcel } from '../js/nucleo/leitor-excel.js';
import { conferirExcelPdf } from '../js/nucleo/conferencia.js';
const [xl, ...txts] = process.argv.slice(2);
const r = lerPcfExcel(new Uint8Array(fs.readFileSync(xl)), XLSX);
const linhas = [];
txts.forEach((t, i) => fs.readFileSync(t, 'utf8').split('\n').forEach((s) => s.trim() && linhas.push({ texto: s, pagina: i + 1 })));
const c = conferirExcelPdf(r.linhas, linhas, { modo: 'ocr' });
console.log(c.contagem);
for (const it of c.itens.filter((x) => x.situacao !== 'ok')) console.log(it.situacao, it.chave, it.valor_excel, '|', it.valor_pdf, '|', (it.texto_pdf||'').slice(0,90), it.provavel_erro_de_leitura ? '(leitura?)' : '');
