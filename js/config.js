// Configuração do sistema. Preencha com os dados do Supabase do GGCCG
// (Supabase → Project Settings → API). A chave "anon" é pública por natureza:
// quem protege os dados são as regras de acesso (RLS) criadas na migração 001.
export const CONFIG = {
  SUPABASE_URL: '',        // ex.: 'https://abcdefgh.supabase.co'
  SUPABASE_ANON_KEY: '',   // chave "anon public"

  // Sem SUPABASE_URL o sistema abre em MODO DEMONSTRAÇÃO: os dados ficam só neste
  // navegador (não vão para o servidor). Serve para conhecer e testar as telas.
  NOME_SISTEMA: 'Monitoramento Financeiro dos Contratos de Gestão',
  SIGLA: 'GGCCG',
};
export const MODO_DEMO = !CONFIG.SUPABASE_URL;
