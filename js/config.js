// Configuração do sistema. Preencha com os dados do Supabase do GGCCG
// (Supabase → Project Settings → API). A chave "anon" é pública por natureza:
// quem protege os dados são as regras de acesso (RLS) criadas na migração 001.
export const CONFIG = {
  SUPABASE_URL: 'https://gsyxohvxsukqkpurybuj.supabase.co',        // ex.: 'https://gsyxohvxsukqkpurybuj.supabase.co'
  SUPABASE_ANON_KEY: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdzeXhvaHZ4c3VrcWtwdXJ5YnVqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYyMTgwNjEsImV4cCI6MjExMTc5NDA2MX0.85lqikhufwWkGHvrYdUS5-nGrjSNlDGtkXWUYycgC0I',   // chave "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdzeXhvaHZ4c3VrcWtwdXJ5YnVqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYyMTgwNjEsImV4cCI6MjExMTc5NDA2MX0.85lqikhufwWkGHvrYdUS5-nGrjSNlDGtkXWUYycgC0I"

  // Sem SUPABASE_URL o sistema abre em MODO DEMONSTRAÇÃO: os dados ficam só neste
  // navegador (não vão para o servidor). Serve para conhecer e testar as telas.
  NOME_SISTEMA: 'Monitoramento Financeiro dos Contratos de Gestão',
  SIGLA: 'GGCCG',
};
