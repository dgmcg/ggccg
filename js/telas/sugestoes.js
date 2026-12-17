// Sugestões: qualquer usuário conta o que pode melhorar no sistema (com anexos);
// o administrador (desenvolvedor) recebe por e-mail, acompanha e responde aqui.
import { api, TIPOS_ANEXO, LIMITE_ANEXO, MAX_ANEXOS, extensao } from '../api.js';
import { h, aviso, modal, dataHoraBr } from '../ui.js';
import { DADOS_LOCAIS, MODO_TREINO } from '../modo.js';
import { estado, atualizarContadorSugestoes } from '../app.js';

export const ROTULO_CATEGORIA = { melhoria: 'Melhoria', erro: 'Algo não funciona', nova_funcao: 'Nova funcionalidade', outro: 'Outro assunto' };
const ICONE_CATEGORIA = { melhoria: '💡', erro: '⚠️', nova_funcao: '✚', outro: '💬' };
const AJUDA_CATEGORIA = {
  melhoria: 'Algo que já existe e pode ficar mais fácil, mais rápido ou mais claro.',
  erro: 'Um botão, cálculo ou tela que não faz o que deveria.',
  nova_funcao: 'Algo que o sistema ainda não faz e ajudaria o seu trabalho.',
  outro: 'Dúvida, elogio ou qualquer outro assunto sobre o sistema.',
};
const MODELO_DESCRICAO = {
  melhoria: 'O que pode ficar melhor? Como você imagina que deveria funcionar? Em que isso ajuda no seu trabalho?',
  erro: 'O que você estava fazendo, o que esperava que acontecesse e o que aconteceu. Se apareceu mensagem de erro, copie aqui ou anexe um print da tela.',
  nova_funcao: 'O que o sistema ainda não faz e deveria fazer? Para que serviria? Quem usaria?',
  outro: 'Escreva aqui.',
};
export const ROTULO_SITUACAO = { nova: 'Nova', em_analise: 'Em análise', planejada: 'Planejada', implementada: 'Implementada', recusada: 'Não será feita' };
const TELAS = ['Painel', 'Minha fila', 'Registrar PCF', 'Análise da PCF', 'Ficha da unidade', 'Cadastros e regras', 'Entrada e senha', 'Sugestões', 'Sistema como um todo', 'Outra'];

const ehAdmin = () => estado.usuario?.perfil === 'admin';
const etiquetaSituacao = (s) => h('span', { class: `etiqueta sg-${s}` }, ROTULO_SITUACAO[s] || s);
const tamanho = (n) => (n >= 1048576 ? `${(n / 1048576).toFixed(1).replace('.', ',')} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
const iconeArquivo = (nome) => ({ pdf: '📄', doc: '📝', docx: '📝', xls: '📊', xlsx: '📊' }[extensao(nome)] || '🖼️');

export async function render(el, [aba, id]) {
  const admin = ehAdmin();
  const abas = admin ? [['todas', 'Recebidas'], ['nova', 'Enviar sugestão']] : [['nova', 'Nova sugestão'], ['minhas', 'Minhas sugestões']];
  if (aba === 'ver') aba = admin ? 'todas' : 'minhas';
  if (!abas.some(([k]) => k === aba)) aba = abas[0][0];
  const novas = admin ? await api.contarSugestoesNovas().catch(() => 0) : 0;
  el.append(
    h('div', { class: 'cabecalho-tela' }, h('div', {},
      h('h1', {}, 'Sugestões'),
      h('p', { class: 'sub' }, admin ? 'Sugestões de melhoria enviadas pelos usuários do sistema' : 'Ajude a melhorar o sistema: conte o que pode ficar melhor, o que não funciona ou o que falta'))),
    h('div', { class: 'abas' }, abas.map(([k, t]) => h('button', { class: k === aba ? 'ativa' : '', onclick: () => { location.hash = `#/sugestoes/${k}`; } },
      t, k === 'todas' && novas ? h('span', { class: 'cont' }, novas) : null))));
  const corpo = h('div'); el.append(corpo);
  if (aba === 'nova') return formulario(corpo);
  return lista(corpo, id);
}

