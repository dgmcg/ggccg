// Inicialização, login, moldura e navegação entre telas.
import { api } from './api.js';
import { CONFIG, MODO_DEMO } from './config.js';
import { h, limpar, aviso } from './ui.js';

const TELAS = {
  painel: () => import('./telas/painel.js'),
  fila: () => import('./telas/fila.js'),
  nova: () => import('./telas/nova-pcf.js'),
  pcf: () => import('./telas/pcf.js'),
  unidade: () => import('./telas/unidade.js'),
  cadastros: () => import('./telas/cadastros.js'),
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
      location.hash = '#/painel'; location.reload();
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
        h('a', { href: '#', onclick: (e) => { e.preventDefault(); esqueci(); } }, 'Esqueci a senha')),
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
    ['admin', 'gestora'].includes(u.perfil) ? [h('div', { class: 'grupo' }, 'Gestão'), h('a', { href: '#/cadastros', 'data-rota': 'cadastros' }, h('span', { class: 'ic' }, '⚙'), 'Cadastros e regras')] : null);
  conteudoEl = h('main', { class: 'conteudo', id: 'conteudo' });
  const topo = h('header', { class: 'topo' },
    h('div', { class: 'marca' }, h('div', { class: 'selo' }, 'CG'), h('div', {}, `${CONFIG.SIGLA} · Monitoramento Financeiro`, h('small', {}, 'Contratos de Gestão · SES-PE'))),
    h('div', { class: 'usuario' },
      h('span', {}, u.nome || u.email), h('span', { class: 'perfil' }, u.perfil),
      MODO_DEMO ? h('select', { title: 'Perfil de demonstração', style: { width: 'auto', padding: '3px 6px' }, onchange: async (e) => { await api.trocarPerfilDemo(e.target.value); location.reload(); } },
        ['gestora', 'analista', 'leitura'].map((p) => h('option', { value: p, selected: p === u.perfil }, `ver como ${p}`))) : null,
      h('button', { class: 'pequeno', onclick: async () => { await api.sair(); location.hash = ''; location.reload(); } }, 'Sair')),
    h('div', { class: 'faixa' }));
  if (MODO_DEMO) raiz.append(h('div', { class: 'demo-aviso' }, 'MODO DEMONSTRAÇÃO — os dados ficam só neste navegador. Configure o Supabase em js/config.js para uso real.'));
  raiz.append(topo, h('div', { class: 'casca' }, menuEl, conteudoEl));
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
