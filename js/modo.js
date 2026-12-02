// Em que modo o sistema está rodando.
//  * DEMONSTRAÇÃO: js/config.js sem endereço do Supabase (site recém-publicado).
//  * TREINAMENTO: Supabase configurado, mas a pessoa escolheu treinar. Tudo fica só
//    neste navegador e nada chega ao banco oficial.
//  * OFICIAL: Supabase configurado e treinamento desligado.
import { CONFIG } from './config.js';

const CHAVE_TREINO = 'ggccg-modo-treino';
export const MODO_DEMO = !CONFIG.SUPABASE_URL;
let treino = false;
try { treino = !MODO_DEMO && localStorage.getItem(CHAVE_TREINO) === '1'; } catch { treino = false; }
export const MODO_TREINO = treino;
export const DADOS_LOCAIS = MODO_DEMO || MODO_TREINO;

export function alternarTreino(ligar) {
  try { if (ligar) localStorage.setItem(CHAVE_TREINO, '1'); else localStorage.removeItem(CHAVE_TREINO); } catch { /* navegador sem armazenamento */ }
  location.hash = '#/painel';
  location.reload();
}
