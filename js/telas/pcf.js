// Ficha da PCF: resumo, alertas, demonstrativo, saldos, ajustes, parecer e histórico.
import { api } from '../api.js';
import { h, aviso, modal, etiquetaStatus, etiquetaGravidade, dinheiro, pct, competenciaTexto, dataBr, dataHoraBr, ROTULO_AJUSTE, ROTULO_STATUS, ROTULO_EXCLUSAO } from '../ui.js';
import { ehGestao, podeAnalisar, ir, estado } from '../app.js';
import { DADOS_LOCAIS } from '../modo.js';
import { ITENS } from '../nucleo/plano-contas.js';
import { brl } from '../nucleo/util.js';

const ABAS = [['resumo', 'Resumo'], ['alertas', 'Alertas'], ['demonstrativo', 'Demonstrativo'], ['saldos', 'Saldos e provisões'], ['ajustes', 'Ajustes da análise'], ['parecer', 'Parecer'], ['historico', 'Histórico']];

export async function render(el, [id, abaInicial]) {
  const d = await api.pcf(id);
  const { pcf, unidade, resultado: r } = d;
  const valor = (k) => { const v = d.valores[k]; return v && v.valor !== null && v.valor !== undefined ? Number(v.valor) : null; };
  const aberta = !['publicada', 'substituida', 'excluida'].includes(pcf.status);
  const recarregar = (aba) => { location.hash = `#/pcf/${id}/${aba || abaAtual}`; if (location.hash === `#/pcf/${id}/${aba || abaAtual}`) window.dispatchEvent(new HashChangeEvent('hashchange')); };

  // ---------------- cabeçalho e ações
  const acoes = h('div', { class: 'acoes' });
  const mudar = async (status, pergunta) => {
    if (pergunta && !(await modal({ titulo: 'Confirmar', corpo: h('p', {}, pergunta), botoes: [{ texto: 'Cancelar', valor: false }, { texto: 'Confirmar', valor: true, classe: 'primario' }] }))) return;
    try { await api.mudarStatus(id, status); aviso(`Situação alterada para "${ROTULO_STATUS[status]}".`, 'ok'); recarregar(); } catch (e) { aviso(e.message, 'erro'); }
  };
  if (podeAnalisar() && !['substituida', 'excluida'].includes(pcf.status)) {
    if (pcf.status === 'em_analise') acoes.append(h('button', { onclick: () => mudar('pendencia_oss', 'Registrar que a PCF está com pendência junto à OSS (aguardando correção ou nova versão)?') }, 'Pendência com a OSS'), h('button', { onclick: () => mudar('parecer', 'Concluir a análise e enviar para parecer?') }, 'Enviar para parecer'));
    if (pcf.status === 'pendencia_oss') acoes.append(h('button', { onclick: () => mudar('em_analise') }, 'Voltar para análise'));
    if (pcf.status === 'parecer') acoes.append(h('button', { onclick: () => mudar('em_analise') }, 'Voltar para análise'));
    if (pcf.status === 'parecer' && ehGestao()) acoes.append(h('button', { class: 'sucesso', onclick: () => mudar('publicada', 'Publicar a PCF? Os números passam a valer nos painéis e os ajustes ficam travados.') }, 'Publicar'));
    if (pcf.status === 'publicada' && ehGestao()) acoes.append(h('button', { onclick: () => mudar('em_analise', 'Reabrir a PCF publicada para nova análise?') }, 'Reabrir'));
    acoes.append(h('button', { onclick: () => ir(`/nova/${pcf.unidade_codigo}/${String(pcf.competencia).slice(0, 7)}`) }, 'Nova versão'));
    // Exclusão por engano de registro (upload errado). Mesmas regras do banco.
    const podeExcluir = ['em_analise', 'pendencia_oss', 'parecer'].includes(pcf.status)
      && (ehGestao() || (pcf.status !== 'parecer' && (DADOS_LOCAIS || pcf.criado_por === estado.usuario.id)));
    if (podeExcluir) acoes.append(h('button', { class: 'perigo', onclick: excluir }, 'Excluir registro'));
  }
  async function excluir() {
    const outra = d.versoes.filter((v) => v.id !== id && v.status === 'substituida').sort((a, b) => b.versao - a.versao)[0];
    const efeito = outra ? `A versão ${outra.versao} volta a valer automaticamente.` : 'Não há outra versão desta competência; a unidade fica sem PCF registrada neste mês.';
    if (DADOS_LOCAIS) {
      const ok = await modal({ titulo: 'Apagar este registro?', corpo: h('div', {},
        h('p', {}, `PCF de ${competenciaTexto(pcf.competencia)}, versão ${pcf.versao}, de ${unidade.nome}. ${efeito}`),
        h('p', {}, 'No treinamento o registro é apagado de vez.')),
        botoes: [{ texto: 'Cancelar', valor: false }, { texto: 'Apagar', valor: true, classe: 'perigo' }] });
      if (!ok) return;
      try { await api.excluirPcf(id); aviso('Registro apagado.', 'ok'); ir(`/unidade/${pcf.unidade_codigo}`); } catch (e) { aviso(e.message, 'erro'); }
      return;
    }
    const motivo = h('select', {}, h('option', { value: '' }, 'Escolha o motivo…'), Object.entries(ROTULO_EXCLUSAO).map(([k, t]) => h('option', { value: k }, t)));
    const just = h('textarea', { rows: 3, placeholder: 'Explique o que aconteceu (ex.: anexei a PCF do HMV no lugar da do HMA).' });
    const msg = h('div', { class: 'ajuda', style: { color: 'var(--vermelho)' } });
    const ok = await modal({ titulo: 'Excluir este registro?', corpo: h('div', {},
      h('p', {}, `PCF de ${competenciaTexto(pcf.competencia)}, versão ${pcf.versao}, de ${unidade.nome}. ${efeito}`),
      h('p', { class: 'ajuda' }, 'Use só para registro feito por engano. O registro deixa de aparecer nas telas, mas fica guardado com o seu nome, a data e o motivo, para consulta da gestão.'),
      h('div', { class: 'campo' }, h('label', {}, 'Motivo'), motivo),
      h('div', { class: 'campo' }, h('label', {}, 'Justificativa (obrigatória)'), just), msg),
      botoes: [{ texto: 'Cancelar', valor: false }, { texto: 'Excluir registro', valor: () => ({ motivo: motivo.value, justificativa: just.value.trim() }), classe: 'perigo' }] });
    if (!ok) return;
    if (!ok.motivo || ok.justificativa.length < 10) { aviso('Escolha o motivo e escreva a justificativa (mínimo de 10 caracteres).', 'erro'); return; }
    try { await api.excluirPcf(id, ok.motivo, ok.justificativa); aviso('Registro excluído. Ele fica guardado para consulta da gestão.', 'ok'); ir(`/unidade/${pcf.unidade_codigo}`); } catch (e) { aviso(e.message, 'erro'); }
  }
  const versoes = d.versoes.length > 1 ? h('span', { class: 'mini' }, ' · versões: ', d.versoes.map((v) => h('a', { href: `#/pcf/${v.id}`, style: { marginRight: '6px', fontWeight: v.id === id ? 700 : 400 } }, `v${v.versao}`))) : null;
  el.append(h('div', { class: 'cabecalho-tela' },
    h('div', {},
      h('div', { class: 'mini' }, h('a', { href: `#/unidade/${unidade.codigo}` }, `${unidade.nome}`), ` · ${unidade.oss_sigla || ''} · CG ${unidade.contrato_numero || 's/n'}`),
      h('h1', {}, `PCF de ${competenciaTexto(pcf.competencia)}`, ' ', h('span', { class: 'mini' }, `v${pcf.versao}`)),
      h('p', { class: 'sub' }, etiquetaStatus(pcf.status), ' ', pcf.situacao_alertas ? etiquetaGravidade(pcf.situacao_alertas) : null, versoes)),
    acoes));
  if (pcf.status === 'excluida') el.append(h('div', { class: 'cartao', style: { borderLeft: '4px solid var(--vermelho)' } },
    h('b', {}, 'Registro excluído por engano de registro. '), `Motivo: ${ROTULO_EXCLUSAO[pcf.exclusao_motivo] || pcf.exclusao_motivo}. `,
    `Justificativa: ${(pcf.exclusao_justificativa || '—').replace(/[.\s]+$/, '')}. Em ${dataHoraBr(pcf.excluido_em)}. Ele não aparece nas telas e não entra nos cálculos; fica só para consulta.`));
  if (pcf.status === 'substituida') el.append(h('div', { class: 'cartao', style: { borderLeft: '4px solid var(--amarelo)' } }, 'Esta versão foi substituída por uma versão mais nova. Ela fica guardada só para consulta.'));

  // ---------------- abas
  const abertos = d.alertas.filter((a) => a.status === 'aberto');
  let abaAtual = ABAS.some(([k]) => k === abaInicial) ? abaInicial : 'resumo';
  const barra = h('div', { class: 'abas', role: 'tablist' });
  const corpo = h('div');
  const desenharAba = () => {
    barra.replaceChildren(...ABAS.map(([k, t]) => h('button', { class: k === abaAtual ? 'ativa' : '', role: 'tab', onclick: () => { abaAtual = k; history.replaceState(null, '', `#/pcf/${id}/${k}`); desenharAba(); } },
      t, k === 'alertas' && abertos.length ? h('span', { class: 'cont' }, abertos.length) : null)));
    corpo.replaceChildren(({ resumo, alertas, demonstrativo, saldos, ajustes, parecer, historico })[abaAtual]());
  };
  el.append(barra, corpo);

  // ---------------- RESUMO
  function resumo() {
    const kp = (rot, v, det, classe) => h('div', { class: `kpi ${classe || ''}` }, h('div', { class: 'rot' }, rot), h('div', { class: 'val' }, v), det ? h('div', { class: 'det' }, det) : null);
    const conf = pcf.conferencia || {};
    return h('div', {},
      h('div', { class: 'grade c4', style: { marginBottom: '14px' } },
        kp('Receita total', dinheiro(r?.receita), `Repasses: ${brl(r?.repasses)}`),
        kp('Despesa após provisões', dinheiro(r?.despesa_apos), `Antes das provisões: ${brl(r?.despesa_antes)}`),
        kp('Resultado após as provisões (oficial)', dinheiro(r?.resultado_apos), `Antes das provisões (caixa): ${brl(r?.resultado_antes)}`, 'destaque'),
        kp('Resultado apurado pela SES', dinheiro(r?.resultado_apurado), `Despesas não acatadas: ${brl(r?.despesas_nao_acatadas)}`)),
      h('div', { class: 'grade c4', style: { marginBottom: '14px' } },
        kp('Execução financeira (Indicador 1)', pct(r?.execucao_financeira), 'despesa após provisões ÷ repasses; faixa 90%–100%'),
        kp('RH sobre a receita', pct(valor('rh.perc')), `Total RH: ${brl(valor('rh.total'))}`),
        kp('Saldo de provisões (PCF)', dinheiro(valor('prov.fim')), `Provisão do mês: ${brl(valor('prov.mes'))}`),
        kp('Disponível (caixa + conta + aplicações)', dinheiro(valor('disp.total')), `Conta corrente: ${brl(valor('cc.fim'))}`)),
      h('div', { class: 'grade c2' },
        h('div', { class: 'cartao' }, h('h3', {}, 'Envio e conferência'),
          h('dl', { class: 'lista-def' },
            h('dt', {}, 'Entregue no SIPEF'), h('dd', {}, dataBr(pcf.data_entrega)),
            h('dt', {}, 'Conferida no SIPEF'), h('dd', {}, dataBr(pcf.data_conferencia_sipef)),
            h('dt', {}, 'Processo SEI'), h('dd', {}, pcf.sei_processo || '—'),
            h('dt', {}, 'Documento SEI'), h('dd', {}, pcf.sei_documento || '—'),
            h('dt', {}, 'Modelo da PCF'), h('dd', {}, pcf.meta?.modelo_texto || pcf.modelo || '—'),
            h('dt', {}, 'Arquivos'), h('dd', {}, h('div', {}, pcf.excel_nome || '—'), h('div', {}, pcf.pdf_nome || '—'), h('div', { class: 'mini', title: `${pcf.excel_hash}\n${pcf.pdf_hash}` }, 'impressões digitais (SHA-256) guardadas')),
            h('dt', {}, 'Conferência Excel × PDF'), h('dd', {}, conf.total ? `${conf.contagem?.ok || 0} de ${conf.total} itens iguais (${pcf.pdf_tipo === 'texto' ? 'PDF com texto' : 'PDF de imagem, por OCR'})` : '—'),
            h('dt', {}, 'Registrada em'), h('dd', {}, dataHoraBr(pcf.criado_em)))),
        h('div', { class: 'cartao' }, h('h3', {}, 'Assinaturas do PDF'),
          (pcf.certificado?.signatarios || []).length ? h('table', { class: 'tabela' }, h('thead', {}, h('tr', {}, h('th', {}, 'Signatário'), h('th', {}, 'E-mail'), h('th', {}, 'Data e hora'))),
            h('tbody', {}, pcf.certificado.signatarios.map((s) => h('tr', {}, h('td', {}, s.nome), h('td', {}, s.email || '—'), h('td', {}, s.data_hora ? new Date(s.data_hora).toLocaleString('pt-BR') : '—')))))
            : h('p', { class: 'neg' }, 'Nenhuma assinatura encontrada no PDF.'),
          pcf.certificado?.envelope ? h('p', { class: 'mini' }, `Envelope: ${pcf.certificado.envelope}`) : null,
          h('p', { class: 'mini' }, `Responsável indicado na PCF: ${pcf.meta?.responsavel || '—'}`))));
  }

  // ---------------- ALERTAS
  function alertas() {
    const filtro = h('select', { style: { width: 'auto' } }, h('option', { value: 'aberto' }, 'Em aberto'), h('option', { value: 'todos' }, 'Todos'), h('option', { value: 'confirmado' }, 'Confirmados'), h('option', { value: 'descartado' }, 'Descartados'));
    const lista = h('div');
    const ordem = { bloqueante: 0, atencao: 1, informativo: 2 };
    const desenhar = () => {
      const ls = d.alertas.filter((a) => filtro.value === 'todos' || a.status === filtro.value).sort((a, b) => ordem[a.gravidade] - ordem[b.gravidade]);
      lista.replaceChildren(...(ls.length ? ls.map(cartaoAlerta) : [h('div', { class: 'vazio' }, 'Nenhum alerta neste filtro.')]));
    };
    filtro.onchange = desenhar; desenhar();
    return h('div', {}, h('div', { style: { display: 'flex', gap: '8px', alignItems: 'center', marginBottom: '10px' } }, h('span', { class: 'mini' }, 'Mostrar'), filtro,
      h('span', { class: 'mini' }, 'Confirmar = o problema existe e entra no parecer. Descartar = não é problema (justificativa obrigatória).')), lista);
  }
  function cartaoAlerta(a) {
    const decidir = async (status) => {
      let just = null;
      if (status === 'descartado' || status === 'confirmado') {
        const campo = h('textarea', { placeholder: status === 'descartado' ? 'Por que este alerta não é um problema? (ex.: valor conferido a olho no PDF; diferença explicada pela OSS no documento SEI nº…)' : 'Observação para o parecer (opcional)' });
        const v = await modal({ titulo: status === 'descartado' ? 'Descartar alerta' : 'Confirmar alerta', corpo: h('div', {}, h('p', {}, a.titulo), campo), botoes: [{ texto: 'Cancelar', valor: null }, { texto: status === 'descartado' ? 'Descartar' : 'Confirmar', valor: () => campo.value || '', classe: 'primario' }] });
        if (v === null) return;
        just = v;
      }
      try { await api.decidirAlerta(a.id, status, just); aviso('Decisão registrada.', 'ok'); recarregar('alertas'); } catch (e) { aviso(e.message, 'erro'); }
    };
    return h('div', { class: `alerta ${a.gravidade} ${a.status}` },
      h('div', { class: 'tit' }, etiquetaGravidade(a.gravidade), h('span', { class: 'mini' }, a.regra), a.titulo, a.status !== 'aberto' ? h('span', { class: 'etiqueta neutra' }, a.status) : null),
      h('div', { class: 'det' }, a.detalhe),
      a.recorte ? h('div', {}, h('div', { class: 'mini' }, `Trecho do PDF (página ${a.pagina_pdf ?? '—'}):`), h('img', { class: 'recorte', src: a.recorte, alt: 'Trecho do PDF' })) : null,
      a.status !== 'aberto' ? h('div', { class: 'decisao' }, `${a.status === 'descartado' ? 'Descartado' : 'Confirmado'} em ${dataHoraBr(a.decidido_em)}${a.justificativa ? ` — ${a.justificativa}` : ''}`) : null,
      podeAnalisar() && aberta ? h('div', { class: 'botoes' },
        a.status === 'aberto' ? [h('button', { class: 'pequeno', onclick: () => decidir('confirmado') }, 'Confirmar'), h('button', { class: 'pequeno', onclick: () => decidir('descartado') }, 'Descartar')]
          : h('button', { class: 'pequeno', onclick: () => decidir('aberto') }, 'Reabrir')) : null);
  }

  // ---------------- DEMONSTRATIVO
  function demonstrativo() {
    const busca = h('input', { type: 'search', placeholder: 'Procurar rubrica…', style: { maxWidth: '320px' } });
    const so = h('select', { style: { width: 'auto' } }, h('option', { value: '' }, 'Todos os itens'), h('option', { value: 'dif' }, 'Só os que não bateram com o PDF'), h('option', { value: 'aj' }, 'Só com ajuste'));
    const tb = h('tbody');
    const secoes = { receita: 'Receitas operacionais', despesa: 'Despesas operacionais', resultado: 'Resultado', caixa: 'Caixa', cc: 'Conta corrente', aplic: 'Aplicações financeiras', empr: 'Empréstimos', estoque: 'Saldo de estoque', pagar_pessoal: 'Contas a pagar — pessoal', fornec: 'Contas a pagar — fornecedores', prov: 'Saldo de provisões', invest: 'Plano de investimento', rh: 'Gasto com pessoal', ensino: 'Ensino e pesquisa' };
    const ajPorChave = d.ajustes.filter((a) => a.ativo && a.chave).reduce((m, a) => { m[a.chave] = (m[a.chave] || 0) + Number(a.valor); return m; }, {});
    const sit = { ok: '✓', divergente: '≠', nao_lido: '?', nao_localizado: '?' };
    const desenhar = () => {
      const q = busca.value.trim().toLowerCase();
      let secao = null; const linhas = [];
      for (const it of ITENS) {
        const v = d.valores[it.chave];
        if (q && !it.rotulo.toLowerCase().includes(q)) continue;
        if (so.value === 'dif' && (!v || !v.situacao_pdf || v.situacao_pdf === 'ok')) continue;
        if (so.value === 'aj' && !ajPorChave[it.chave]) continue;
        if (it.secao !== secao) { secao = it.secao; linhas.push(h('tr', { class: 'secao' }, h('td', { colspan: 5 }, secoes[secao] || secao))); }
        const nivel = it.nivel || 1;
        const perc = ['rh.perc'].includes(it.chave) ? pct(v?.valor) : (it.chave === 'res.turnover' ? `${Number(v?.valor ?? 0).toFixed(2).replace('.', ',')}%` : null);
        linhas.push(h('tr', { class: `indent-${Math.min(nivel, 5)} ${it.codigo && nivel === 1 ? 'nivel-1' : ''}` },
          h('td', {}, it.rotulo.trim()),
          h('td', { class: 'num' }, perc || dinheiro(v?.valor === null || v?.valor === undefined ? null : Number(v.valor))),
          h('td', { class: 'num' }, v?.situacao_pdf && v.situacao_pdf !== 'ok' && v.valor_pdf !== null ? brl(Number(v.valor_pdf)) : ''),
          h('td', { class: 'num chip-sit', title: v?.situacao_pdf || '' , style: { color: v?.situacao_pdf === 'ok' ? 'var(--verde)' : 'var(--vermelho)' } }, v?.situacao_pdf ? sit[v.situacao_pdf] || '' : ''),
          h('td', { class: 'num' }, ajPorChave[it.chave] ? dinheiro(-ajPorChave[it.chave]) : '')));
      }
      tb.replaceChildren(...linhas);
    };
    busca.oninput = desenhar; so.onchange = desenhar; desenhar();
    return h('div', {}, h('div', { style: { display: 'flex', gap: '8px', marginBottom: '10px' } }, busca, so),
      h('div', { class: 'rolagem' }, h('table', { class: 'tabela' },
        h('thead', {}, h('tr', {}, h('th', {}, 'Rubrica'), h('th', { class: 'num' }, 'Valor declarado (Excel)'), h('th', { class: 'num' }, 'Valor lido no PDF (se diferente)'), h('th', { class: 'num', title: 'Conferência com o PDF' }, 'PDF'), h('th', { class: 'num' }, 'Ajuste da SES'))), tb)));
  }

  // ---------------- SALDOS E PROVISÕES
  function saldos() {
    const bloco = (titulo, linhas) => h('div', { class: 'cartao' }, h('h3', {}, titulo), h('table', { class: 'tabela' }, h('tbody', {},
      linhas.map(([k, rot]) => h('tr', {}, h('td', {}, rot), h('td', { class: 'num' }, dinheiro(valor(k))))))));
    return h('div', {},
      h('div', { class: 'grade c3' },
        bloco('Caixa', [['caixa.ini', 'Saldo inicial'], ['caixa.deb', 'Débitos'], ['caixa.cred', 'Créditos'], ['caixa.fim', 'Saldo final']]),
        bloco('Conta corrente', [['cc.ini', 'Saldo inicial'], ['cc.deb', 'Débitos'], ['cc.cred', 'Créditos'], ['cc.fim', 'Saldo final']]),
        bloco('Aplicações financeiras', [['aplic.ini', 'Saldo inicial'], ['aplic.resg', 'Resgates'], ['aplic.aplic', 'Aplicações'], ['aplic.rend', 'Rendimentos'], ['aplic.trib', 'Tributos'], ['aplic.fim', 'Saldo final']])),
      h('div', { class: 'grade c3' },
        bloco('Saldo de provisões (PCF)', [['prov.ini', 'Saldo inicial'], ['prov.mes', 'Provisão do mês (calculada pela PCF)'], ['prov.ferias', '(−) Férias'], ['prov.decimo', '(−) 13º salário'], ['prov.rescisoes', '(−) Rescisões'], ['prov.nao_acatada', 'Despesa não acatada'], ['prov.fim', 'Saldo final']]),
        bloco('Plano de investimento', [['invest.ant', 'Saldo anterior'], ['invest.receita', 'Receita autorizada'], ['invest.despesa', 'Despesa'], ['invest.fim', 'Saldo final']]),
        bloco('Contas a pagar e estoque', [['fornec.venc_mes', 'Vencidas no mês'], ['fornec.venc_ant', 'Vencidas em meses anteriores'], ['fornec.vencer_prox', 'A vencer no mês seguinte'], ['fornec.vencer_post', 'A vencer depois'], ['pagar.total', 'Total a pagar'], ['estoque.fim', 'Saldo de estoque']])),
      h('div', { class: 'cartao', style: { borderLeft: '4px solid var(--azul)' } }, h('h3', {}, 'Provisões — conciliação com os extratos'),
        h('p', {}, 'A provisão do mês acima é a calculada pela própria PCF (percentual sobre os ordenados do mês + turnover). O depósito da provisão corrente (25,19% da base, Portaria SES nº 091/2026) e o saldo da provisão futura (conta do FES) entram na Fase 2, com os extratos das três contas.')));
  }

  // ---------------- AJUSTES
  function ajustes() {
    const tipo = h('select', {}, Object.entries(ROTULO_AJUSTE).map(([k, t]) => h('option', { value: k }, t)));
    const rubrica = h('select', {}, h('option', { value: '' }, '— sem rubrica específica —'), ITENS.filter((i) => i.secao === 'despesa' || i.secao === 'receita').map((i) => h('option', { value: i.chave }, i.rotulo.trim())));
    const valorEl = h('input', { type: 'text', inputmode: 'decimal', placeholder: 'ex.: 15.000,00' });
    const just = h('textarea', { placeholder: 'Justificativa (obrigatória)' });
    const sei = h('input', { placeholder: 'Documento SEI (opcional)' });
    const incluir = async (e) => {
      e.preventDefault();
      const v = Number(String(valorEl.value).replace(/\./g, '').replace(',', '.'));
      if (Number.isNaN(v) || !valorEl.value.trim()) return aviso('Informe o valor do ajuste.', 'erro');
      try { await api.incluirAjuste({ pcf_id: id, tipo: tipo.value, chave: rubrica.value || null, valor: v, justificativa: just.value, sei: sei.value || null }); aviso('Ajuste incluído.', 'ok'); recarregar('ajustes'); } catch (er) { aviso(er.message, 'erro'); }
    };
    const ativos = d.ajustes.filter((a) => a.ativo);
    const totalNaoAc = ativos.filter((a) => a.tipo !== 'ajuste_receita').reduce((s, a) => s + Number(a.valor), 0);
    return h('div', {},
      h('div', { class: 'cartao' }, h('h3', {}, 'Ajustes registrados'),
        d.ajustes.length ? h('table', { class: 'tabela' }, h('thead', {}, h('tr', {}, ['Tipo', 'Rubrica', 'Valor', 'Justificativa', 'SEI', 'Registrado em', ''].map((t) => h('th', {}, t)))),
          h('tbody', {}, d.ajustes.map((a) => h('tr', { style: { opacity: a.ativo ? 1 : 0.5 } },
            h('td', {}, ROTULO_AJUSTE[a.tipo] || a.tipo, a.ativo ? '' : ' (desativado)'), h('td', {}, a.chave ? (ITENS.find((i) => i.chave === a.chave)?.rotulo.trim() || a.chave) : '—'),
            h('td', { class: 'num' }, dinheiro(Number(a.valor), false)), h('td', {}, a.justificativa), h('td', {}, a.sei || '—'), h('td', {}, dataHoraBr(a.criado_em)),
            h('td', {}, a.ativo && aberta && podeAnalisar() ? h('button', { class: 'pequeno perigo', onclick: async () => { if (await modal({ titulo: 'Desativar ajuste', corpo: h('p', {}, 'O ajuste deixa de contar no resultado apurado, mas continua registrado na auditoria.'), botoes: [{ texto: 'Cancelar', valor: false }, { texto: 'Desativar', valor: true, classe: 'primario' }] })) { try { await api.desativarAjuste(a.id); recarregar('ajustes'); } catch (er) { aviso(er.message, 'erro'); } } } }, 'Desativar') : null)))))
          : h('p', { class: 'mini' }, 'Nenhum ajuste.'),
        h('p', {}, h('strong', {}, 'Total de despesas não acatadas: '), dinheiro(totalNaoAc, false), ' · ', h('strong', {}, 'Resultado apurado: '), dinheiro(r?.resultado_apurado))),
      aberta && podeAnalisar() ? h('form', { class: 'cartao', onsubmit: incluir }, h('h3', {}, 'Incluir ajuste'),
        h('div', { class: 'linha-campos' }, h('div', { class: 'campo' }, h('label', {}, 'Tipo'), tipo), h('div', { class: 'campo' }, h('label', {}, 'Rubrica afetada'), rubrica), h('div', { class: 'campo' }, h('label', {}, 'Valor (R$)'), valorEl), h('div', { class: 'campo' }, h('label', {}, 'Documento SEI'), sei)),
        h('div', { class: 'campo' }, h('label', {}, 'Justificativa'), just),
        h('p', { class: 'ajuda' }, 'Glosas e despesas não acatadas: informe o valor positivo (ele reduz a despesa aceita). Ajuste de receita: use sinal negativo para reduzir a receita.'),
        h('button', { class: 'primario', type: 'submit' }, 'Incluir ajuste')) : h('p', { class: 'mini' }, 'PCF publicada ou substituída: ajustes travados.'));
  }

  // ---------------- PARECER
  function parecer() {
    const texto = h('textarea', { style: { minHeight: '420px', fontFamily: 'inherit' } }, pcf.parecer_texto || gerarMinuta(d));
    const salvar = async () => { try { await api.atualizarPcf(id, { parecer_texto: texto.value }); pcf.parecer_texto = texto.value; aviso('Parecer salvo.', 'ok'); } catch (e) { aviso(e.message, 'erro'); } };
    return h('div', { class: 'cartao' },
      h('div', { style: { display: 'flex', gap: '8px', marginBottom: '10px', flexWrap: 'wrap' } },
        podeAnalisar() && aberta ? h('button', { class: 'primario', onclick: salvar }, 'Salvar parecer') : null,
        h('button', { onclick: async () => { await navigator.clipboard.writeText(texto.value); aviso('Texto copiado. Cole no documento do SEI.', 'ok'); } }, 'Copiar para o SEI'),
        podeAnalisar() && aberta ? h('button', { onclick: () => { texto.value = gerarMinuta(d); } }, 'Gerar minuta de novo') : null),
      h('p', { class: 'ajuda' }, 'Minuta gerada a partir da conferência, dos alertas confirmados e dos ajustes. Revise antes de levar ao SEI.'),
      texto);
  }

  // ---------------- HISTÓRICO
  function historico() {
    return h('div', { class: 'cartao' }, d.eventos.length ? h('table', { class: 'tabela' }, h('thead', {}, h('tr', {}, h('th', {}, 'Quando'), h('th', {}, 'O quê'), h('th', {}, 'Quem'))),
      h('tbody', {}, d.eventos.map((e) => h('tr', {}, h('td', {}, dataHoraBr(e.em)), h('td', {}, e.descricao), h('td', {}, e.por_nome || '—'))))) : h('div', { class: 'vazio' }, 'Sem eventos.'));
  }

  desenharAba();
}

