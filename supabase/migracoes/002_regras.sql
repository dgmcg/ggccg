-- Migração 002: catálogo de regras (gerado a partir de js/nucleo/regras.js).
-- Não sobrescreve gravidade, liga/desliga e parâmetros já ajustados pela gestora.
insert into regras (codigo, grupo, descricao, gravidade, ativa, parametros) values
  ('DOC-01', 'Documental', 'PDF sem certificado de assinatura', 'bloqueante', true, '{}'::jsonb),
  ('DOC-02', 'Documental', 'Responsável indicado na PCF não aparece entre os signatários (regra em aberto)', 'informativo', true, '{}'::jsonb),
  ('DOC-03', 'Documental', 'Valor do Excel diferente do PDF', 'bloqueante', true, '{}'::jsonb),
  ('DOC-04', 'Documental', 'Unidade, contrato ou competência do arquivo diferente do registro', 'bloqueante', true, '{}'::jsonb),
  ('DOC-05', 'Documental', 'Versão do modelo da PCF diferente da vigente', 'atencao', true, '{}'::jsonb),
  ('DOC-06', 'Documental', 'Arquivo idêntico a outro já enviado', 'atencao', true, '{}'::jsonb),
  ('ARI-01', 'Aritmética', 'Soma ou total da PCF que não fecha', 'atencao', true, '{}'::jsonb),
  ('ARI-02', 'Aritmética', 'Conferência interna da própria planilha com erro', 'atencao', true, '{}'::jsonb),
  ('CON-01', 'Continuidade', 'Saldo inicial diferente do saldo final do mês anterior', 'bloqueante', true, '{}'::jsonb),
  ('CON-02', 'Consistência', 'Saldo de conta negativo', 'atencao', true, '{}'::jsonb),
  ('CON-03', 'Consistência', 'Bloco idêntico ao mês anterior', 'atencao', true, '{}'::jsonb),
  ('CON-04', 'Consistência', 'Rubrica fora da faixa histórica da unidade', 'informativo', true, '{"desvios":3,"meses_minimos":6,"nivel_maximo":2}'::jsonb),
  ('CTR-01', 'Contratual', 'Execução financeira global abaixo de 90% ou acima de 100% (Indicador 1)', 'atencao', true, '{"minimo":0.9,"maximo":1}'::jsonb),
  ('CTR-02', 'Contratual', 'Déficit após provisões em meses seguidos ou superávit acumulado acima do teto', 'atencao', true, '{"meses_seguidos":2}'::jsonb),
  ('CTR-03', 'Contratual', 'Rubrica fora de ±10% do contratado (Indicador 3) — Fase 2', 'atencao', false, '{"tolerancia":0.1}'::jsonb),
  ('CTR-04', 'Contratual', 'RH sobre repasse acima do limite do contrato — sem limite definido', 'atencao', false, '{}'::jsonb),
  ('CTR-05', 'Contratual', 'Glosas acima de 5% do repasse ou metas descumpridas por 2 meses (Indicador 4) — Fase 2', 'atencao', false, '{}'::jsonb),
  ('PRV-01', 'Provisões', 'Depósito da provisão corrente diferente de 25,19% da base — Fase 2', 'atencao', false, '{}'::jsonb),
  ('PRV-02', 'Provisões', 'Saldo da provisão corrente menor que a despesa (Indicador 2) — Fase 2', 'atencao', false, '{}'::jsonb),
  ('CNT-01', 'Contas', 'Movimentação cruzada entre contas sem autorização — Fase 2', 'bloqueante', false, '{}'::jsonb),
  ('PRZ-01', 'Prazo', 'PCF entregue fora do prazo — aguardando definição do dia limite', 'atencao', false, '{"dia_limite":null}'::jsonb)
on conflict (codigo) do update set grupo = excluded.grupo, descricao = excluded.descricao;
