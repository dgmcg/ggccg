// Requer Node 18+ e o pacote xlsx: npm install xlsx
import fs from 'node:fs';
import * as XLSX from 'xlsx';
import { lerPcfExcel } from '../js/nucleo/leitor-excel.js';
for (const f of process.argv.slice(2)) {
  const t0 = Date.now();
  const r = lerPcfExcel(new Uint8Array(fs.readFileSync(f)), XLSX);
  console.log('==', f, (Date.now()-t0)+'ms');
  console.log(r.meta);
  console.log('valores', Object.keys(r.valores).length, 'faltando', r.faltando, 'naoMapeados', r.naoMapeados.length, r.naoMapeados.slice(0,5));
  const k = ['rec.repasse_cg','rec.total','desp.1','desp.1.5','desp.6.1.1.1','res.resultado_antes','res.saldo_prov_mes','res.resultado_apos','cc.fim','aplic.ini','aplic.fim','prov.ini','prov.mes','prov.fim','invest.ant','invest.fim','fornec.venc_mes','rh.perc','rh.limite','desp.1.3'];
  console.log(Object.fromEntries(k.map(x=>[x,r.valores[x]])));
  console.log('conf', r.conferencias.check_ses_tce, r.conferencias.celulas_erro, r.avisos);
}