/** Minuta do parecer de análise financeira (texto para o SEI). */
export function gerarMinuta(d) {
  const { pcf, unidade, resultado: r } = d;
  const conf = pcf.conferencia || {};
  const conf1 = d.alertas.filter((a) => a.status === 'confirmado');
  const abertos = d.alertas.filter((a) => a.status === 'aberto');
  const desc = d.alertas.filter((a) => a.status === 'descartado');
  const aj = d.ajustes.filter((a) => a.ativo);
  const linhas = [];
  linhas.push(`ANÁLISE DA PRESTAÇÃO DE CONTAS FINANCEIRA — COMPETÊNCIA ${competenciaTexto(pcf.competencia).toUpperCase()}`);
  linhas.push(`Unidade: ${unidade.nome}${unidade.sigla ? ` (${unidade.sigla})` : ''} · Contrato de Gestão nº ${unidade.contrato_numero || '—'} · OSS: ${unidade.oss_nome || unidade.oss_sigla || '—'}`);
  linhas.push('');
  linhas.push('1. Documentação');
  linhas.push(`A PCF foi anexada pela OSS no SIPEF${pcf.data_entrega ? ` em ${dataBr(pcf.data_entrega)}` : ''} e conferida por esta Gerência${pcf.data_conferencia_sipef ? ` em ${dataBr(pcf.data_conferencia_sipef)}` : ''}, nos formatos Excel e PDF (versão ${pcf.versao}).`);
  const sig = pcf.certificado?.signatarios || [];
  linhas.push(sig.length ? `O PDF contém certificado de assinatura eletrônica, assinado por: ${sig.map((s) => s.nome).join('; ')}.` : 'O PDF não contém certificado de assinatura eletrônica.');
  if (conf.total) linhas.push(`Na conferência entre o Excel e o PDF, ${conf.contagem?.ok || 0} de ${conf.total} itens apresentaram valores idênticos.`);
  linhas.push('');
  linhas.push('2. Resultado declarado pela OSS');
  linhas.push(`Receita total: ${brl(r?.receita)}. Despesa operacional antes das provisões: ${brl(r?.despesa_antes)}. Despesa após as provisões: ${brl(r?.despesa_apos)}.`);
  linhas.push(`Resultado antes das provisões: ${brl(r?.resultado_antes)} (${Number(r?.resultado_antes) >= 0 ? 'superávit' : 'déficit'}). Resultado após as provisões: ${brl(r?.resultado_apos)} (${Number(r?.resultado_apos) >= 0 ? 'superávit' : 'déficit'}).`);
  if (r?.execucao_financeira) linhas.push(`Execução financeira (despesa após provisões sobre os repasses): ${pct(r.execucao_financeira)}.`);
  linhas.push('');
  linhas.push('3. Apontamentos');
  if (conf1.length) conf1.forEach((a, i) => linhas.push(`3.${i + 1}. ${a.titulo}: ${a.detalhe}${a.justificativa ? ` ${a.justificativa}` : ''}`));
  else linhas.push('Não houve apontamentos confirmados na análise.');
  if (abertos.length) linhas.push(`(Há ${abertos.length} alerta(s) ainda sem decisão do analista.)`);
  if (desc.length) linhas.push(`Foram verificados e afastados ${desc.length} alerta(s), com justificativa registrada no sistema.`);
  linhas.push('');
  linhas.push('4. Ajustes da análise');
  if (aj.length) {
    aj.forEach((a, i) => linhas.push(`4.${i + 1}. ${ROTULO_AJUSTE[a.tipo] || a.tipo}: ${brl(Number(a.valor))}${a.sei ? ` (SEI ${a.sei})` : ''} — ${a.justificativa}`));
    linhas.push(`Total de despesas não acatadas: ${brl(r?.despesas_nao_acatadas)}. Resultado apurado após os ajustes: ${brl(r?.resultado_apurado)}.`);
  } else linhas.push('Não houve ajustes nos valores declarados.');
  linhas.push('');
  linhas.push('5. Conclusão');
  linhas.push('[Completar com a conclusão do analista.]');
  return linhas.join('\n');
}
