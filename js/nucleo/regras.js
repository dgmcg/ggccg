// Motor de regras da PCF (Fase 1). Funções puras: recebem os dados e devolvem a lista de alertas.
// A gravidade e o liga/desliga de cada regra vêm do banco (tabela "regras"); aqui fica só o padrão.
import { ITENS } from './plano-contas.js';
import { brl, centavos, normalizar } from './util.js';

export const CATALOGO = [
  { codigo: 'DOC-01', grupo: 'Documental', gravidade: 'bloqueante', ativa: true, descricao: 'PDF sem certificado de assinatura' },
  { codigo: 'DOC-02', grupo: 'Documental', gravidade: 'informativo', ativa: true, descricao: 'Responsável indicado na PCF não aparece entre os signatários (regra em aberto)' },
  { codigo: 'DOC-03', grupo: 'Documental', gravidade: 'bloqueante', ativa: true, descricao: 'Valor do Excel diferente do PDF' },
  { codigo: 'DOC-04', grupo: 'Documental', gravidade: 'bloqueante', ativa: true, descricao: 'Unidade, contrato ou competência do arquivo diferente do registro' },
  { codigo: 'DOC-05', grupo: 'Documental', gravidade: 'atencao', ativa: true, descricao: 'Versão do modelo da PCF diferente da vigente' },
  { codigo: 'DOC-06', grupo: 'Documental', gravidade: 'atencao', ativa: true, descricao: 'Arquivo idêntico a outro já enviado' },
  { codigo: 'ARI-01', grupo: 'Aritmética', gravidade: 'atencao', ativa: true, descricao: 'Soma ou total da PCF que não fecha' },
  { codigo: 'ARI-02', grupo: 'Aritmética', gravidade: 'atencao', ativa: true, descricao: 'Conferência interna da própria planilha com erro' },
  { codigo: 'CON-01', grupo: 'Continuidade', gravidade: 'bloqueante', ativa: true, descricao: 'Saldo inicial diferente do saldo final do mês anterior' },
  { codigo: 'CON-02', grupo: 'Consistência', gravidade: 'atencao', ativa: true, descricao: 'Saldo de conta negativo' },
  { codigo: 'CON-03', grupo: 'Consistência', gravidade: 'atencao', ativa: true, descricao: 'Bloco idêntico ao mês anterior' },
  { codigo: 'CON-04', grupo: 'Consistência', gravidade: 'informativo', ativa: true, descricao: 'Rubrica fora da faixa histórica da unidade', parametros: { desvios: 3, meses_minimos: 6, nivel_maximo: 2 } },
  { codigo: 'CTR-01', grupo: 'Contratual', gravidade: 'atencao', ativa: true, descricao: 'Execução financeira global abaixo de 90% ou acima de 100% (Indicador 1)', parametros: { minimo: 0.9, maximo: 1.0 } },
  { codigo: 'CTR-02', grupo: 'Contratual', gravidade: 'atencao', ativa: true, descricao: 'Déficit após provisões em meses seguidos ou superávit acumulado acima do teto', parametros: { meses_seguidos: 2 } },
  { codigo: 'CTR-03', grupo: 'Contratual', gravidade: 'atencao', ativa: false, descricao: 'Rubrica fora de ±10% do contratado (Indicador 3) — Fase 2', parametros: { tolerancia: 0.10 } },
  { codigo: 'CTR-04', grupo: 'Contratual', gravidade: 'atencao', ativa: false, descricao: 'RH sobre repasse acima do limite do contrato — sem limite definido' },
  { codigo: 'CTR-05', grupo: 'Contratual', gravidade: 'atencao', ativa: false, descricao: 'Glosas acima de 5% do repasse ou metas descumpridas por 2 meses (Indicador 4) — Fase 2' },
  { codigo: 'PRV-01', grupo: 'Provisões', gravidade: 'atencao', ativa: false, descricao: 'Depósito da provisão corrente diferente de 25,19% da base — Fase 2' },
  { codigo: 'PRV-02', grupo: 'Provisões', gravidade: 'atencao', ativa: false, descricao: 'Saldo da provisão corrente menor que a despesa (Indicador 2) — Fase 2' },
  { codigo: 'CNT-01', grupo: 'Contas', gravidade: 'bloqueante', ativa: false, descricao: 'Movimentação cruzada entre contas sem autorização — Fase 2' },
  { codigo: 'PRZ-01', grupo: 'Prazo', gravidade: 'atencao', ativa: false, descricao: 'PCF entregue fora do prazo — aguardando definição do dia limite', parametros: { dia_limite: null } },
];

