// Uso: node ferramentas/gera_regras_sql.mjs > supabase/migracoes/002_regras.sql
import { CATALOGO } from '../js/nucleo/regras.js';
const q = (s) => `'${String(s).replace(/'/g, "''")}'`;
let sql = `-- Migração 002: catálogo de regras (gerado a partir de js/nucleo/regras.js).\n-- Não sobrescreve gravidade, liga/desliga e parâmetros já ajustados pela gestora.\n`;
sql += `insert into regras (codigo, grupo, descricao, gravidade, ativa, parametros) values\n`;
sql += CATALOGO.map((r) => `  (${q(r.codigo)}, ${q(r.grupo)}, ${q(r.descricao)}, ${q(r.gravidade)}, ${r.ativa}, ${q(JSON.stringify(r.parametros || {}))}::jsonb)`).join(',\n');
sql += `\non conflict (codigo) do update set grupo = excluded.grupo, descricao = excluded.descricao;\n`;
process.stdout.write(sql);
