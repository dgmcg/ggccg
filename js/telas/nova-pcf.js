// Registrar PCF: upload do Excel e do PDF, leitura, conferência e regras.
import { api } from '../api.js';
import { h, aviso, lerArquivo, etiquetaGravidade, competenciaTexto, dinheiro } from '../ui.js';
import { estado, ir, podeAnalisar } from '../app.js';
import { lerPcfExcel } from '../nucleo/leitor-excel.js';
import { conferirExcelPdf } from '../nucleo/conferencia.js';
import { avaliarPcf } from '../nucleo/regras.js';
import { sha256Hex, lerValorBR, competenciaAnterior } from '../nucleo/util.js';

let pdfjsLib = null;
async function carregarPdfjs() { if (!pdfjsLib) pdfjsLib = await import('../../vendor/pdfjs/pdf.min.mjs'); return pdfjsLib; }

export async function render(el, params) {
  if (!podeAnalisar()) { el.append(h('div', { class: 'cartao' }, 'O seu perfil é de leitura: não registra PCF.')); return; }
  const unidades = await api.unidades();
  const hoje = new Date();
  const compPadrao = competenciaAnterior(`${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}`);
  const unidadeSel = h('select', { required: true }, h('option', { value: '' }, 'Escolha a unidade…'),
    unidades.map((u) => h('option', { value: u.codigo, selected: params[0] === u.codigo }, `${u.sigla || u.nome} — ${u.oss_sigla || ''} — CG ${u.contrato_numero || 's/n'}`)));
  const competencia = h('input', { type: 'month', value: params[1] || compPadrao, required: true });
  const dataEntrega = h('input', { type: 'date' });
  const dataSipef = h('input', { type: 'date', value: hoje.toISOString().slice(0, 10) });
  const seiProc = h('input', { placeholder: 'ex.: 2300000123.000045/2026-10' });
  const seiDoc = h('input', { placeholder: 'nº do documento da PCF no SEI' });

  const arquivos = { excel: null, pdf: null };
  const zona = (tipo, rotulo, aceita) => {
    const input = h('input', { type: 'file', accept: aceita, class: 'oculto' });
    const nome = h('div', { class: 'nome' });
    const z = h('div', { class: 'zona', tabindex: 0, role: 'button', onclick: () => input.click(), onkeydown: (e) => { if (e.key === 'Enter') input.click(); } },
      h('div', { class: 'ic' }, tipo === 'excel' ? '▤' : '▣'), h('div', {}, rotulo), h('div', { class: 'ajuda' }, 'Clique ou arraste o arquivo aqui'), nome, input);
    const definir = (f) => { arquivos[tipo] = f; nome.textContent = f ? f.name : ''; };
    input.onchange = () => definir(input.files[0]);
    z.addEventListener('dragover', (e) => { e.preventDefault(); z.classList.add('sobre'); });
    z.addEventListener('dragleave', () => z.classList.remove('sobre'));
    z.addEventListener('drop', (e) => { e.preventDefault(); z.classList.remove('sobre'); if (e.dataTransfer.files[0]) definir(e.dataTransfer.files[0]); });
    return z;
  };

  const progresso = h('div', { class: 'cartao oculto' });
  const resultado = h('div');
  const botaoLer = h('button', { class: 'primario', type: 'submit' }, 'Ler e conferir os arquivos');
  const form = h('form', { class: 'cartao', onsubmit: (e) => { e.preventDefault(); processar(); } },
    h('h2', {}, '1. Dados do envio'),
    h('div', { class: 'linha-campos' },
      h('div', { class: 'campo' }, h('label', {}, 'Unidade'), unidadeSel),
      h('div', { class: 'campo' }, h('label', {}, 'Competência'), competencia),
      h('div', { class: 'campo' }, h('label', {}, 'Data em que a OSS anexou no SIPEF'), dataEntrega),
      h('div', { class: 'campo' }, h('label', {}, 'Data da conferência no SIPEF'), dataSipef)),
    h('div', { class: 'linha-campos' },
      h('div', { class: 'campo' }, h('label', {}, 'Processo SEI (opcional)'), seiProc),
      h('div', { class: 'campo' }, h('label', {}, 'Documento SEI da PCF (opcional)'), seiDoc)),
    h('h2', { style: { marginTop: '8px' } }, '2. Arquivos da PCF'),
    h('div', { class: 'grade c2' }, zona('excel', 'PCF em Excel (.xlsx)', '.xlsx,.xlsm,.xls'), zona('pdf', 'PCF em PDF assinada', '.pdf,application/pdf')),
    h('p', { class: 'ajuda' }, 'Os arquivos são lidos aqui no seu computador; só os valores e a impressão digital (hash) dos arquivos vão para o banco. O PDF de imagem passa por leitura óptica (OCR), que leva cerca de 1 minuto.'),
    h('div', { style: { marginTop: '10px' } }, botaoLer));

  el.append(h('div', { class: 'cabecalho-tela' }, h('div', {}, h('h1', {}, 'Registrar PCF'), h('p', { class: 'sub' }, 'Confira a PCF anexada no SIPEF e registre o Excel e o PDF'))), form, progresso, resultado);

  // ------------------------------------------------------------------ processamento
  async function processar() {
    if (!unidadeSel.value) return aviso('Escolha a unidade.', 'erro');
    if (!arquivos.excel || !arquivos.pdf) return aviso('Anexe o Excel e o PDF da PCF.', 'erro');
    botaoLer.disabled = true; resultado.replaceChildren();
    const passos = ['Lendo o Excel', 'Identificando o PDF', 'Lendo o PDF', 'Conferindo Excel × PDF', 'Relendo linhas duvidosas', 'Aplicando as regras'];
    const lis = passos.map((p) => h('li', {}, p));
    const barra = h('i'); const detalhe = h('div', { class: 'ajuda' });
    progresso.replaceChildren(h('h2', {}, 'Lendo os arquivos'), h('ul', { class: 'passos' }, lis), h('div', { class: 'barra' }, barra), detalhe);
    progresso.classList.remove('oculto');
    const passo = (i, txt) => { lis.forEach((li, k) => { li.className = k < i ? 'feito' : (k === i ? 'atual' : ''); }); if (txt !== undefined) detalhe.textContent = txt; };
    try {
      const unidade = unidades.find((u) => u.codigo === unidadeSel.value);
      passo(0, arquivos.excel.name);
      const bufX = await lerArquivo(arquivos.excel);
      await new Promise((r) => setTimeout(r, 30));
      const excel = lerPcfExcel(new Uint8Array(bufX), window.XLSX);
      const hashX = await sha256Hex(bufX);

      passo(1, arquivos.pdf.name);
      const bufP = await lerArquivo(arquivos.pdf);
      const hashP = await sha256Hex(bufP);
      const { lerPcfPdf, relerDivergencias, recortarLinha } = await import('../nucleo/leitor-pdf.js');
      const lib = await carregarPdfjs();
      let paginaTotal = 1;
      const pdf = await lerPcfPdf(bufP, {
        pdfjsLib: lib, Tesseract: window.Tesseract,
        aviso: (a) => {
          if (a.fase === 'tipo') { paginaTotal = a.paginas; passo(2, a.tipo === 'texto' ? 'PDF com texto: leitura direta' : `PDF de imagem (${a.paginas} páginas): leitura óptica (OCR)`); }
          if (a.fase === 'classificando' || a.fase === 'lendo') detalhe.textContent = `${a.fase === 'lendo' ? 'Lendo' : 'Identificando'} a página ${a.pagina} de ${a.total}…`;
          if (a.fase === 'ocr') barra.style.width = `${Math.round((a.progresso || 0) * 100)}%`;
        },
      });
      passo(3, `${pdf.linhas.length} linhas lidas no PDF`);
      const conferencia = conferirExcelPdf(excel.linhas, pdf.linhas, { modo: pdf.tipo === 'texto' ? 'texto' : 'ocr' });
      passo(4);
      await relerDivergencias(pdf, conferencia, { lerValor: lerValorBR });

      passo(5);
      const comp = competencia.value;
      const [historico, regras, duplicados] = await Promise.all([api.historico(unidade.codigo, `${comp}-01`, 12), api.regras(), Promise.all([api.procurarHash(hashX), api.procurarHash(hashP)])]);
      const anteriorReg = historico.find((x) => x.competencia === competenciaAnterior(comp));
      const dup = duplicados[0][0] ? { arquivo: 'excel', competencia: String(duplicados[0][0].competencia).slice(0, 7) } : (duplicados[1][0] ? { arquivo: 'pdf', competencia: String(duplicados[1][0].competencia).slice(0, 7) } : null);
      const alertas = avaliarPcf({
        excel, pdf: { tipo: pdf.tipo, competencia: pdf.competencia, certificado: pdf.certificado, conferencia },
        registro: { competencia: comp, contrato_numero: unidade.contrato_numero, unidade_nome: unidade.nome },
        anterior: anteriorReg ? anteriorReg.valores : null, historico, contrato: { valor_global: unidade.valor_global ? Number(unidade.valor_global) : null },
        duplicado: dup, config: { regras },
      });
      // Recorte da linha do PDF para os alertas de conferência (o analista confere a olho).
      for (const a of alertas) {
        if (a.regra === 'DOC-03' && a.bbox && a.pagina_pdf && pdf.recortes[a.pagina_pdf]) a.recorte = recortarLinha(pdf.recortes[a.pagina_pdf], a.bbox);
      }
      lis.forEach((li) => { li.className = 'feito'; }); barra.style.width = '100%';
      detalhe.textContent = `Concluído em ${Math.round(pdf.tempo_ms / 1000)} s.`;
      mostrarResultado({ unidade, comp, excel, pdf, conferencia, alertas, hashX, hashP, anteriorReg });
    } catch (e) {
      console.error(e);
      progresso.append(h('p', { class: 'neg' }, `Não foi possível ler os arquivos: ${e.message}`));
    } finally {
      botaoLer.disabled = false;
    }
  }

  function mostrarResultado(d) {
    const { unidade, comp, excel, pdf, conferencia, alertas } = d;
    const m = excel.meta;
    const cont = conferencia.contagem;
    const porGrav = (g) => alertas.filter((a) => a.gravidade === g);
    const V = excel.valores;
    const registrar = h('button', { class: 'primario' }, 'Registrar PCF');
    registrar.onclick = async () => {
      registrar.disabled = true;
      try {
        const valores = excel.linhas.map((l) => {
          const c = conferencia.itens.find((i) => i.chave === l.chave);
          return { chave: l.chave, valor: l.valor, valor_pdf: c ? (c.percentual ? null : c.valor_pdf) : null, situacao_pdf: c ? c.situacao : null };
        });
        const id = await api.registrarPcf({
          pcf: {
            unidade_codigo: unidade.codigo, competencia: comp, data_entrega: dataEntrega.value || null, data_conferencia_sipef: dataSipef.value || null,
            modelo: m.modelo || m.modelo_texto, excel_nome: arquivos.excel.name, excel_hash: d.hashX, pdf_nome: arquivos.pdf.name, pdf_hash: d.hashP,
            pdf_tipo: pdf.tipo, pdf_paginas: pdf.paginas.length, sei_processo: seiProc.value || null, sei_documento: seiDoc.value || null,
            meta: m, certificado: pdf.certificado,
            conferencia: { modo: conferencia.modo, total: conferencia.total, contagem: conferencia.contagem, tempo_ms: pdf.tempo_ms, paginas: pdf.paginas.map(({ amostra, ...p }) => p), releituras: conferencia.itens.filter((i) => i.conferido_por_releitura).length },
            analista_id: unidade.config.analista_id || estado.usuario.id,
          },
          valores,
          alertas: alertas.map((a) => ({ regra: a.regra, gravidade: a.gravidade, titulo: a.titulo.slice(0, 300), detalhe: a.detalhe, chave: a.chave || null,
            valor_a: a.valor_a ?? null, valor_b: a.valor_b ?? null, pagina_pdf: a.pagina_pdf ?? null, recorte: a.recorte || null, requer_confirmacao: Boolean(a.requer_confirmacao) })),
        });
        aviso('PCF registrada.', 'ok');
        ir(`/pcf/${id}`);
      } catch (e) { aviso(e.message, 'erro'); registrar.disabled = false; }
    };

    const aviso1 = m.competencia && m.competencia !== comp ? h('p', { class: 'neg' }, `Atenção: o Excel é da competência ${competenciaTexto(m.competencia)}, mas o envio está como ${competenciaTexto(comp)}.`) : null;
    resultado.replaceChildren(h('div', { class: 'cartao' },
      h('h2', {}, '3. Resultado da leitura'), aviso1,
      h('div', { class: 'grade c3' },
        h('dl', { class: 'lista-def' },
          h('dt', {}, 'Unidade no arquivo'), h('dd', {}, m.unidade_texto || '—'),
          h('dt', {}, 'Competência'), h('dd', {}, `Excel: ${m.competencia ? competenciaTexto(m.competencia) : '—'} · PDF: ${pdf.competencia ? competenciaTexto(pdf.competencia) : '—'}`),
          h('dt', {}, 'Modelo da PCF'), h('dd', {}, m.modelo_texto || '—'),
          h('dt', {}, 'Responsável'), h('dd', {}, m.responsavel || '—')),
        h('dl', { class: 'lista-def' },
          h('dt', {}, 'PDF'), h('dd', {}, pdf.tipo === 'texto' ? 'com texto (leitura direta)' : 'de imagem (lido por OCR)', ` · ${pdf.paginas.length} página(s)`),
          h('dt', {}, 'Assinaturas'), h('dd', {}, pdf.certificado.signatarios.length ? pdf.certificado.signatarios.map((s) => h('div', {}, s.nome, ' ', h('span', { class: 'mini' }, s.data_hora ? new Date(s.data_hora).toLocaleString('pt-BR') : ''))) : h('span', { class: 'neg' }, 'nenhuma encontrada')),
          h('dt', {}, 'Conferência Excel × PDF'), h('dd', {}, `${cont.ok || 0} de ${conferencia.total} itens iguais`, conferencia.itens.some((i) => i.conferido_por_releitura) ? ` (${conferencia.itens.filter((i) => i.conferido_por_releitura).length} confirmado(s) por releitura)` : '')),
        h('dl', { class: 'lista-def' },
          h('dt', {}, 'Receita total'), h('dd', {}, dinheiro(V['rec.total'])),
          h('dt', {}, 'Despesa após provisões'), h('dd', {}, dinheiro(V['res.desp_apos'])),
          h('dt', {}, 'Resultado após provisões'), h('dd', {}, dinheiro(V['res.resultado_apos'])),
          h('dt', {}, 'Mês anterior registrado'), h('dd', {}, d.anteriorReg ? competenciaTexto(d.anteriorReg.competencia) : 'não há (sem teste de continuidade)'))),
      h('h3', { style: { marginTop: '14px' } }, `Alertas (${alertas.length})`),
      h('div', { style: { display: 'flex', gap: '6px', marginBottom: '8px' } },
        ['bloqueante', 'atencao', 'informativo'].map((g) => h('span', { class: `etiqueta ${g}` }, `${porGrav(g).length} ${g === 'atencao' ? 'atenção' : g}`))),
      alertas.length ? alertas.map((a) => h('div', { class: `alerta ${a.gravidade}` },
        h('div', { class: 'tit' }, etiquetaGravidade(a.gravidade), h('span', { class: 'mini' }, a.regra), a.titulo),
        h('div', { class: 'det' }, a.detalhe), a.recorte ? h('img', { class: 'recorte', src: a.recorte, alt: 'Trecho do PDF' }) : null))
        : h('p', { class: 'pos' }, 'Nenhum alerta: a PCF passou em todas as regras ativas.'),
      h('div', { style: { display: 'flex', gap: '8px', marginTop: '12px' } }, registrar,
        h('button', { onclick: () => { resultado.replaceChildren(); progresso.classList.add('oculto'); } }, 'Descartar leitura'))));
    resultado.scrollIntoView({ behavior: 'smooth' });
  }
}