// ---------------------------------------------------------------- nova sugestão
function formulario(el) {
  let categoria = '';
  const arquivos = [];
  const msg = h('div', { class: 'ajuda', role: 'status' });

  const chips = h('div', { class: 'sg-tipos', role: 'radiogroup', 'aria-label': 'Tipo de sugestão' },
    Object.keys(ROTULO_CATEGORIA).map((k) => h('button', { type: 'button', class: 'sg-tipo', role: 'radio', 'aria-checked': 'false', 'data-k': k, onclick: () => escolher(k) },
      h('span', { class: 'ic' }, ICONE_CATEGORIA[k]), h('strong', {}, ROTULO_CATEGORIA[k]), h('small', {}, AJUDA_CATEGORIA[k]))));
  const tela = h('select', {}, h('option', { value: '' }, '— escolha, se souber —'), TELAS.map((t) => h('option', { value: t }, t)));
  const titulo = h('input', { maxlength: 150, placeholder: 'Ex.: Mostrar o total de ajustes na ficha da unidade' });
  const contTitulo = h('span', { class: 'mini' }, '0/150');
  titulo.oninput = () => { contTitulo.textContent = `${titulo.value.length}/150`; };
  const descricao = h('textarea', { rows: 7, maxlength: 10000, placeholder: 'Escolha o tipo acima e escreva aqui.' });
  const entrada = h('input', { type: 'file', multiple: true, class: 'oculto', accept: Object.keys(TIPOS_ANEXO).map((x) => `.${x}`).join(',') });
  const listaAnexos = h('div', { class: 'sg-anexos' });
  const zona = h('div', { class: 'zona', tabindex: '0', role: 'button', onclick: () => entrada.click(), onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); entrada.click(); } } },
    h('div', { class: 'ic' }, '📎'),
    h('div', {}, h('strong', {}, 'Clique para escolher'), ', arraste os arquivos para cá ou cole um print da tela (Ctrl+V)'),
    h('div', { class: 'mini' }, `Imagem, PDF, Word ou Excel · até ${MAX_ANEXOS} arquivos · até 10 MB cada`));
  const enviar = h('button', { class: 'primario', type: 'submit' }, 'Enviar sugestão');

  function escolher(k) {
    categoria = k;
    chips.querySelectorAll('.sg-tipo').forEach((b) => { const sim = b.dataset.k === k; b.classList.toggle('ativo', sim); b.setAttribute('aria-checked', String(sim)); });
    descricao.placeholder = MODELO_DESCRICAO[k];
  }
  function incluir(lista) {
    const recusados = [];
    for (const f of lista) {
      const ext = extensao(f.name);
      if (!TIPOS_ANEXO[ext]) { recusados.push(`"${f.name}": tipo não aceito`); continue; }
      if (f.size > LIMITE_ANEXO) { recusados.push(`"${f.name}": ${tamanho(f.size)}, acima de 10 MB`); continue; }
      if (f.size === 0) { recusados.push(`"${f.name}": arquivo vazio`); continue; }
      if (arquivos.length >= MAX_ANEXOS) { recusados.push(`limite de ${MAX_ANEXOS} anexos atingido`); break; }
      if (arquivos.some((a) => a.name === f.name && a.size === f.size)) continue;
      arquivos.push(f);
    }
    if (recusados.length) aviso(`Não incluído: ${recusados.join('; ')}. Use imagem, PDF, Word ou Excel de até 10 MB.`, 'erro');
    desenharAnexos();
    return recusados.length === 0;
  }
  function desenharAnexos() {
    listaAnexos.replaceChildren(...arquivos.map((f, i) => h('div', { class: 'sg-anexo' },
      f.type.startsWith('image/') ? h('img', { src: URL.createObjectURL(f), alt: '' }) : h('span', { class: 'ic' }, iconeArquivo(f.name)),
      h('div', { class: 'nome' }, f.name, h('div', { class: 'mini' }, tamanho(f.size))),
      h('button', { type: 'button', class: 'pequeno', title: 'Tirar este anexo', 'aria-label': `Tirar ${f.name}`, onclick: () => { arquivos.splice(i, 1); desenharAnexos(); } }, '✕'))));
  }
  entrada.onchange = () => { incluir([...entrada.files]); entrada.value = ''; };
  zona.addEventListener('dragover', (e) => { e.preventDefault(); zona.classList.add('sobre'); });
  zona.addEventListener('dragleave', () => zona.classList.remove('sobre'));
  zona.addEventListener('drop', (e) => { e.preventDefault(); zona.classList.remove('sobre'); incluir([...e.dataTransfer.files]); });
  // Print da tela colado com Ctrl+V vira anexo (vale enquanto esta tela estiver aberta).
  let colados = 0;
  const colar = (e) => {
    if (!document.body.contains(zona)) { document.removeEventListener('paste', colar); return; }
    const imagens = [...(e.clipboardData?.files || [])].filter((f) => f.type.startsWith('image/'));
    if (!imagens.length) return;
    e.preventDefault();
    const ok = incluir(imagens.map((f) => new File([f], `print-da-tela-${++colados}.${f.type.split('/')[1] === 'jpeg' ? 'jpg' : f.type.split('/')[1] || 'png'}`, { type: f.type })));
    if (ok) aviso('Print da tela incluído nos anexos.', 'ok');
  };
  document.addEventListener('paste', colar);

  async function salvar(ev) {
    ev.preventDefault();
    if (!categoria) { msg.textContent = 'Escolha o tipo da sugestão.'; chips.querySelector('button').focus(); return; }
    if (titulo.value.trim().length < 5) { msg.textContent = 'Escreva um título com pelo menos 5 caracteres.'; titulo.focus(); return; }
    if (descricao.value.trim().length < 10) { msg.textContent = 'Descreva a sugestão com pelo menos 10 caracteres.'; descricao.focus(); return; }
    enviar.disabled = true;
    try {
      const r = await api.enviarSugestao({ categoria, tela: tela.value || null, titulo: titulo.value.trim(), descricao: descricao.value.trim() }, arquivos, (t) => { msg.textContent = t; });
      document.removeEventListener('paste', colar);
      atualizarContadorSugestoes();
      el.replaceChildren(h('div', { class: 'cartao sg-ok' },
        h('div', { class: 'selo-ok' }, '✓'),
        h('h2', {}, `Sugestão nº ${r.numero} registrada. Obrigado!`),
        DADOS_LOCAIS ? h('p', {}, r.email.motivo, ' A sugestão ficou só neste navegador.')
          : r.email.enviado ? h('p', {}, 'O desenvolvedor recebeu a sua sugestão por e-mail. Acompanhe a situação e a resposta em "Minhas sugestões".')
            : h('p', {}, 'Ela já está no sistema para o desenvolvedor. Acompanhe a situação e a resposta em "Minhas sugestões".'),
        ehAdmin() && !r.email.enviado && !DADOS_LOCAIS ? h('p', { class: 'mini' }, `E-mail não enviado: ${r.email.motivo}`) : null,
        h('div', { style: { display: 'flex', gap: '8px', justifyContent: 'center', flexWrap: 'wrap' } },
          h('button', { onclick: () => { el.replaceChildren(); formulario(el); } }, 'Enviar outra sugestão'),
          h('button', { class: 'primario', onclick: () => { location.hash = `#/sugestoes/${ehAdmin() ? 'todas' : 'minhas'}`; } }, ehAdmin() ? 'Ver as sugestões recebidas' : 'Ver minhas sugestões'))));
    } catch (e) {
      msg.textContent = '';
      aviso(e.message, 'erro');
      enviar.disabled = false;
    }
  }

  el.append(h('form', { class: 'cartao sg-form', onsubmit: salvar },
    MODO_TREINO ? h('div', { class: 'sg-nota' }, 'No modo treinamento, a sugestão fica só neste navegador e não chega ao desenvolvedor. Para enviar de verdade, volte ao sistema oficial.') : null,
    h('div', { class: 'campo' }, h('label', {}, '1. Que tipo de sugestão é esta?'), chips),
    h('div', { class: 'linha-campos' },
      h('div', { class: 'campo' }, h('label', {}, '2. Em que parte do sistema?'), tela),
      h('div', { class: 'campo', style: { gridColumn: 'span 2' } }, h('label', { style: { display: 'flex', justifyContent: 'space-between' } }, h('span', {}, '3. Título (um resumo em uma frase)'), contTitulo), titulo)),
    h('div', { class: 'campo' }, h('label', {}, '4. Descreva com detalhes'), descricao),
    h('div', { class: 'campo' }, h('label', {}, '5. Anexos (opcional)'), zona, entrada, listaAnexos),
    h('div', { class: 'sg-rodape' }, msg, enviar)));
}

