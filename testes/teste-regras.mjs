// Requer Node 18+ e o pacote xlsx: npm install xlsx
import fs from 'node:fs';
import * as XLSX from 'xlsx';
import { lerPcfExcel } from '../js/nucleo/leitor-excel.js';
import { conferirExcelPdf } from '../js/nucleo/conferencia.js';
import { avaliarPcf, situacaoGeral } from '../js/nucleo/regras.js';
import { lerCertificado } from '../js/nucleo/assinatura.js';
const ler = (f) => lerPcfExcel(new Uint8Array(fs.readFileSync(f)), XLSX);
const ocr = (fs_) => fs_.flatMap((t, i) => fs.readFileSync(t, 'utf8').split('\n').filter((s) => s.trim()).map((s) => ({ texto: s, pagina: i + 1 })));
// Uso: node testes/teste-regras.mjs <pcf_junho.xlsx> <pcf_agosto.xlsx>
const jun = ler(process.argv[2]), ago = ler(process.argv[3]);
// Julho só existe em PDF: usa o OCR alinhado à estrutura de agosto para obter os valores.
const julConf = conferirExcelPdf(ago.linhas, ocr(['/tmp/jul_p1.txt','/tmp/jul_p2.txt','/tmp/jul_p3.txt']));
const jul = Object.fromEntries(julConf.itens.map((i) => [i.chave, i.valor_pdf]));
console.log('julho lidos:', julConf.itens.filter(i=>i.valor_pdf!==null).length, 'aplic.ini', jul['aplic.ini'], 'aplic.fim', jul['aplic.fim'], 'fornec.venc_mes', jul['fornec.venc_mes']);
const certAgo = lerCertificado(`Certificado de assinaturas eletrônicas:\nESEBF4CD2-C135-49DC-BAFO-EDOD5359A46E\nAssinado por Assinatura eletrônica\nCaio Cesar Cavalcanti Barros GMT-03:00 Sexta-feira, 25 Setembro, 2026 19:12:22\nBRA caio.barrosQhma.fghsaude.org.br Identificador único da assinatura:\n2E2C168D-8388-4E72-8306-06F49185A67B`);
const certJun = lerCertificado(fs.readFileSync('/tmp/cert_jun.txt','utf8'));
console.log('cert jun', JSON.stringify(certJun)); console.log('cert ago', JSON.stringify(certAgo));
const confAgo = conferirExcelPdf(ago.linhas, ocr(['/tmp/aug_p1.txt','/tmp/aug_p2.txt','/tmp/aug_p3.txt']));
// teste negativo: altera 1 valor no Excel e confere de novo
const agoAlt = JSON.parse(JSON.stringify(ago)); const lin = agoAlt.linhas.find(l=>l.chave==='desp.6.3.1.1.1'); lin.valor = 25751.28;
const confAlt = conferirExcelPdf(agoAlt.linhas, ocr(['/tmp/aug_p1.txt','/tmp/aug_p2.txt','/tmp/aug_p3.txt']));
console.log('negativo:', confAlt.contagem, confAlt.itens.filter(i=>i.situacao!=='ok').map(i=>[i.chave,i.valor_excel,i.valor_pdf]));
const hist = [{competencia:'2026-06', valores: jun.valores}, {competencia:'2026-07', valores: jul}];
const al = avaliarPcf({ excel: ago, pdf: { tipo: 'imagem', competencia: '2026-08', certificado: certAgo, conferencia: confAgo }, registro: { competencia: '2026-08', contrato_numero: '023/2022' }, anterior: jul, historico: hist });
for (const a of al) console.log(`[${a.gravidade}] ${a.regra} ${a.titulo} — ${a.detalhe}`);
console.log('situação:', situacaoGeral(al));
// Julho x junho (continuidade aplicações R$ 18,01)
const alJul = avaliarPcf({ excel: { valores: jul, meta: {modelo:'REV10-V5'}, conferencias:{} }, anterior: jun.valores });
console.log('--- julho vs junho'); for (const a of alJul.filter(a=>a.regra.startsWith('CON'))) console.log(`[${a.gravidade}] ${a.regra} ${a.titulo} — ${a.detalhe}`);
