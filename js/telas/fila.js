// Minha fila: PCFs em andamento, por prioridade.
import { api } from '../api.js';
import { h, etiquetaStatus, competenciaTexto, dataBr } from '../ui.js';
import { estado, ir, podeAnalisar } from '../app.js';

export async function render(el) {
  const soMinhas = h('input', { type: 'checkbox', style: { width: 'auto' }, checked: estado.usuario.perfil === 'analista' });
  const situacao = h('select', { style: { width: 'auto' } },
    h('option', { value: 'aberta' }, 'Em andamento'), h('option', { value: 'em_analise' }, 'Em análise'),
    h('option', { value: 'pendencia_oss' }, 'Pendência com a OSS'), h('option', { value: 'parecer' }, 'Em parecer'), h('option', { value: 'publicada' }, 'Publicadas'));
  const corpo = h('div', { class: 'cartao' });
  el.append(
    h('div', { class: 'cabecalho-tela' },
      h('div', {}, h('h1', {}, 'Minha fila'), h('p', { class: 'sub' }, 'PCFs em andamento, das mais urgentes para as menos urgentes')),
      h('div', { class: 'acoes' }, situacao, h('label', { style: { display: 'flex', gap: '6px', alignItems: 'center', margin: 0 } }, soMinhas, 'Só as minhas'),
        podeAnalisar() ? h('button', { class: 'primario', onclick: () => ir('/nova') }, '+ Registrar PCF') : null)),
    corpo);

  const ano = new Date().getFullYear();
  const linhas = [...await api.painel(ano), ...await api.painel(ano - 1)];
  function desenhar() {
    const filtro = situacao.value;
    const lista = linhas
      .filter((l) => (filtro === 'aberta' ? ['em_analise', 'pendencia_oss', 'parecer'].includes(l.status) : l.status === filtro))
      .filter((l) => !soMinhas.checked || l.analista_id === estado.usuario.id || !l.analista_id)
      .sort((a, b) => (b.bloqueantes_abertos - a.bloqueantes_abertos) || String(a.competencia).localeCompare(String(b.competencia)) || (b.alertas_abertos - a.alertas_abertos));
    corpo.replaceChildren(lista.length ? h('table', { class: 'tabela' },
      h('thead', {}, h('tr', {}, ['Unidade', 'OSS', 'Competência', 'Versão', 'Situação', 'Alertas em aberto', 'Entregue no SIPEF', 'Conferida no SIPEF', 'Analista'].map((t) => h('th', {}, t)))),
      h('tbody', {}, lista.map((l) => h('tr', { class: 'clicavel', onclick: () => ir(`/pcf/${l.pcf_id}`) },
        h('td', {}, h('strong', {}, l.unidade_sigla || l.unidade_nome)), h('td', {}, l.oss_sigla || '—'), h('td', {}, competenciaTexto(l.competencia)),
        h('td', {}, `v${l.versao}`), h('td', {}, etiquetaStatus(l.status)),
        h('td', {}, l.bloqueantes_abertos ? h('span', { class: 'etiqueta bloqueante' }, `${l.bloqueantes_abertos} bloqueante(s)`) : null, ' ',
          l.atencao_abertos ? h('span', { class: 'etiqueta atencao' }, `${l.atencao_abertos} atenção`) : null,
          !l.alertas_abertos ? h('span', { class: 'etiqueta ok' }, 'nenhum') : null),
        h('td', {}, dataBr(l.data_entrega)), h('td', {}, dataBr(l.data_conferencia_sipef)), h('td', {}, l.analista_nome || '—')))))
      : h('div', { class: 'vazio' }, 'Nada por aqui. ', podeAnalisar() ? h('a', { href: '#/nova' }, 'Registrar uma PCF') : ''));
  }
  situacao.onchange = desenhar; soMinhas.onchange = desenhar;
  desenhar();
}