const ROTULO = new Map(ITENS.map((i) => [i.chave, i.rotulo]));
const nome = (k) => ROTULO.get(k) || k;
const v0 = (x) => (x === null || x === undefined ? 0 : Number(x));
const dif = (a, b) => Math.abs(centavos(v0(a)) - centavos(v0(b)));
const TOL = 0.05; // tolerância de arredondamento (R$ 0,05)

/** Relações aritméticas do demonstrativo (modelo REV.10 V5). */
export function relacoesAritmeticas() {
  const rel = [];
  const filhos = {};
  ITENS.filter((i) => i.pai).forEach((i) => { (filhos[i.pai] ||= []).push(i.chave); });
  for (const [pai, fs] of Object.entries(filhos)) rel.push({ total: pai, termos: fs.map((k) => [k, 1]) });
  const niveis1 = ITENS.filter((i) => i.codigo && i.nivel === 1).map((i) => [i.chave, 1]);
  rel.push(
    { total: 'rec.total_repasses', termos: [['rec.repasse_cg', 1], ['rec.repasse_odonto', 1], ['rec.repasse_ensino', 1], ['rec.plano_invest', 1], ['rec.programas_especiais', 1], ['rec.adm_central', 1], ['rec.desconto', -1]] },
    { total: 'rec.total_outras', termos: [['rec.rend_aplic', 1], ['rec.rend_aplic_invest', 1], ['rec.reembolso', 1], ['rec.recursos_externos', 1], ['rec.convenios', 1], ['rec.outras', 1], ['rec.transf_provisao', 1]] },
    { total: 'rec.total', termos: [['rec.total_repasses', 1], ['rec.total_outras', 1]] },
    { total: 'res.desp_antes', termos: niveis1 },
    { total: 'res.resultado_antes', termos: [['rec.total', 1], ['res.desp_antes', -1]] },
    { total: 'res.saldo_prov_mes', termos: [['prov.mes', 1], ['desp.1.5', -1], ['desp.1.6', -1]] },
    { total: 'res.desp_apos', termos: [['res.desp_antes', 1], ['res.saldo_prov_mes', 1]] },
    { total: 'res.resultado_apos', termos: [['rec.total', 1], ['res.desp_apos', -1]] },
    { total: 'caixa.fim', termos: [['caixa.ini', 1], ['caixa.deb', -1], ['caixa.cred', 1]] },
    { total: 'cc.fim', termos: [['cc.ini', 1], ['cc.deb', -1], ['cc.cred', 1]] },
    { total: 'aplic.fim', termos: [['aplic.ini', 1], ['aplic.resg', -1], ['aplic.aplic', 1], ['aplic.rend', 1], ['aplic.trib', -1]] },
    { total: 'disp.total', termos: [['caixa.fim', 1], ['cc.fim', 1], ['aplic.fim', 1]] },
    { total: 'estoque.fim', termos: [['estoque.insumos', 1], ['estoque.materiais', 1], ['estoque.invest', 1]] },
    { total: 'pagar_pessoal.total', termos: [['pagar_pessoal.ordenados', 1], ['pagar_pessoal.encargos', 1], ['pagar_pessoal.beneficios', 1]] },
    { total: 'fornec.total', termos: [['fornec.venc_mes', 1], ['fornec.venc_ant', 1], ['fornec.vencer_prox', 1], ['fornec.vencer_post', 1]] },
    { total: 'pagar.total', termos: [['pagar_pessoal.total', 1], ['fornec.total', 1]] },
    { total: 'prov.fim', termos: [['prov.ini', 1], ['prov.transf_cred', 1], ['prov.mes', 1], ['prov.ferias', -1], ['prov.decimo', -1], ['prov.rescisoes', -1], ['prov.transf_deb', -1], ['prov.nao_acatada', 1]] },
    { total: 'prov.ferias', termos: [['desp.1.5.1', 1]] },
    { total: 'prov.decimo', termos: [['desp.1.5.2', 1]] },
    { total: 'prov.rescisoes', termos: [['desp.1.5.3', 1]] },
    { total: 'aplic.rend', termos: [['rec.rend_aplic', 1], ['rec.rend_aplic_invest', 1]] },
    { total: 'invest.despesa', termos: [['invest.9_1', 1], ['invest.9_2', 1], ['invest.9_3', 1], ['invest.9_4', 1], ['invest.9_5', 1]] },
  );
  return rel;
}