// ---------------------------------------------------------------- lista e detalhe
async function lista(el, abrirId) {
  const admin = ehAdmin();
  const todas = await api.sugestoes();
  const situacao = h('select', { style: { width: 'auto' } }, h('option', { value: '' }, 'Todas as situações'),
    Object.entries(ROTULO_SITUACAO).map(([k, t]) => h('option', { value: k }, t)));
  const categoria = h('select', { style: { width: 'auto' } }, h('option', { value: '' }, 'Todos os tipos'),
    Object.entries(ROTULO_CATEGORIA).map(([k, t]) => h('option', { value: k }, t)));
  const busca = h('input', { type: 'search', placeholder: 'Procurar no título, na descrição ou no autor', style: { maxWidth: '340px' } });
  const tabela = h('div');
  el.append(h('div', { class: 'cartao' },
    todas.length ? h('div', { class: 'sg-filtros' }, situacao, categoria, busca) : null,
    tabela));

  function desenhar() {
    const q = busca.value.trim().toLowerCase();
    const linhas = todas.filter((s) => (!situacao.value || s.status === situacao.value) && (!categoria.value || s.categoria === categoria.value)
      && (!q || [s.titulo, s.descricao, s.autor_nome, s.autor_email, String(s.numero)].join(' ').toLowerCase().includes(q)));
    if (!todas.length) {
      tabela.replaceChildren(h('div', { class: 'vazio' }, admin ? 'Nenhuma sugestão recebida ainda.' : 'Você ainda não enviou sugestões. ',
        admin ? null : h('a', { href: '#/sugestoes/nova' }, 'Enviar a primeira')));
      return;
    }
    tabela.replaceChildren(linhas.length ? h('div', { class: 'rolagem' }, h('table', { class: 'tabela' },
      h('thead', {}, h('tr', {}, ['Nº', 'Enviada em', 'Tipo', 'Título', 'Tela', ...(admin ? ['Enviada por', 'E-mail'] : []), 'Situação'].map((t) => h('th', {}, t)))),
      h('tbody', {}, linhas.map((s) => h('tr', { class: `clicavel${s.status === 'nova' && admin ? ' sg-nova' : ''}`, onclick: () => detalhe(s) },
        h('td', {}, s.numero), h('td', { style: { whiteSpace: 'nowrap' } }, dataHoraBr(s.criado_em)),
        h('td', { style: { whiteSpace: 'nowrap' } }, `${ICONE_CATEGORIA[s.categoria] || ''} ${ROTULO_CATEGORIA[s.categoria] || s.categoria}`),
        h('td', {}, h('strong', {}, s.titulo), s.anexos?.length ? h('span', { class: 'mini', title: 'Anexos' }, `  📎 ${s.anexos.length}`) : null,
          s.resposta ? h('div', { class: 'mini' }, '↳ respondida') : null),
        h('td', {}, s.tela || '—'),
        admin ? h('td', {}, s.autor_nome || '—', h('div', { class: 'mini' }, s.autor_email || '')) : null,
        admin ? h('td', {}, DADOS_LOCAIS ? h('span', { class: 'mini' }, '—') : s.email_enviado_em ? h('span', { class: 'etiqueta ok', title: dataHoraBr(s.email_enviado_em) }, 'enviado')
          : h('span', { class: 'etiqueta atencao', title: s.email_erro || '' }, 'não enviado')) : null,
        h('td', {}, etiquetaSituacao(s.status)))))))
      : h('div', { class: 'vazio' }, 'Nenhuma sugestão com estes filtros.'));
  }
  [situacao, categoria].forEach((x) => { x.onchange = desenhar; });
  busca.oninput = desenhar;
  desenhar();

  async function detalhe(s) {
    const anexos = (s.anexos || []).map((a) => h('button', { type: 'button', class: 'pequeno', title: 'Baixar o anexo', onclick: async () => {
      try { window.open(await api.abrirAnexo(a), '_blank', 'noopener'); } catch (e) { aviso(e.message, 'erro'); }
    } }, `${iconeArquivo(a.nome)} ${a.nome}`, h('span', { class: 'mini' }, ` · ${tamanho(a.tamanho || 0)}`)));
    const novaSituacao = h('select', {}, Object.entries(ROTULO_SITUACAO).map(([k, t]) => h('option', { value: k, selected: k === s.status }, t)));
    const resposta = h('textarea', { rows: 4, placeholder: 'Opcional. Quem enviou vê esta resposta em "Minhas sugestões".' }, s.resposta || '');
    const situacaoEmail = h('span', { class: 'mini' }, s.email_enviado_em ? `E-mail enviado em ${dataHoraBr(s.email_enviado_em)}.` : `E-mail não enviado${s.email_erro ? `: ${s.email_erro}` : '.'}`);
    const reenviar = h('button', { type: 'button', class: 'pequeno', onclick: async () => {
      reenviar.disabled = true;
      try {
        const r = await api.reenviarEmailSugestao(s.id);
        if (r.enviado) { s.email_enviado_em = new Date().toISOString(); s.email_erro = null; situacaoEmail.textContent = 'E-mail enviado agora.'; aviso('E-mail enviado.', 'ok'); } else { s.email_erro = r.motivo; situacaoEmail.textContent = `E-mail não enviado: ${r.motivo}`; aviso(r.motivo, 'erro'); }
        desenhar();
      } catch (e) { aviso(e.message, 'erro'); }
      reenviar.disabled = false;
    } }, s.email_enviado_em ? 'Reenviar e-mail' : 'Tentar enviar de novo');

    const corpo = h('div', { class: 'sg-detalhe' },
      h('dl', { class: 'lista-def' },
        h('dt', {}, 'Tipo'), h('dd', {}, `${ICONE_CATEGORIA[s.categoria] || ''} ${ROTULO_CATEGORIA[s.categoria] || s.categoria}`),
        h('dt', {}, 'Tela'), h('dd', {}, s.tela || 'Não informada'),
        admin ? [h('dt', {}, 'Enviada por'), h('dd', {}, `${s.autor_nome || '—'} · ${s.autor_email || ''}`, s.autor_perfil ? h('span', { class: 'mini' }, ` (${s.autor_perfil})`) : null)] : null,
        h('dt', {}, 'Enviada em'), h('dd', {}, dataHoraBr(s.criado_em)),
        h('dt', {}, 'Situação'), h('dd', {}, etiquetaSituacao(s.status))),
      h('div', { class: 'sg-texto' }, s.descricao),
      anexos.length ? h('div', { class: 'campo' }, h('label', {}, 'Anexos'), h('div', { class: 'sg-botoes-anexo' }, anexos)) : null,
      !admin && s.resposta ? h('div', { class: 'sg-resposta' }, h('strong', {}, 'Resposta do desenvolvedor'), s.respondido_em ? h('span', { class: 'mini' }, ` · ${dataHoraBr(s.respondido_em)}`) : null, h('div', {}, s.resposta)) : null,
      admin ? h('div', { class: 'sg-gestao' },
        h('div', { class: 'linha-campos' }, h('div', { class: 'campo' }, h('label', {}, 'Mudar a situação para'), novaSituacao)),
        h('div', { class: 'campo' }, h('label', {}, 'Resposta para quem enviou'), resposta),
        DADOS_LOCAIS ? null : h('div', { style: { display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' } }, situacaoEmail, reenviar)) : null);

    const r = await modal({ titulo: `Sugestão nº ${s.numero} · ${s.titulo}`, corpo,
      botoes: admin ? [{ texto: 'Excluir', valor: 'excluir', classe: 'perigo' }, { texto: 'Fechar', valor: null }, { texto: 'Salvar', valor: 'salvar', classe: 'primario' }] : [{ texto: 'Fechar', valor: null }] });
    if (r === 'salvar') {
      const campos = { status: novaSituacao.value, resposta: resposta.value.trim() || null };
      if (campos.status === s.status && campos.resposta === (s.resposta || null)) return;
      try { await api.responderSugestao(s.id, campos); Object.assign(s, campos, { respondido_em: new Date().toISOString() }); aviso('Sugestão atualizada.', 'ok'); desenhar(); atualizarContadorSugestoes(); } catch (e) { aviso(e.message, 'erro'); }
    }
    if (r === 'excluir') {
      const ok = await modal({ titulo: `Excluir a sugestão nº ${s.numero}?`, corpo: h('p', {}, 'A sugestão e os anexos serão apagados de vez. Use só para envio repetido, teste ou engano.'),
        botoes: [{ texto: 'Cancelar', valor: false }, { texto: 'Excluir de vez', valor: true, classe: 'perigo' }] });
      if (!ok) return;
      try { await api.excluirSugestao(s); todas.splice(todas.indexOf(s), 1); aviso('Sugestão excluída.', 'ok'); desenhar(); atualizarContadorSugestoes(); } catch (e) { aviso(e.message, 'erro'); }
    }
  }

  if (abrirId) {
    const s = todas.find((x) => x.id === abrirId);
    if (s) detalhe(s); else aviso('Sugestão não encontrada (ou sem permissão para vê-la).', 'erro');
  }
}
