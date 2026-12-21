// Inicialização, login, moldura e navegação entre telas.
import { api } from './api.js';
import { CONFIG } from './config.js';
import { MODO_DEMO, MODO_TREINO, DADOS_LOCAIS, alternarTreino } from './modo.js';
import { h, limpar, aviso, modal } from './ui.js';

const TELAS = {
  painel: () => import('./telas/painel.js'),
  fila: () => import('./telas/fila.js'),
  nova: () => import('./telas/nova-pcf.js'),
  pcf: () => import('./telas/pcf.js'),
  unidade: () => import('./telas/unidade.js'),
  cadastros: () => import('./telas/cadastros.js'),
  sugestoes: () => import('./telas/sugestoes.js'),
  atividades: () => import('./telas/atividades.js'),
};

export const estado = { usuario: null };
export const ehGestao = () => ['admin', 'gestora'].includes(estado.usuario?.perfil);
export const podeAnalisar = () => ['admin', 'gestora', 'analista'].includes(estado.usuario?.perfil);
export const ir = (rota) => { location.hash = rota; };

const raiz = document.getElementById('app');

async function iniciar() {
  try {
    estado.usuario = await api.sessao();
  } catch (e) { estado.usuario = null; aviso(e.message, 'erro'); }
  if (estado.usuario && window.__definirSenha) return telaDefinirSenha();
  if (estado.usuario && estado.usuario.ativo === false) { await api.sair(); estado.usuario = null; }
  if (!estado.usuario) return telaLogin();
  montarMoldura();
  api.marcarAcesso();   // primeiro uso do dia entra no registro de atividades
  window.addEventListener('hashchange', rotear);
  rotear();
}