function alerta(codigo, titulo, detalhe, extra = {}) {
  const r = CATALOGO.find((c) => c.codigo === codigo);
  return { regra: codigo, grupo: r.grupo, gravidade: r.gravidade, titulo, detalhe, ...extra };
}

/**
 * Avalia a PCF e devolve os alertas.
 * @param {object} d
 *  d.excel        saída de lerPcfExcel (meta, valores, conferencias)
 *  d.pdf          { tipo: 'texto'|'imagem', competencia, texto_cabecalho, certificado: {envelope, signatarios}, conferencia }
 *  d.registro     { competencia: '2026-08', unidade_codigo, contrato_numero, unidade_nome }
 *  d.anterior     valores da PCF aceita do mês anterior (objeto chave->valor) ou null
 *  d.historico    [{competencia, valores}] dos meses anteriores (mais antigo primeiro)
 *  d.contrato     { valor_global } (teto) — opcional
 *  d.duplicado    { arquivo: 'excel'|'pdf', pcf_id, competencia } | null
 *  d.config       { regras: [{codigo, ativa, gravidade, parametros}] } sobrepõe o CATALOGO
 */
export function avaliarPcf(d) {
  const out = [];
  const V = d.excel?.valores || {};
  const add = (a) => out.push(a);

  // ---------- Documentais ----------
  if (d.pdf) {
    const sig = d.pdf.certificado?.signatarios || [];
    if (!sig.length) add(alerta('DOC-01', 'PDF sem certificado de assinatura', 'Não foi encontrada a página do certificado de assinatura eletrônica no PDF.'));
    else if (d.excel?.meta?.responsavel) {
      const resp = normalizar(d.excel.meta.responsavel).split(' ').filter((p) => p.length > 2);
      const assinou = sig.some((s) => { const n = normalizar(s.nome); return resp.every((p) => n.includes(p)); });
      if (!assinou) add(alerta('DOC-02', 'Responsável pela unidade não assinou', `A PCF indica "${d.excel.meta.responsavel}" como responsável, mas assinaram: ${sig.map((s) => s.nome).join('; ')}.`));
    }
    const conf = d.pdf.conferencia;
    if (conf) {
      for (const it of conf.itens) {
        if (it.situacao === 'ok') continue;
        const desc = it.situacao === 'divergente'
          ? `Excel: ${it.percentual ? it.valor_excel?.toFixed(2) + '%' : brl(it.valor_excel)} · PDF: ${it.percentual ? it.valor_pdf?.toFixed(2) + '%' : brl(it.valor_pdf)}`
          : it.situacao === 'nao_lido' ? `Excel: ${brl(it.valor_excel)} · o valor desta linha não foi lido no PDF` : `Excel: ${brl(it.valor_excel)} · a linha não foi localizada no PDF`;
        const confirmar = d.pdf.tipo === 'imagem';
        add(alerta('DOC-03', `${it.rotulo.trim()}`, desc + (confirmar ? ' — confirme olhando o recorte do PDF.' : ''), {
          chave: it.chave, valor_a: it.valor_excel, valor_b: it.valor_pdf, pagina_pdf: it.pagina_pdf, bbox: it.bbox,
          requer_confirmacao: confirmar, provavel_erro_de_leitura: it.provavel_erro_de_leitura,
        }));
      }
    }
    if (d.pdf.competencia && d.excel?.meta?.competencia && d.pdf.competencia !== d.excel.meta.competencia) {
      add(alerta('DOC-04', 'Excel e PDF de competências diferentes', `Excel: ${d.excel.meta.competencia} · PDF: ${d.pdf.competencia}.`));
    }
  }
  if (d.excel && d.registro) {
    const m = d.excel.meta;
    if (m.competencia && d.registro.competencia && m.competencia !== d.registro.competencia) {
      add(alerta('DOC-04', 'Competência do Excel diferente da informada', `Informada no envio: ${d.registro.competencia} · no arquivo: ${m.competencia}.`));
    }
    const so = (s) => String(s || '').replace(/\D/g, '').replace(/^0+/, '');
    if (d.registro.contrato_numero && m.numero_cg && so(d.registro.contrato_numero) !== so(m.numero_cg)) {
      add(alerta('DOC-04', 'Nº do contrato da PCF diferente do cadastro', `Cadastro: ${d.registro.contrato_numero} · PCF: ${m.numero_cg}.`));
    }
    if (!m.modelo) add(alerta('DOC-05', 'Modelo da PCF diferente do vigente', `O arquivo informa "${m.modelo_texto || 'sem versão'}"; o vigente é "PCF - Fevereiro/2026 - Revisão 10 - V5".`));
  }
  if (d.duplicado) add(alerta('DOC-06', 'Arquivo idêntico a outro já enviado', `O ${d.duplicado.arquivo === 'pdf' ? 'PDF' : 'Excel'} é igual, byte a byte, ao já enviado para ${d.duplicado.competencia}.`));

  // ---------- Aritmética ----------
  if (d.excel) {
    for (const r of relacoesAritmeticas()) {
      if (V[r.total] === undefined) continue;
      const calc = r.termos.reduce((s, [k, sinal]) => s + sinal * v0(V[k]), 0);
      if (dif(calc, V[r.total]) > TOL) {
        add(alerta('ARI-01', `${nome(r.total)} não fecha`, `Informado: ${brl(V[r.total])} · soma dos itens: ${brl(calc)} · diferença: ${brl(v0(V[r.total]) - calc)}.`, { chave: r.total, valor_a: V[r.total], valor_b: centavos(calc) }));
      }
    }
    const c = d.excel.conferencias || {};
    if (c.check_ses_tce !== null && c.check_ses_tce !== undefined && Math.abs(c.check_ses_tce) > 0.01) {
      add(alerta('ARI-02', 'Conferência SES × TCE com diferença', `A aba "CONFERÊNCIA SES x TCE" da própria PCF mostra diferença de ${brl(c.check_ses_tce)}.`, { valor_a: c.check_ses_tce }));
    }
    const erros = c.celulas_erro || [];
    if (erros.length) {
      const lista = erros.slice(0, 12).map((e) => `${e.aba} ${e.celula}: "${e.texto}"`).join('; ');
      add(alerta('ARI-02', `${erros.length} aviso(s) de erro nas abas auxiliares da PCF`, `A própria planilha da OSS sinaliza: ${lista}${erros.length > 12 ? '; …' : ''}.`, { lista_erros: erros }));
    }
  }

  // ---------- Continuidade e consistência ----------
  const A = d.anterior;
  if (d.excel && A) {
    const pares = [['caixa.ini', 'caixa.fim', 'Caixa'], ['cc.ini', 'cc.fim', 'Conta corrente'], ['aplic.ini', 'aplic.fim', 'Aplicações financeiras'], ['prov.ini', 'prov.fim', 'Saldo de provisões'], ['invest.ant', 'invest.fim', 'Plano de investimento']];
    for (const [ini, fim, rot] of pares) {
      if (V[ini] === undefined || A[fim] === undefined || A[fim] === null) continue;
      if (dif(V[ini], A[fim]) > TOL) add(alerta('CON-01', `${rot}: saldo inicial diferente do final do mês anterior`, `Saldo final do mês anterior: ${brl(A[fim])} · saldo inicial deste mês: ${brl(V[ini])} · diferença: ${brl(v0(V[ini]) - v0(A[fim]))}.`, { chave: ini, valor_a: V[ini], valor_b: A[fim] }));
    }
    const blocos = [
      ['Fornecedores a pagar', ['fornec.venc_mes', 'fornec.venc_ant', 'fornec.vencer_prox', 'fornec.vencer_post']],
      ['Saldo de estoque', ['estoque.insumos', 'estoque.materiais', 'estoque.invest']],
      ['Pessoal a pagar', ['pagar_pessoal.ordenados', 'pagar_pessoal.encargos', 'pagar_pessoal.beneficios']],
    ];
    for (const [rot, ks] of blocos) {
      const soma = ks.reduce((s, k) => s + Math.abs(v0(V[k])), 0);
      if (soma > 0 && ks.every((k) => dif(V[k], A[k]) < 0.005)) add(alerta('CON-03', `${rot} idêntico ao mês anterior`, `Todas as linhas do bloco repetem, ao centavo, os valores do mês anterior (total ${brl(soma)}). Verifique se o bloco foi atualizado.`, { chave: ks[0] }));
    }
  }
  if (d.excel) {
    for (const [k, rot] of [['caixa.fim', 'Caixa'], ['cc.fim', 'Conta corrente'], ['aplic.fim', 'Aplicações financeiras']]) {
      if (v0(V[k]) < -0.004) add(alerta('CON-02', `${rot} com saldo final negativo`, `Saldo final: ${brl(V[k])}.`, { chave: k, valor_a: V[k] }));
    }
  }
  const pCon4 = parametros(d, 'CON-04');
  if (d.excel && d.historico && d.historico.length >= pCon4.meses_minimos) {
    for (const it of ITENS.filter((i) => i.codigo && i.nivel <= pCon4.nivel_maximo)) {
      const serie = d.historico.map((h) => v0(h.valores[it.chave]));
      const media = serie.reduce((a, b) => a + b, 0) / serie.length;
      const dp = Math.sqrt(serie.reduce((a, b) => a + (b - media) ** 2, 0) / serie.length);
      const x = v0(V[it.chave]);
      if (dp > 0 && Math.abs(x - media) > pCon4.desvios * dp && Math.abs(x - media) > 1000) {
        add(alerta('CON-04', `${it.rotulo.trim()} fora da faixa histórica`, `Valor: ${brl(x)} · média dos últimos ${serie.length} meses: ${brl(media)}.`, { chave: it.chave, valor_a: x, valor_b: centavos(media) }));
      }
    }
  }

  // ---------- Contratuais ----------
  if (d.excel) {
    const p = parametros(d, 'CTR-01');
    const receita = v0(V['rec.total_repasses']);
    if (receita > 0) {
      const exec = v0(V['res.desp_apos']) / receita;
      if (exec < p.minimo || exec > p.maximo) {
        add(alerta('CTR-01', `Execução financeira de ${(exec * 100).toFixed(1).replace('.', ',')}%`, `Despesa após provisões (${brl(V['res.desp_apos'])}) sobre o total de repasses (${brl(receita)}). Faixa esperada: ${p.minimo * 100}% a ${p.maximo * 100}%.`, { valor_a: centavos(exec * 100) }));
      }
    }
    const p2 = parametros(d, 'CTR-02');
    const serie = [...(d.historico || []).map((h) => v0(h.valores['res.resultado_apos'])), v0(V['res.resultado_apos'])];
    // Só conta meses realmente seguidos: um mês sem PCF registrada interrompe a sequência.
    const comps = [...(d.historico || []).map((h) => h.competencia), d.registro?.competencia || d.excel?.meta?.competencia];
    const mesNum = (c) => (c ? Number(c.slice(0, 4)) * 12 + Number(c.slice(5, 7)) : null);
    let seguidos = 0;
    for (let i = serie.length - 1; i >= 0 && serie[i] < 0; i--) {
      if (i < serie.length - 1 && mesNum(comps[i]) !== null && mesNum(comps[i + 1]) !== null && mesNum(comps[i + 1]) - mesNum(comps[i]) !== 1) break;
      seguidos++;
    }
    if (seguidos >= p2.meses_seguidos) {
      add(alerta('CTR-02', `Déficit após provisões há ${seguidos} meses seguidos`, `Resultado deste mês: ${brl(V['res.resultado_apos'])}.`, { valor_a: V['res.resultado_apos'] }));
    }
    if (d.contrato?.valor_global) {
      const acumulado = serie.reduce((a, b) => a + b, 0);
      if (acumulado > d.contrato.valor_global) add(alerta('CTR-02', 'Superávit acumulado acima do valor do contrato', `Acumulado: ${brl(acumulado)} · valor do contrato: ${brl(d.contrato.valor_global)}.`));
    }
  }

  // Aplica a configuração (liga/desliga e gravidade definida pela gestora).
  const cfg = new Map((d.config?.regras || []).map((r) => [r.codigo, r]));
  return out
    .filter((a) => { const c = cfg.get(a.regra); const padrao = CATALOGO.find((x) => x.codigo === a.regra); return c ? c.ativa : padrao.ativa; })
    .map((a) => { const c = cfg.get(a.regra); return c?.gravidade ? { ...a, gravidade: c.gravidade } : a; });
}

function parametros(d, codigo) {
  const padrao = CATALOGO.find((c) => c.codigo === codigo)?.parametros || {};
  const cfg = (d.config?.regras || []).find((r) => r.codigo === codigo)?.parametros || {};
  return { ...padrao, ...cfg };
}

/** Resumo de gravidade: a PCF fica bloqueada se houver alerta bloqueante em aberto. */
export function situacaoGeral(alertas) {
  const abertos = alertas.filter((a) => !a.status || a.status === 'aberto' || a.status === 'confirmado');
  if (abertos.some((a) => a.gravidade === 'bloqueante')) return 'bloqueante';
  if (abertos.some((a) => a.gravidade === 'atencao')) return 'atencao';
  return 'ok';
}