function telaLogin() {
  limpar(raiz);
  const email = h('input', { type: 'email', autocomplete: 'username', placeholder: 'seu.email@saude.pe.gov.br' });
  const senha = h('input', { type: 'password', autocomplete: 'current-password' });
  const msg = h('div', { class: 'ajuda' });
  const entrar = async (ev) => {
    ev?.preventDefault();
    msg.textContent = 'Entrando…';
    try {
      estado.usuario = await api.entrar(email.value.trim(), senha.value);
      if (!estado.usuario) { msg.textContent = 'Usuário sem perfil no sistema. Fale com o administrador.'; return; }
      if (estado.usuario.ativo === false) { msg.textContent = 'Seu acesso ainda não foi liberado. Peça à gestora ou ao administrador para ativá-lo.'; await api.sair(); return; }
      if (!/^#\/[a-z]/.test(location.hash)) location.hash = '#/painel';   // quem veio por um link (ex.: e-mail de sugestão) cai na tela certa
      location.reload();
    } catch (e) { msg.textContent = e.message; }
  };
  const esqueci = async () => {
    if (!email.value.trim()) { msg.textContent = 'Digite o seu e-mail e clique de novo em "Esqueci a senha".'; return; }
    try { await api.redefinirSenha(email.value.trim()); msg.textContent = 'Enviamos um link de redefinição para o seu e-mail.'; } catch (e) { msg.textContent = e.message; }
  };
  raiz.append(h('div', { class: 'tela-login' },
    h('form', { class: 'caixa', onsubmit: entrar },
      h('div', { style: { fontSize: '12px', color: 'var(--tinta-3)', fontWeight: 600, letterSpacing: '.5px' } }, 'SES-PE · DGMCG · ', CONFIG.SIGLA),
      h('h1', {}, CONFIG.NOME_SISTEMA),
      h('div', { class: 'faixa' }),
      h('div', { class: 'campo' }, h('label', {}, 'E-mail'), email),
      h('div', { class: 'campo' }, h('label', {}, 'Senha'), senha),
      h('button', { class: 'primario', type: 'submit', style: { width: '100%', justifyContent: 'center' } }, 'Entrar'),
      h('div', { style: { marginTop: '10px', display: 'flex', justifyContent: 'space-between' } },
        h('a', { href: '#', onclick: (e) => { e.preventDefault(); esqueci(); } }, 'Esqueci a senha'),
        h('a', { href: '#', title: 'Pratique o uso do sistema sem gravar nada no banco oficial', onclick: (e) => { e.preventDefault(); alternarTreino(true); } }, 'Entrar no modo treinamento')),
      msg)));
  email.focus();
}

// Quem chega por um link de convite ou de "Esqueci a senha" escolhe a senha aqui.
function telaDefinirSenha() {
  limpar(raiz);
  const s1 = h('input', { type: 'password', autocomplete: 'new-password' });
  const s2 = h('input', { type: 'password', autocomplete: 'new-password' });
  const msg = h('div', { class: 'ajuda' });
  const salvar = async (ev) => {
    ev.preventDefault();
    if (s1.value.length < 8) { msg.textContent = 'Use pelo menos 8 caracteres.'; return; }
    if (s1.value !== s2.value) { msg.textContent = 'As duas senhas não são iguais.'; return; }
    msg.textContent = 'Salvando…';
    try {
      await api.definirSenha(s1.value);
      window.__definirSenha = false;
      msg.textContent = 'Senha definida.';
      location.hash = '#/painel'; location.reload();
    } catch (e) { msg.textContent = e.message; }
  };
  raiz.append(h('div', { class: 'tela-login' },
    h('form', { class: 'caixa', onsubmit: salvar },
      h('div', { style: { fontSize: '12px', color: 'var(--tinta-3)', fontWeight: 600, letterSpacing: '.5px' } }, 'SES-PE · DGMCG · ', CONFIG.SIGLA),
      h('h1', {}, 'Defina a sua senha'),
      h('div', { class: 'faixa' }),
      h('div', { class: 'campo' }, h('label', {}, 'Nova senha'), s1),
      h('div', { class: 'campo' }, h('label', {}, 'Repita a nova senha'), s2),
      h('button', { class: 'primario', type: 'submit', style: { width: '100%', justifyContent: 'center' } }, 'Salvar senha'),
      msg)));
  s1.focus();
}

let menuEl, conteudoEl;
// Para o administrador, o menu mostra quantas sugestões novas aguardam leitura.
const contadorSugestoes = h('span', { class: 'cont oculto', title: 'Sugestões novas' });
export async function atualizarContadorSugestoes() {
  if (estado.usuario?.perfil !== 'admin') return;
  const n = await api.contarSugestoesNovas().catch(() => 0);
  contadorSugestoes.textContent = n;
  contadorSugestoes.classList.toggle('oculto', !n);
}
function montarMoldura() {
  limpar(raiz);
  const u = estado.usuario;
  const itensMenu = [
    ['painel', '▦', 'Painel'],
    ['fila', '☰', 'Minha fila'],
    ...(['admin', 'gestora', 'analista'].includes(u.perfil) ? [['nova', '⇪', 'Registrar PCF']] : []),
    ['unidade', '◫', 'Ficha da unidade'],
  ];
  menuEl = h('nav', { class: 'menu', 'aria-label': 'Menu principal' },
    itensMenu.map(([r, ic, t]) => h('a', { href: `#/${r}`, 'data-rota': r }, h('span', { class: 'ic' }, ic), t)),
    ['admin', 'gestora'].includes(u.perfil) ? [h('div', { class: 'grupo' }, 'Gestão'), h('a', { href: '#/cadastros', 'data-rota': 'cadastros' }, h('span', { class: 'ic' }, '⚙'), 'Cadastros e regras'),
      u.perfil === 'admin' ? h('a', { href: '#/atividades', 'data-rota': 'atividades', title: 'Histórico de tudo o que foi feito no sistema' }, h('span', { class: 'ic' }, '🕘'), 'Registro de atividades') : null] : null,
    h('div', { class: 'grupo' }, 'Sistema'),
    h('a', { href: '#/sugestoes', 'data-rota': 'sugestoes', title: 'Envie sugestões de melhoria do sistema' }, h('span', { class: 'ic' }, '✎'), 'Sugestões', contadorSugestoes));
  conteudoEl = h('main', { class: 'conteudo', id: 'conteudo' });
  const topo = h('header', { class: 'topo' },
    h('div', { class: 'marca' }, h('div', { class: 'selo' }, 'CG'), h('div', {}, `${CONFIG.SIGLA} · Monitoramento Financeiro`, h('small', {}, 'Contratos de Gestão · SES-PE'))),
    h('div', { class: 'usuario' },
      h('span', {}, u.nome || u.email), h('span', { class: 'perfil' }, u.perfil),
      DADOS_LOCAIS ? h('select', { title: 'Perfil para praticar', style: { width: 'auto', padding: '3px 6px' }, onchange: async (e) => { await api.trocarPerfilDemo(e.target.value); location.reload(); } },
        ['gestora', 'analista', 'leitura'].map((p) => h('option', { value: p, selected: p === u.perfil }, `ver como ${p}`))) : null,
      DADOS_LOCAIS ? null : h('button', { class: 'pequeno', title: 'Trocar a minha senha', onclick: minhaSenha }, 'Minha senha'),
      MODO_TREINO ? h('button', { class: 'pequeno', onclick: zerarTreino }, 'Zerar treinamento') : null,
      MODO_TREINO ? h('button', { class: 'pequeno', onclick: () => alternarTreino(false) }, 'Voltar ao sistema oficial')
        : !MODO_DEMO ? h('button', { class: 'pequeno', title: 'Pratique sem gravar nada no banco oficial', onclick: entrarTreino }, 'Modo treinamento') : null,
      MODO_TREINO ? null : h('button', { class: 'pequeno', onclick: async () => { await api.sair(); location.hash = ''; location.reload(); } }, 'Sair')),
    h('div', { class: 'faixa' }));
  if (MODO_TREINO) { document.body.classList.add('treino'); topo.classList.add('treino'); }
  if (MODO_DEMO) raiz.append(h('div', { class: 'demo-aviso' }, 'MODO DEMONSTRAÇÃO — os dados ficam só neste navegador. Configure o Supabase em js/config.js para uso real.'));
  if (MODO_TREINO) raiz.append(h('div', { class: 'demo-aviso treino-aviso' }, 'MODO TREINAMENTO — nada do que você fizer aqui vai para o sistema oficial. Os registros ficam só neste navegador e podem ser apagados a qualquer momento.'));
  raiz.append(topo, h('div', { class: 'casca' }, menuEl, conteudoEl));
  atualizarContadorSugestoes();
}

async function entrarTreino() {
  const ok = await modal({ titulo: 'Entrar no modo treinamento?', corpo: h('div', {},
    h('p', {}, 'No modo treinamento você pratica o fluxo completo — registrar PCF, decidir alertas, lançar ajustes, emitir parecer e publicar — com unidades fictícias.'),
    h('p', {}, h('b', {}, 'Nada vai para o sistema oficial.'), ' Os registros ficam só neste navegador. Para voltar, use o botão "Voltar ao sistema oficial" no topo.')),
    botoes: [{ texto: 'Cancelar', valor: false }, { texto: 'Entrar no treinamento', valor: true, classe: 'primario' }] });
  if (ok) alternarTreino(true);
}
async function minhaSenha() {
  const s1 = h('input', { type: 'password', autocomplete: 'new-password' }), s2 = h('input', { type: 'password', autocomplete: 'new-password' });
  const r = await modal({ titulo: 'Trocar a minha senha', corpo: h('div', {},
    h('div', { class: 'campo' }, h('label', {}, 'Nova senha (mínimo de 8 caracteres)'), s1),
    h('div', { class: 'campo' }, h('label', {}, 'Repita a nova senha'), s2)),
    botoes: [{ texto: 'Cancelar', valor: null }, { texto: 'Salvar', valor: () => [s1.value, s2.value], classe: 'primario' }] });
  if (!r) return;
  if (r[0].length < 8) return aviso('Use pelo menos 8 caracteres.', 'erro');
  if (r[0] !== r[1]) return aviso('As duas senhas não são iguais.', 'erro');
  try { await api.definirSenha(r[0]); aviso('Senha trocada.', 'ok'); } catch (e) { aviso(e.message, 'erro'); }
}
async function zerarTreino() {
  const ok = await modal({ titulo: 'Zerar o treinamento?', corpo: h('p', {}, 'Todos os registros feitos no treinamento, neste navegador, serão apagados. O sistema oficial não é afetado.'),
    botoes: [{ texto: 'Cancelar', valor: false }, { texto: 'Zerar', valor: true, classe: 'perigo' }] });
  if (!ok) return;
  await api.apagarDemo(); location.hash = '#/painel'; location.reload();
}

async function rotear() {
  const [rota, ...params] = (location.hash.replace(/^#\/?/, '') || 'painel').split('/');
  const carregar = TELAS[rota] || TELAS.painel;
  menuEl.querySelectorAll('a').forEach((a) => a.classList.toggle('ativo', a.dataset.rota === (TELAS[rota] ? rota : 'painel')));
  limpar(conteudoEl).append(h('div', { class: 'vazio' }, 'Carregando…'));
  try {
    const mod = await carregar();
    limpar(conteudoEl);
    await mod.render(conteudoEl, params.map(decodeURIComponent));
  } catch (e) {
    console.error(e);
    limpar(conteudoEl).append(h('div', { class: 'cartao' }, h('h2', {}, 'Não foi possível abrir esta tela'), h('p', {}, e.message)));
  }
  window.scrollTo(0, 0);
}

iniciar();
