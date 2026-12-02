// Gerado por gera_plano.py a partir do modelo "PCF - Fevereiro/2026 - Revisão 10 - V5". Não editar à mão.
export const MODELO_PCF = "REV10-V5";
export const CABECALHOS = [
{
"linha": 11,
"secao": "receita",
"rotulo": "RECEITAS OPERACIONAIS"
},
{
"linha": 30,
"secao": "despesa",
"rotulo": "DESPESAS OPERACIONAIS"
},
{
"linha": 101,
"secao": "despesa",
"rotulo": "DESPESAS OPERACIONAIS (continuação)"
},
{
"linha": 204,
"secao": "caixa",
"rotulo": "CAIXA"
},
{
"linha": 211,
"secao": "cc",
"rotulo": "CONTA CORRENTE"
},
{
"linha": 219,
"secao": "aplic",
"rotulo": "APLICAÇÕES FINANCEIRAS"
},
{
"linha": 231,
"secao": "empr",
"rotulo": "CONTROLE DE EMPRÉSTIMOS RECEBIDOS / CONCEDIDOS"
},
{
"linha": 240,
"secao": "estoque",
"rotulo": "SALDO DE ESTOQUE"
},
{
"linha": 248,
"secao": "pagar_pessoal",
"rotulo": "PESSOAL"
},
{
"linha": 255,
"secao": "fornec",
"rotulo": "FORNECEDORES"
},
{
"linha": 265,
"secao": "prov",
"rotulo": "SALDO DE PROVISÕES"
},
{
"linha": 277,
"secao": "invest",
"rotulo": "CONTROLE DO PLANO DE INVESTIMENTO AUTORIZADO PELA SES"
},
{
"linha": 290,
"secao": "rh",
"rotulo": "CONTROLE DO GASTO DE PESSOAL"
},
{
"linha": 298,
"secao": "ensino",
"rotulo": "DESPESAS COM ENSINO E PESQUISA"
}
];
export const ITENS = [
{
"chave": "rec.repasse_cg",
"secao": "receita",
"rotulo": "Repasse Contrato de Gestão (Fixo+Variável)",
"linha": 12,
"pagina": 1
},
{
"chave": "rec.repasse_odonto",
"secao": "receita",
"rotulo": "Repasse Contrato de Gestão (Odontologia)",
"linha": 13,
"pagina": 1
},
{
"chave": "rec.repasse_ensino",
"secao": "receita",
"rotulo": "Repasse Contrato de Gestão ENSINO E PESQUISA",
"linha": 14,
"pagina": 1
},
{
"chave": "rec.plano_invest",
"secao": "receita",
"rotulo": "Plano de Investimento Autorizado pela SES",
"linha": 15,
"pagina": 1
},
{
"chave": "rec.programas_especiais",
"secao": "receita",
"rotulo": "Repasse Programas Especiais",
"linha": 16,
"pagina": 1
},
{
"chave": "rec.adm_central",
"secao": "receita",
"rotulo": "Receita - Manutenção da Administração Central da OSS",
"linha": 17,
"pagina": 1
},
{
"chave": "rec.desconto",
"secao": "receita",
"rotulo": "( - ) Desconto",
"linha": 18,
"pagina": 1
},
{
"chave": "rec.total_repasses",
"secao": "receita",
"rotulo": "TOTAL DE REPASSES",
"linha": 19,
"pagina": 1
},
{
"chave": "rec.rend_aplic",
"secao": "receita",
"rotulo": "Rendimento de Aplicações Financeiras",
"linha": 20,
"pagina": 1
},
{
"chave": "rec.rend_aplic_invest",
"secao": "receita",
"rotulo": "Rendimento de Aplicações Financeiras do Recurso de Plano de Investimento Autorizado pela SES",
"linha": 21,
"pagina": 1
},
{
"chave": "rec.reembolso",
"secao": "receita",
"rotulo": "Reembolso de Despesas",
"linha": 22,
"pagina": 1
},
{
"chave": "rec.recursos_externos",
"secao": "receita",
"rotulo": "Obtenção de Recursos Externos a SES",
"linha": 23,
"pagina": 1
},
{
"chave": "rec.convenios",
"secao": "receita",
"rotulo": "Demais Receitas (Convênios)",
"linha": 24,
"pagina": 1
},
{
"chave": "rec.outras",
"secao": "receita",
"rotulo": "Outras Receitas",
"linha": 25,
"pagina": 1
},
{
"chave": "rec.transf_provisao",
"secao": "receita",
"rotulo": "Acréscimo Financeiro por Transferência de Saldo de Provisão (Admissão de Funcionário por Transferência)",
"linha": 26,
"pagina": 1
},
{
"chave": "rec.total_outras",
"secao": "receita",
"rotulo": "TOTAL OUTRAS RECEITAS",
"linha": 27,
"pagina": 1
},
{
"chave": "rec.total",
"secao": "receita",
"rotulo": "TOTAL DE REPASSES/RECEITAS",
"linha": 28,
"pagina": 1
},
{
"chave": "desp.1",
"secao": "despesa",
"codigo": "1",
"rotulo": "1. Pessoal",
"linha": 31,
"pagina": 1,
"nivel": 1
},
{
"chave": "desp.1.1",
"secao": "despesa",
"codigo": "1.1",
"rotulo": "1.1. Ordenados (Não inclui férias, 13º e Rescisão)",
"linha": 32,
"pagina": 1,
"nivel": 2,
"pai": "desp.1"
},
{
"chave": "desp.1.1.1",
"secao": "despesa",
"codigo": "1.1.1",
"rotulo": "1.1.1. Assistência Médica",
"linha": 33,
"pagina": 1,
"nivel": 3,
"pai": "desp.1.1"
},
{
"chave": "desp.1.1.1.1",
"secao": "despesa",
"codigo": "1.1.1.1",
"rotulo": "1.1.1.1. Médicos",
"linha": 34,
"pagina": 1,
"nivel": 4,
"pai": "desp.1.1.1"
},
{
"chave": "desp.1.1.1.2",
"secao": "despesa",
"codigo": "1.1.1.2",
"rotulo": "1.1.1.2. Outros Profissionais de Saúde",
"linha": 35,
"pagina": 1,
"nivel": 4,
"pai": "desp.1.1.1"
},
{
"chave": "desp.1.1.2",
"secao": "despesa",
"codigo": "1.1.2",
"rotulo": "1.1.2. Assistência Odontológica",
"linha": 36,
"pagina": 1,
"nivel": 3,
"pai": "desp.1.1"
},
{
"chave": "desp.1.1.3",
"secao": "despesa",
"codigo": "1.1.3",
"rotulo": "1.1.3. Administrativo",
"linha": 37,
"pagina": 1,
"nivel": 3,
"pai": "desp.1.1"
},
{
"chave": "desp.1.2",
"secao": "despesa",
"codigo": "1.2",
"rotulo": "1.2. FGTS",
"linha": 38,
"pagina": 1,
"nivel": 2,
"pai": "desp.1"
},
{
"chave": "desp.1.3",
"secao": "despesa",
"codigo": "1.3",
"rotulo": "1.3. PIS",
"linha": 39,
"pagina": 1,
"nivel": 2,
"pai": "desp.1"
},
{
"chave": "desp.1.4",
"secao": "despesa",
"codigo": "1.4",
"rotulo": "1.4. Benefícios",
"linha": 40,
"pagina": 1,
"nivel": 2,
"pai": "desp.1"
},
{
"chave": "desp.1.5",
"secao": "despesa",
"codigo": "1.5",
"rotulo": "1.5. Despesas com Provisões (Férias + 13º + Rescisões)",
"linha": 41,
"pagina": 1,
"nivel": 2,
"pai": "desp.1"
},
{
"chave": "desp.1.5.1",
"secao": "despesa",
"codigo": "1.5.1",
"rotulo": "1.5.1. Total Férias",
"linha": 42,
"pagina": 1,
"nivel": 3,
"pai": "desp.1.5"
},
{
"chave": "desp.1.5.1.1",
"secao": "despesa",
"codigo": "1.5.1.1",
"rotulo": "1.5.1.1. Proventos Férias",
"linha": 43,
"pagina": 1,
"nivel": 4,
"pai": "desp.1.5.1"
},
{
"chave": "desp.1.5.1.2",
"secao": "despesa",
"codigo": "1.5.1.2",
"rotulo": "1.5.1.2. FGTS s/ Férias",
"linha": 44,
"pagina": 1,
"nivel": 4,
"pai": "desp.1.5.1"
},
{
"chave": "desp.1.5.1.3",
"secao": "despesa",
"codigo": "1.5.1.3",
"rotulo": "1.5.1.3. PIS s/ Férias",
"linha": 45,
"pagina": 1,
"nivel": 4,
"pai": "desp.1.5.1"
},
{
"chave": "desp.1.5.2",
"secao": "despesa",
"codigo": "1.5.2",
"rotulo": "1.5.2. Total 13º Salário",
"linha": 46,
"pagina": 1,
"nivel": 3,
"pai": "desp.1.5"
},
{
"chave": "desp.1.5.2.1",
"secao": "despesa",
"codigo": "1.5.2.1",
"rotulo": "1.5.2.1. Proventos 13º Salário",
"linha": 47,
"pagina": 1,
"nivel": 4,
"pai": "desp.1.5.2"
},
{
"chave": "desp.1.5.2.2",
"secao": "despesa",
"codigo": "1.5.2.2",
"rotulo": "1.5.2.2. FGTS s/ 13º Salário",
"linha": 48,
"pagina": 1,
"nivel": 4,
"pai": "desp.1.5.2"
},
{
"chave": "desp.1.5.2.3",
"secao": "despesa",
"codigo": "1.5.2.3",
"rotulo": "1.5.2.3. PIS s/ 13º Salário",
"linha": 49,
"pagina": 1,
"nivel": 4,
"pai": "desp.1.5.2"
},
{
"chave": "desp.1.5.3",
"secao": "despesa",
"codigo": "1.5.3",
"rotulo": "1.5.3. Rescisões",
"linha": 50,
"pagina": 1,
"nivel": 3,
"pai": "desp.1.5"
},
{
"chave": "desp.1.5.3.1",
"secao": "despesa",
"codigo": "1.5.3.1",
"rotulo": "1.5.3.1. Proventos Rescisões",
"linha": 51,
"pagina": 1,
"nivel": 4,
"pai": "desp.1.5.3"
},
{
"chave": "desp.1.5.3.2",
"secao": "despesa",
"codigo": "1.5.3.2",
"rotulo": "1.5.3.2. FGTS s/ Rescisões",
"linha": 52,
"pagina": 1,
"nivel": 4,
"pai": "desp.1.5.3"
},
{
"chave": "desp.1.5.3.3",
"secao": "despesa",
"codigo": "1.5.3.3",
"rotulo": "1.5.3.3. PIS s/ Rescisões",
"linha": 53,
"pagina": 1,
"nivel": 4,
"pai": "desp.1.5.3"
},
{
"chave": "desp.1.5.3.4",
"secao": "despesa",
"codigo": "1.5.3.4",
"rotulo": "1.5.3.4. GRFF s/ Rescisões",
"linha": 54,
"pagina": 1,
"nivel": 4,
"pai": "desp.1.5.3"
},
{
"chave": "desp.1.6",
"secao": "despesa",
"codigo": "1.6",
"rotulo": "1.6. Rescisões (Transferências - Para Controle de Saldo de Provisão)",
"linha": 55,
"pagina": 1,
"nivel": 2,
"pai": "desp.1"
},
{
"chave": "desp.1.6.1",
"secao": "despesa",
"codigo": "1.6.1",
"rotulo": "1.6.1. Simulação de Rescisão (Exclusivo Transferência de Funcionário entre Unidades da mesma OSS)",
"linha": 56,
"pagina": 1,
"nivel": 3,
"pai": "desp.1.6"
},
{
"chave": "desp.2",
"secao": "despesa",
"codigo": "2",
"rotulo": "2. Insumos Assistenciais",
"linha": 57,
"pagina": 1,
"nivel": 1
},
{
"chave": "desp.2.1",
"secao": "despesa",
"codigo": "2.1",
"rotulo": "2.1. Materiais Descartáveis/Materiais de Penso",
"linha": 58,
"pagina": 1,
"nivel": 2,
"pai": "desp.2"
},
{
"chave": "desp.2.2",
"secao": "despesa",
"codigo": "2.2",
"rotulo": "2.2. Medicamentos",
"linha": 59,
"pagina": 1,
"nivel": 2,
"pai": "desp.2"
},
{
"chave": "desp.2.3",
"secao": "despesa",
"codigo": "2.3",
"rotulo": "2.3. Dietas Industrializadas",
"linha": 60,
"pagina": 1,
"nivel": 2,
"pai": "desp.2"
},
{
"chave": "desp.2.4",
"secao": "despesa",
"codigo": "2.4",
"rotulo": "2.4. Gases Medicinais",
"linha": 61,
"pagina": 1,
"nivel": 2,
"pai": "desp.2"
},
{
"chave": "desp.2.5",
"secao": "despesa",
"codigo": "2.5",
"rotulo": "2.5. OPME (Orteses, Próteses e Materiais Especiais)",
"linha": 62,
"pagina": 1,
"nivel": 2,
"pai": "desp.2"
},
{
"chave": "desp.2.6",
"secao": "despesa",
"codigo": "2.6",
"rotulo": "2.6. Material de uso odontológico",
"linha": 63,
"pagina": 1,
"nivel": 2,
"pai": "desp.2"
},
{
"chave": "desp.2.7",
"secao": "despesa",
"codigo": "2.7",
"rotulo": "2.7. Material laboratorial",
"linha": 64,
"pagina": 1,
"nivel": 2,
"pai": "desp.2"
},
{
"chave": "desp.2.8",
"secao": "despesa",
"codigo": "2.8",
"rotulo": "2.8. Outras Despesas com Insumos Assistenciais",
"linha": 65,
"pagina": 1,
"nivel": 2,
"pai": "desp.2"
},
{
"chave": "desp.3",
"secao": "despesa",
"codigo": "3",
"rotulo": "3. Materiais/Consumos Diversos",
"linha": 66,
"pagina": 1,
"nivel": 1
},
{
"chave": "desp.3.1",
"secao": "despesa",
"codigo": "3.1",
"rotulo": "3.1. Material de Higienização e Limpeza",
"linha": 67,
"pagina": 1,
"nivel": 2,
"pai": "desp.3"
},
{
"chave": "desp.3.2",
"secao": "despesa",
"codigo": "3.2",
"rotulo": "3.2. Material/Gêneros Alimentícios",
"linha": 68,
"pagina": 1,
"nivel": 2,
"pai": "desp.3"
},
{
"chave": "desp.3.3",
"secao": "despesa",
"codigo": "3.3",
"rotulo": "3.3. Material Expediente",
"linha": 69,
"pagina": 1,
"nivel": 2,
"pai": "desp.3"
},
{
"chave": "desp.3.4",
"secao": "despesa",
"codigo": "3.4",
"rotulo": "3.4. Combustível",
"linha": 70,
"pagina": 1,
"nivel": 2,
"pai": "desp.3"
},
{
"chave": "desp.3.5",
"secao": "despesa",
"codigo": "3.5",
"rotulo": "3.5. GLP",
"linha": 71,
"pagina": 1,
"nivel": 2,
"pai": "desp.3"
},
{
"chave": "desp.3.6",
"secao": "despesa",
"codigo": "3.6",
"rotulo": "3.6. Material de Manutenção",
"linha": 72,
"pagina": 1,
"nivel": 2,
"pai": "desp.3"
},
{
"chave": "desp.3.6.1",
"secao": "despesa",
"codigo": "3.6.1",
"rotulo": "3.6.1. Manutenção de Bem Imóvel",
"linha": 73,
"pagina": 1,
"nivel": 3,
"pai": "desp.3.6"
},
{
"chave": "desp.3.6.2",
"secao": "despesa",
"codigo": "3.6.2",
"rotulo": "3.6.2. Manutenção de Bem Móvel",
"linha": 74,
"pagina": 1,
"nivel": 3,
"pai": "desp.3.6"
},
{
"chave": "desp.3.6.2.1",
"secao": "despesa",
"codigo": "3.6.2.1",
"rotulo": "3.6.2.1. Suprimentos de Informática",
"linha": 75,
"pagina": 1,
"nivel": 4,
"pai": "desp.3.6.2"
},
{
"chave": "desp.3.6.2.2",
"secao": "despesa",
"codigo": "3.6.2.2",
"rotulo": "3.6.2.2. Manutenção de Veículos",
"linha": 76,
"pagina": 1,
"nivel": 4,
"pai": "desp.3.6.2"
},
{
"chave": "desp.3.6.2.2.1",
"secao": "despesa",
"codigo": "3.6.2.2.1",
"rotulo": "3.6.2.2.1. Lubrificantes Veiculares",
"linha": 77,
"pagina": 1,
"nivel": 5,
"pai": "desp.3.6.2.2"
},
{
"chave": "desp.3.6.2.2.2",
"secao": "despesa",
"codigo": "3.6.2.2.2",
"rotulo": "3.6.2.2.2. Outros Materiais de Manutenção de Veículos",
"linha": 78,
"pagina": 1,
"nivel": 5,
"pai": "desp.3.6.2.2"
},
{
"chave": "desp.3.6.2.3",
"secao": "despesa",
"codigo": "3.6.2.3",
"rotulo": "3.6.2.3. Equipamento Médico-Hospitalar",
"linha": 79,
"pagina": 1,
"nivel": 4,
"pai": "desp.3.6.2"
},
{
"chave": "desp.3.6.2.4",
"secao": "despesa",
"codigo": "3.6.2.4",
"rotulo": "3.6.2.4. Outros Materiais de Manutenção de Bem Móvel",
"linha": 80,
"pagina": 1,
"nivel": 4,
"pai": "desp.3.6.2"
},
{
"chave": "desp.3.7",
"secao": "despesa",
"codigo": "3.7",
"rotulo": "3.7. Tecidos, Fardamentos e EPI",
"linha": 81,
"pagina": 1,
"nivel": 2,
"pai": "desp.3"
},
{
"chave": "desp.3.8",
"secao": "despesa",
"codigo": "3.8",
"rotulo": "3.8. Outras Despesas com Materiais Diversos",
"linha": 82,
"pagina": 1,
"nivel": 2,
"pai": "desp.3"
},
{
"chave": "desp.4",
"secao": "despesa",
"codigo": "4",
"rotulo": "4. Seguros/Tributos/Despesas Bancárias",
"linha": 83,
"pagina": 1,
"nivel": 1
},
{
"chave": "desp.4.1",
"secao": "despesa",
"codigo": "4.1",
"rotulo": "4.1. Seguros (Imóvel e veículos)",
"linha": 84,
"pagina": 1,
"nivel": 2,
"pai": "desp.4"
},
{
"chave": "desp.4.2",
"secao": "despesa",
"codigo": "4.2",
"rotulo": "4.2. Tributos (Taxas e Contribuições)",
"linha": 85,
"pagina": 1,
"nivel": 2,
"pai": "desp.4"
},
{
"chave": "desp.4.2.1",
"secao": "despesa",
"codigo": "4.2.1",
"rotulo": "4.2.1. Taxas",
"linha": 86,
"pagina": 1,
"nivel": 3,
"pai": "desp.4.2"
},
{
"chave": "desp.4.2.2",
"secao": "despesa",
"codigo": "4.2.2",
"rotulo": "4.2.2. Contribuições",
"linha": 87,
"pagina": 1,
"nivel": 3,
"pai": "desp.4.2"
},
{
"chave": "desp.4.3",
"secao": "despesa",
"codigo": "4.3",
"rotulo": "4.3. Despesas Bancárias (Taxa de Manutenção/Tarifas)",
"linha": 88,
"pagina": 1,
"nivel": 2,
"pai": "desp.4"
},
{
"chave": "desp.4.3.1",
"secao": "despesa",
"codigo": "4.3.1",
"rotulo": "4.3.1. Taxa de Manutenção de Conta",
"linha": 89,
"pagina": 1,
"nivel": 3,
"pai": "desp.4.3"
},
{
"chave": "desp.4.3.2",
"secao": "despesa",
"codigo": "4.3.2",
"rotulo": "4.3.2. Tarifas",
"linha": 90,
"pagina": 1,
"nivel": 3,
"pai": "desp.4.3"
},
{
"chave": "desp.5",
"secao": "despesa",
"codigo": "5",
"rotulo": "5. Gerais",
"linha": 102,
"pagina": 2,
"nivel": 1
},
{
"chave": "desp.5.1",
"secao": "despesa",
"codigo": "5.1",
"rotulo": "5.1. Telefonia/Internet",
"linha": 103,
"pagina": 2,
"nivel": 2,
"pai": "desp.5"
},
{
"chave": "desp.5.1.1",
"secao": "despesa",
"codigo": "5.1.1",
"rotulo": "5.1.1. Telefonia Móvel",
"linha": 104,
"pagina": 2,
"nivel": 3,
"pai": "desp.5.1"
},
{
"chave": "desp.5.1.2",
"secao": "despesa",
"codigo": "5.1.2",
"rotulo": "5.1.2. Telefonia Fixa/Internet",
"linha": 105,
"pagina": 2,
"nivel": 3,
"pai": "desp.5.1"
},
{
"chave": "desp.5.2",
"secao": "despesa",
"codigo": "5.2",
"rotulo": "5.2. Água",
"linha": 106,
"pagina": 2,
"nivel": 2,
"pai": "desp.5"
},
{
"chave": "desp.5.3",
"secao": "despesa",
"codigo": "5.3",
"rotulo": "5.3. Energia Elétrica",
"linha": 107,
"pagina": 2,
"nivel": 2,
"pai": "desp.5"
},
{
"chave": "desp.5.4",
"secao": "despesa",
"codigo": "5.4",
"rotulo": "5.4. Alugueis/Locações",
"linha": 108,
"pagina": 2,
"nivel": 2,
"pai": "desp.5"
},
{
"chave": "desp.5.4.1",
"secao": "despesa",
"codigo": "5.4.1",
"rotulo": "5.4.1. Locação de Imóvel (Pessoa Física)",
"linha": 109,
"pagina": 2,
"nivel": 3,
"pai": "desp.5.4"
},
{
"chave": "desp.5.4.2",
"secao": "despesa",
"codigo": "5.4.2",
"rotulo": "5.4.2. Locação de Imóvel (Pessoa Jurídica)",
"linha": 110,
"pagina": 2,
"nivel": 3,
"pai": "desp.5.4"
},
{
"chave": "desp.5.4.3",
"secao": "despesa",
"codigo": "5.4.3",
"rotulo": "5.4.3. Locação de Máquinas e Equipamentos (Pessoa Jurídica)",
"linha": 111,
"pagina": 2,
"nivel": 3,
"pai": "desp.5.4"
},
{
"chave": "desp.5.4.4",
"secao": "despesa",
"codigo": "5.4.4",
"rotulo": "5.4.4. Locação de Equipamentos Médico-Hospitalares (Pessoa Jurídica)",
"linha": 112,
"pagina": 2,
"nivel": 3,
"pai": "desp.5.4"
},
{
"chave": "desp.5.4.5",
"secao": "despesa",
"codigo": "5.4.5",
"rotulo": "5.4.5. Locação de Veículos Automotores (Pessoa Jurídica) (Exceto Ambulância)",
"linha": 113,
"pagina": 2,
"nivel": 3,
"pai": "desp.5.4"
},
{
"chave": "desp.5.5",
"secao": "despesa",
"codigo": "5.5",
"rotulo": "5.5. Serviço Gráficos, de Encadernação e de Emolduração",
"linha": 114,
"pagina": 2,
"nivel": 2,
"pai": "desp.5"
},
{
"chave": "desp.5.6",
"secao": "despesa",
"codigo": "5.6",
"rotulo": "5.6. Serviços Judiciais e Cartoriais",
"linha": 115,
"pagina": 2,
"nivel": 2,
"pai": "desp.5"
},
{
"chave": "desp.5.7",
"secao": "despesa",
"codigo": "5.7",
"rotulo": "5.7. Outras Despesas Gerais",
"linha": 116,
"pagina": 2,
"nivel": 2,
"pai": "desp.5"
},
{
"chave": "desp.5.7.1",
"secao": "despesa",
"codigo": "5.7.1",
"rotulo": "5.7.1. Outras Despesas Gerais (Pessoa Física)",
"linha": 117,
"pagina": 2,
"nivel": 3,
"pai": "desp.5.7"
},
{
"chave": "desp.5.7.2",
"secao": "despesa",
"codigo": "5.7.2",
"rotulo": "5.7.2. Outras Despesas Gerais (Pessoa Juridica)",
"linha": 118,
"pagina": 2,
"nivel": 3,
"pai": "desp.5.7"
},
{
"chave": "desp.6",
"secao": "despesa",
"codigo": "6",
"rotulo": "6. Serviços Terceirizados/Contratos de Prestação de Serviços",
"linha": 119,
"pagina": 2,
"nivel": 1
},
{
"chave": "desp.6.1",
"secao": "despesa",
"codigo": "6.1",
"rotulo": "6.1. Assistência Médica",
"linha": 120,
"pagina": 2,
"nivel": 2,
"pai": "desp.6"
},
{
"chave": "desp.6.1.1",
"secao": "despesa",
"codigo": "6.1.1",
"rotulo": "6.1.1. Pessoa Jurídica",
"linha": 121,
"pagina": 2,
"nivel": 3,
"pai": "desp.6.1"
},
{
"chave": "desp.6.1.1.1",
"secao": "despesa",
"codigo": "6.1.1.1",
"rotulo": "6.1.1.1. Médicos",
"linha": 122,
"pagina": 2,
"nivel": 4,
"pai": "desp.6.1.1"
},
{
"chave": "desp.6.1.1.2",
"secao": "despesa",
"codigo": "6.1.1.2",
"rotulo": "6.1.1.2. Outros profissionais de saúde",
"linha": 123,
"pagina": 2,
"nivel": 4,
"pai": "desp.6.1.1"
},
{
"chave": "desp.6.1.1.3",
"secao": "despesa",
"codigo": "6.1.1.3",
"rotulo": "6.1.1.3. Laboratório",
"linha": 124,
"pagina": 2,
"nivel": 4,
"pai": "desp.6.1.1"
},
{
"chave": "desp.6.1.1.4",
"secao": "despesa",
"codigo": "6.1.1.4",
"rotulo": "6.1.1.4. Alimentação/Dietas",
"linha": 125,
"pagina": 2,
"nivel": 4,
"pai": "desp.6.1.1"
},
{
"chave": "desp.6.1.1.5",
"secao": "despesa",
"codigo": "6.1.1.5",
"rotulo": "6.1.1.5. Locação de Ambulâncias",
"linha": 126,
"pagina": 2,
"nivel": 4,
"pai": "desp.6.1.1"
},
{
"chave": "desp.6.1.1.6",
"secao": "despesa",
"codigo": "6.1.1.6",
"rotulo": "6.1.1.6. Outras Pessoas Jurídicas",
"linha": 127,
"pagina": 2,
"nivel": 4,
"pai": "desp.6.1.1"
},
{
"chave": "desp.6.1.2",
"secao": "despesa",
"codigo": "6.1.2",
"rotulo": "6.1.2. Pessoa Física",
"linha": 128,
"pagina": 2,
"nivel": 3,
"pai": "desp.6.1"
},
{
"chave": "desp.6.1.2.1",
"secao": "despesa",
"codigo": "6.1.2.1",
"rotulo": "6.1.2.1. Médicos",
"linha": 129,
"pagina": 2,
"nivel": 4,
"pai": "desp.6.1.2"
},
{
"chave": "desp.6.1.2.2",
"secao": "despesa",
"codigo": "6.1.2.2",
"rotulo": "6.1.2.2. Outros profissionais de saúde",
"linha": 130,
"pagina": 2,
"nivel": 4,
"pai": "desp.6.1.2"
},
{
"chave": "desp.6.1.2.3",
"secao": "despesa",
"codigo": "6.1.2.3",
"rotulo": "6.1.2.3. Farmacêutico",
"linha": 131,
"pagina": 2,
"nivel": 4,
"pai": "desp.6.1.2"
},
{
"chave": "desp.6.1.3",
"secao": "despesa",
"codigo": "6.1.3",
"rotulo": "6.1.3. Cooperativas",
"linha": 132,
"pagina": 2,
"nivel": 3,
"pai": "desp.6.1"
},
{
"chave": "desp.6.1.3.1",
"secao": "despesa",
"codigo": "6.1.3.1",
"rotulo": "6.1.3.1. Médicos",
"linha": 133,
"pagina": 2,
"nivel": 4,
"pai": "desp.6.1.3"
},
{
"chave": "desp.6.1.3.2",
"secao": "despesa",
"codigo": "6.1.3.2",
"rotulo": "6.1.3.2. Outros profissionais de saúde",
"linha": 134,
"pagina": 2,
"nivel": 4,
"pai": "desp.6.1.3"
},
{
"chave": "desp.6.2",
"secao": "despesa",
"codigo": "6.2",
"rotulo": "6.2. Assistência Odontológica",
"linha": 135,
"pagina": 2,
"nivel": 2,
"pai": "desp.6"
},
{
"chave": "desp.6.2.1",
"secao": "despesa",
"codigo": "6.2.1",
"rotulo": "6.2.1. Pessoa Jurídica",
"linha": 136,
"pagina": 2,
"nivel": 3,
"pai": "desp.6.2"
},
{
"chave": "desp.6.2.2",
"secao": "despesa",
"codigo": "6.2.2",
"rotulo": "6.2.2. Pessoa Física",
"linha": 137,
"pagina": 2,
"nivel": 3,
"pai": "desp.6.2"
},
{
"chave": "desp.6.2.3",
"secao": "despesa",
"codigo": "6.2.3",
"rotulo": "6.2.3. Cooperativas",
"linha": 138,
"pagina": 2,
"nivel": 3,
"pai": "desp.6.2"
},
{
"chave": "desp.6.3",
"secao": "despesa",
"codigo": "6.3",
"rotulo": "6.3. Administrativos",
"linha": 139,
"pagina": 2,
"nivel": 2,
"pai": "desp.6"
},
{
"chave": "desp.6.3.1",
"secao": "despesa",
"codigo": "6.3.1",
"rotulo": "6.3.1. Pessoa Jurídica",
"linha": 140,
"pagina": 2,
"nivel": 3,
"pai": "desp.6.3"
},
{
"chave": "desp.6.3.1.1",
"secao": "despesa",
"codigo": "6.3.1.1",
"rotulo": "6.3.1.1. Serviços Domésticos",
"linha": 141,
"pagina": 2,
"nivel": 4,
"pai": "desp.6.3.1"
},
{
"chave": "desp.6.3.1.1.1",
"secao": "despesa",
"codigo": "6.3.1.1.1",
"rotulo": "6.3.1.1.1. Lavanderia",
"linha": 142,
"pagina": 2,
"nivel": 5,
"pai": "desp.6.3.1.1"
},
{
"chave": "desp.6.3.1.1.2",
"secao": "despesa",
"codigo": "6.3.1.1.2",
"rotulo": "6.3.1.1.2. Serviços de Cozinha e Copeira",
"linha": 143,
"pagina": 2,
"nivel": 5,
"pai": "desp.6.3.1.1"
},
{
"chave": "desp.6.3.1.1.3",
"secao": "despesa",
"codigo": "6.3.1.1.3",
"rotulo": "6.3.1.1.3. Outros Serviços Domésticos",
"linha": 144,
"pagina": 2,
"nivel": 5,
"pai": "desp.6.3.1.1"
},
{
"chave": "desp.6.3.1.2",
"secao": "despesa",
"codigo": "6.3.1.2",
"rotulo": "6.3.1.2. Coleta de Lixo Hospitalar",
"linha": 145,
"pagina": 2,
"nivel": 4,
"pai": "desp.6.3.1"
},
{
"chave": "desp.6.3.1.3",
"secao": "despesa",
"codigo": "6.3.1.3",
"rotulo": "6.3.1.3. Manutenção/Aluguel/Uso de Sistemas ou Softwares",
"linha": 146,
"pagina": 2,
"nivel": 4,
"pai": "desp.6.3.1"
},
{
"chave": "desp.6.3.1.4",
"secao": "despesa",
"codigo": "6.3.1.4",
"rotulo": "6.3.1.4. Vigilância",
"linha": 147,
"pagina": 2,
"nivel": 4,
"pai": "desp.6.3.1"
},
{
"chave": "desp.6.3.1.5",
"secao": "despesa",
"codigo": "6.3.1.5",
"rotulo": "6.3.1.5. Consultorias e Treinamentos",
"linha": 148,
"pagina": 2,
"nivel": 4,
"pai": "desp.6.3.1"
},
{
"chave": "desp.6.3.1.6",
"secao": "despesa",
"codigo": "6.3.1.6",
"rotulo": "6.3.1.6. Serviços Técnicos Profissionais",
"linha": 149,
"pagina": 2,
"nivel": 4,
"pai": "desp.6.3.1"
},
{
"chave": "desp.6.3.1.7",
"secao": "despesa",
"codigo": "6.3.1.7",
"rotulo": "6.3.1.7. Dedetização",
"linha": 150,
"pagina": 2,
"nivel": 4,
"pai": "desp.6.3.1"
},
{
"chave": "desp.6.3.1.8",
"secao": "despesa",
"codigo": "6.3.1.8",
"rotulo": "6.3.1.8. Limpeza",
"linha": 151,
"pagina": 2,
"nivel": 4,
"pai": "desp.6.3.1"
},
{
"chave": "desp.6.3.1.9",
"secao": "despesa",
"codigo": "6.3.1.9",
"rotulo": "6.3.1.9. Outras Pessoas Jurídicas",
"linha": 152,
"pagina": 2,
"nivel": 4,
"pai": "desp.6.3.1"
},
{
"chave": "desp.6.3.2",
"secao": "despesa",
"codigo": "6.3.2",
"rotulo": "6.3.2. Pessoa Física",
"linha": 153,
"pagina": 2,
"nivel": 3,
"pai": "desp.6.3"
},
{
"chave": "desp.6.3.2.1",
"secao": "despesa",
"codigo": "6.3.2.1",
"rotulo": "6.3.2.1. Técnico Profissional (Nível Superior)",
"linha": 154,
"pagina": 2,
"nivel": 4,
"pai": "desp.6.3.2"
},
{
"chave": "desp.6.3.2.2",
"secao": "despesa",
"codigo": "6.3.2.2",
"rotulo": "6.3.2.2. Apoio Administrativo, Técnico e Operacional",
"linha": 155,
"pagina": 2,
"nivel": 4,
"pai": "desp.6.3.2"
},
{
"chave": "desp.6.3.2.3",
"secao": "despesa",
"codigo": "6.3.2.3",
"rotulo": "6.3.2.3. Outros Serviços",
"linha": 156,
"pagina": 2,
"nivel": 4,
"pai": "desp.6.3.2"
},
{
"chave": "desp.7",
"secao": "despesa",
"codigo": "7",
"rotulo": "7. Manutenção",
"linha": 157,
"pagina": 2,
"nivel": 1
},
{
"chave": "desp.7.1",
"secao": "despesa",
"codigo": "7.1",
"rotulo": "7.1 Manutenção (Pessoa Física)",
"linha": 158,
"pagina": 2,
"nivel": 2,
"pai": "desp.7"
},
{
"chave": "desp.7.1.1",
"secao": "despesa",
"codigo": "7.1.1",
"rotulo": "7.1.1. Reparo e Manutenção de Equipamentos",
"linha": 159,
"pagina": 2,
"nivel": 3,
"pai": "desp.7.1"
},
{
"chave": "desp.7.1.1.1",
"secao": "despesa",
"codigo": "7.1.1.1",
"rotulo": "7.1.1.1. Equipamentos Médico-Hospitalar",
"linha": 160,
"pagina": 2,
"nivel": 4,
"pai": "desp.7.1.1"
},
{
"chave": "desp.7.1.1.2",
"secao": "despesa",
"codigo": "7.1.1.2",
"rotulo": "7.1.1.2. Equipamentos de Informática",
"linha": 161,
"pagina": 2,
"nivel": 4,
"pai": "desp.7.1.1"
},
{
"chave": "desp.7.1.1.3",
"secao": "despesa",
"codigo": "7.1.1.3",
"rotulo": "7.1.1.3. Outros Reparos e Manutenção de Equipamentos",
"linha": 162,
"pagina": 2,
"nivel": 4,
"pai": "desp.7.1.1"
},
{
"chave": "desp.7.1.2",
"secao": "despesa",
"codigo": "7.1.2",
"rotulo": "7.1.2. Reparo e Manutenção de Bens Móveis de Outras Naturezas",
"linha": 163,
"pagina": 2,
"nivel": 3,
"pai": "desp.7.1"
},
{
"chave": "desp.7.1.3",
"secao": "despesa",
"codigo": "7.1.3",
"rotulo": "7.1.3. Reparo e Manutenção de Bens Imóveis",
"linha": 164,
"pagina": 2,
"nivel": 3,
"pai": "desp.7.1"
},
{
"chave": "desp.7.2",
"secao": "despesa",
"codigo": "7.2",
"rotulo": "7.2 Manutenção (Pessoa Jurídica)",
"linha": 165,
"pagina": 2,
"nivel": 2,
"pai": "desp.7"
},
{
"chave": "desp.7.2.1",
"secao": "despesa",
"codigo": "7.2.1",
"rotulo": "7.2.1. Reparo e Manutenção de Máquinas e Equipamentos",
"linha": 166,
"pagina": 2,
"nivel": 3,
"pai": "desp.7.2"
},
{
"chave": "desp.7.2.1.1",
"secao": "despesa",
"codigo": "7.2.1.1",
"rotulo": "7.2.1.1. Equipamentos Médico-Hospitalar",
"linha": 167,
"pagina": 2,
"nivel": 4,
"pai": "desp.7.2.1"
},
{
"chave": "desp.7.2.1.2",
"secao": "despesa",
"codigo": "7.2.1.2",
"rotulo": "7.2.1.2. Equipamentos de Informática",
"linha": 168,
"pagina": 2,
"nivel": 4,
"pai": "desp.7.2.1"
},
{
"chave": "desp.7.2.1.3",
"secao": "despesa",
"codigo": "7.2.1.3",
"rotulo": "7.2.1.3. Engenharia Clínica",
"linha": 169,
"pagina": 2,
"nivel": 4,
"pai": "desp.7.2.1"
},
{
"chave": "desp.7.2.1.4",
"secao": "despesa",
"codigo": "7.2.1.4",
"rotulo": "7.2.1.4. Outros Reparos e Manutenção de Máquinas e Equipamentos",
"linha": 170,
"pagina": 2,
"nivel": 4,
"pai": "desp.7.2.1"
},
{
"chave": "desp.7.2.2",
"secao": "despesa",
"codigo": "7.2.2",
"rotulo": "7.2.2. Reparo e Manutenção de Bens Imóveis",
"linha": 171,
"pagina": 2,
"nivel": 3,
"pai": "desp.7.2"
},
{
"chave": "desp.7.2.3",
"secao": "despesa",
"codigo": "7.2.3",
"rotulo": "7.2.3. Reparo e Manutenção de Veículos",
"linha": 172,
"pagina": 2,
"nivel": 3,
"pai": "desp.7.2"
},
{
"chave": "desp.7.2.4",
"secao": "despesa",
"codigo": "7.2.4",
"rotulo": "7.2.4. Reparo e Manutenção de Bens Móveis de Outras Naturezas",
"linha": 173,
"pagina": 2,
"nivel": 3,
"pai": "desp.7.2"
},
{
"chave": "desp.8",
"secao": "despesa",
"codigo": "8",
"rotulo": "8. Investimentos autorizados pela SES",
"linha": 174,
"pagina": 2,
"nivel": 1
},
{
"chave": "desp.8.1",
"secao": "despesa",
"codigo": "8.1",
"rotulo": "8.1. Equipamentos",
"linha": 175,
"pagina": 2,
"nivel": 2,
"pai": "desp.8"
},
{
"chave": "desp.8.2",
"secao": "despesa",
"codigo": "8.2",
"rotulo": "8.2. Móveis e Utensílios",
"linha": 176,
"pagina": 2,
"nivel": 2,
"pai": "desp.8"
},
{
"chave": "desp.8.3",
"secao": "despesa",
"codigo": "8.3",
"rotulo": "8.3. Obras e Construções",
"linha": 177,
"pagina": 2,
"nivel": 2,
"pai": "desp.8"
},
{
"chave": "desp.8.4",
"secao": "despesa",
"codigo": "8.4",
"rotulo": "8.4. Outras despesas Investimentos",
"linha": 178,
"pagina": 2,
"nivel": 2,
"pai": "desp.8"
},
{
"chave": "desp.9",
"secao": "despesa",
"codigo": "9",
"rotulo": "9. Despesas com Plano de Investimento Autorizado pela SES",
"linha": 179,
"pagina": 2,
"nivel": 1
},
{
"chave": "desp.10",
"secao": "despesa",
"codigo": "10",
"rotulo": "10. Despesas com Ensino e Pesquisa",
"linha": 180,
"pagina": 2,
"nivel": 1
},
{
"chave": "desp.11",
"secao": "despesa",
"codigo": "11",
"rotulo": "11. Despesa(s) de Competência(s) Anterior(es)",
"linha": 181,
"pagina": 2,
"nivel": 1
},
{
"chave": "desp.12",
"secao": "despesa",
"codigo": "12",
"rotulo": "12. Cota-Parte da Unidade para a Despesa da Administração Central da OSS",
"linha": 182,
"pagina": 2,
"nivel": 1
},
{
"chave": "res.desp_antes",
"secao": "resultado",
"rotulo": "TOTAL DE DESPESAS OPERACIONAIS ANTES DAS PROVISÕES",
"linha": 183,
"pagina": 2
},
{
"chave": "res.resultado_antes",
"secao": "resultado",
"rotulo": "RESULTADO (DÉFICIT/SUPERÁVIT) ANTES DAS PROVISÕES (1)",
"linha": 184,
"pagina": 2
},
{
"chave": "res.saldo_prov_mes",
"secao": "resultado",
"rotulo": "SALDO DE PROVISÕES DO MÊS",
"linha": 185,
"pagina": 2
},
{
"chave": "res.desp_apos",
"secao": "resultado",
"rotulo": "TOTAL DE DESPESAS OPERACIONAIS APÓS AS PROVISÕES",
"linha": 186,
"pagina": 2
},
{
"chave": "res.resultado_apos",
"secao": "resultado",
"rotulo": "RESULTADO (DÉFICIT/SUPERÁVIT) APÓS AS PROVISÕES (2)",
"linha": 187,
"pagina": 2
},
{
"chave": "res.devolucao_superavit",
"secao": "resultado",
"rotulo": "DEVOLUÇÃO DE SUPERÁVIT",
"linha": 188,
"pagina": 2
},
{
"chave": "res.ressarcimento_deficit",
"secao": "resultado",
"rotulo": "RESSARCIMENTO DE DÉFICIT",
"linha": 189,
"pagina": 2
},
{
"chave": "res.turnover",
"secao": "resultado",
"rotulo": "TURNOVER DO MÊS (%)",
"linha": 190,
"pagina": 2
},
{
"chave": "caixa.ini",
"secao": "caixa",
"rotulo": "SALDO INICIAL (1)",
"linha": 206,
"pagina": 3
},
{
"chave": "caixa.deb",
"secao": "caixa",
"rotulo": "DÉBITOS (2)",
"linha": 207,
"pagina": 3
},
{
"chave": "caixa.cred",
"secao": "caixa",
"rotulo": "CRÉDITOS (3)",
"linha": 208,
"pagina": 3
},
{
"chave": "caixa.fim",
"secao": "caixa",
"rotulo": "SALDO FINAL (4 = 1-2+3)",
"linha": 209,
"pagina": 3
},
{
"chave": "cc.ini",
"secao": "cc",
"rotulo": "SALDO INICIAL (1)",
"linha": 213,
"pagina": 3
},
{
"chave": "cc.deb",
"secao": "cc",
"rotulo": "DÉBITOS (2)",
"linha": 214,
"pagina": 3
},
{
"chave": "cc.cred",
"secao": "cc",
"rotulo": "CRÉDITOS (3)",
"linha": 215,
"pagina": 3
},
{
"chave": "cc.fim",
"secao": "cc",
"rotulo": "SALDO FINAL (4 = 1-2+3)",
"linha": 216,
"pagina": 3
},
{
"chave": "aplic.ini",
"secao": "aplic",
"rotulo": "SALDO INICIAL (1)",
"linha": 221,
"pagina": 3
},
{
"chave": "aplic.resg",
"secao": "aplic",
"rotulo": "RESGATES (2)",
"linha": 222,
"pagina": 3
},
{
"chave": "aplic.aplic",
"secao": "aplic",
"rotulo": "APLICAÇÕES (3)",
"linha": 223,
"pagina": 3
},
{
"chave": "aplic.rend",
"secao": "aplic",
"rotulo": "RENDIMENTO APLICAÇÕES (4)",
"linha": 224,
"pagina": 3
},
{
"chave": "aplic.trib",
"secao": "aplic",
"rotulo": "TRIBUTOS (5)",
"linha": 225,
"pagina": 3
},
{
"chave": "aplic.fim",
"secao": "aplic",
"rotulo": "SALDO FINAL (6 = 1-2+3+4-5)",
"linha": 226,
"pagina": 3
},
{
"chave": "disp.total",
"secao": "aplic",
"rotulo": "SALDO DE RECURSOS DISPONÍVEIS (CAIXA+CC+APLICAÇÃO)",
"linha": 228,
"pagina": 3
},
{
"chave": "empr.concedidos",
"secao": "empr",
"rotulo": "(1) EMPRÉSTIMOS CONCEDIDOS PARA OUTRAS UNIDADES",
"linha": 233,
"pagina": 3
},
{
"chave": "empr.receb_concedidos",
"secao": "empr",
"rotulo": "(1.1) RECEBIMENTO DE EMPRÉSTIMO(S) CONCEDIDO(S) PARA OUTRA(S) UNIDADE(S)",
"linha": 234,
"pagina": 3
},
{
"chave": "empr.recebidos",
"secao": "empr",
"rotulo": "(2) EMPRÉSTIMO(S) RECEBIDO(S) DE OUTRA(S) UNIDADE(S)",
"linha": 235,
"pagina": 3
},
{
"chave": "empr.pag_recebidos",
"secao": "empr",
"rotulo": "(2) PAGAMENTO(S) DE EMPRÉSTIMO(S) RECEBIDO(S) DE OUTRA(S) UNIDADE(S)",
"linha": 236,
"pagina": 3
},
{
"chave": "estoque.insumos",
"secao": "estoque",
"rotulo": "INSUMOS ASSISTENCIAIS (1)",
"linha": 242,
"pagina": 3
},
{
"chave": "estoque.materiais",
"secao": "estoque",
"rotulo": "MATERIAIS/ CONSUMOS DIVERSOS (2)",
"linha": 243,
"pagina": 3
},
{
"chave": "estoque.invest",
"secao": "estoque",
"rotulo": "INVESTIMENTOS (3)",
"linha": 244,
"pagina": 3
},
{
"chave": "estoque.fim",
"secao": "estoque",
"rotulo": "SALDO FINAL (4 = 1+2+3)",
"linha": 245,
"pagina": 3
},
{
"chave": "pagar_pessoal.ordenados",
"secao": "pagar_pessoal",
"rotulo": "ORDENADOS",
"linha": 250,
"pagina": 3
},
{
"chave": "pagar_pessoal.encargos",
"secao": "pagar_pessoal",
"rotulo": "ENCARGOS",
"linha": 251,
"pagina": 3
},
{
"chave": "pagar_pessoal.beneficios",
"secao": "pagar_pessoal",
"rotulo": "BENEFÍCIOS",
"linha": 252,
"pagina": 3
},
{
"chave": "pagar_pessoal.total",
"secao": "pagar_pessoal",
"rotulo": "TOTAL",
"linha": 253,
"pagina": 3
},
{
"chave": "fornec.venc_mes",
"secao": "fornec",
"rotulo": "Contas Vencidas no mês da prestação de contas",
"linha": 257,
"pagina": 3
},
{
"chave": "fornec.venc_ant",
"secao": "fornec",
"rotulo": "Contas Vencidas em meses anteriores à prestação de contas.",
"linha": 258,
"pagina": 3
},
{
"chave": "fornec.vencer_prox",
"secao": "fornec",
"rotulo": "Contas a Vencer no mês subsequente ao mês da prestação de contas.",
"linha": 259,
"pagina": 3
},
{
"chave": "fornec.vencer_post",
"secao": "fornec",
"rotulo": "Contas a Vencer nos meses posteriores ao mês subsequente à prestação de contas.",
"linha": 260,
"pagina": 3
},
{
"chave": "fornec.total",
"secao": "fornec",
"rotulo": "TOTAL",
"linha": 261,
"pagina": 3
},
{
"chave": "pagar.total",
"secao": "fornec",
"rotulo": "TOTAL A PAGAR",
"linha": 263,
"pagina": 3
},
{
"chave": "prov.ini",
"secao": "prov",
"rotulo": "SALDO INICIAL (1)",
"linha": 267,
"pagina": 3
},
{
"chave": "prov.transf_cred",
"secao": "prov",
"rotulo": "(+) TRANSFERÊNCIA DE PROVISÃO (CRÉDITO - ADMISSÃO DE FUNCIONÁRIO POR TRANSFERÊNCIA) (2)",
"linha": 268,
"pagina": 3
},
{
"chave": "prov.mes",
"secao": "prov",
"rotulo": "PROVISÃO DO MÊS (3)",
"linha": 269,
"pagina": 3
},
{
"chave": "prov.ferias",
"secao": "prov",
"rotulo": "FÉRIAS (4)",
"linha": 270,
"pagina": 3
},
{
"chave": "prov.decimo",
"secao": "prov",
"rotulo": "13º SALÁRIO (5)",
"linha": 271,
"pagina": 3
},
{
"chave": "prov.rescisoes",
"secao": "prov",
"rotulo": "RESCISÕES (6)",
"linha": 272,
"pagina": 3
},
{
"chave": "prov.transf_deb",
"secao": "prov",
"rotulo": "(-) TRANSFERÊNCIA DE PROVISÃO (DÉBITO - DEMISSÃO DE FUNCIONÁRIO POR TRANSFERÊNCIA) (7)",
"linha": 273,
"pagina": 3
},
{
"chave": "prov.nao_acatada",
"secao": "prov",
"rotulo": "DESPESA NÃO ACATADA (Férias, 13º e Rescisão - Competências Anteriores) (8)",
"linha": 274,
"pagina": 3
},
{
"chave": "prov.fim",
"secao": "prov",
"rotulo": "SALDO FINAL (9 = 1+2+3-4-5-6-7+8) - Por Competência",
"linha": 275,
"pagina": 3
},
{
"chave": "invest.ant",
"secao": "invest",
"rotulo": "SALDO ANTERIOR (a)",
"linha": 279,
"pagina": 3
},
{
"chave": "invest.receita",
"secao": "invest",
"rotulo": "RECEITA COM PLANO DE INVESTIMENTO AUTORIZADO PELA SES (b)",
"linha": 280,
"pagina": 3
},
{
"chave": "invest.despesa",
"secao": "invest",
"rotulo": "9. DESPESA COM PLANO DE INVESTIMENTO AUTORIZADO PELA SES (c)",
"linha": 281,
"pagina": 3
},
{
"chave": "invest.9_1",
"secao": "invest",
"rotulo": "9.1 EQUIPAMENTOS",
"linha": 282,
"pagina": 3
},
{
"chave": "invest.9_2",
"secao": "invest",
"rotulo": "9.2 MÓVEIS E UTENSÍLIOS",
"linha": 283,
"pagina": 3
},
{
"chave": "invest.9_3",
"secao": "invest",
"rotulo": "9.3 OBRAS E CONSTRUÇÕES",
"linha": 284,
"pagina": 3
},
{
"chave": "invest.9_4",
"secao": "invest",
"rotulo": "9.4 VEÍCULOS",
"linha": 285,
"pagina": 3
},
{
"chave": "invest.9_5",
"secao": "invest",
"rotulo": "9.5 OUTRAS DESPESAS COM INVESTIMENTOS",
"linha": 286,
"pagina": 3
},
{
"chave": "invest.devolucao",
"secao": "invest",
"rotulo": "DEVOLUÇÃO DE SUPERÁVIT (CONTRATO PLANO DE INVESTIMENTO AUTORIZADO)",
"linha": 287,
"pagina": 3
},
{
"chave": "invest.fim",
"secao": "invest",
"rotulo": "SALDO FINAL = (a) + (b) - (c)",
"linha": 288,
"pagina": 3
},
{
"chave": "rh.limite",
"secao": "rh",
"rotulo": "LIMITE % DE GASTO COM PESSOAL APROVADO EM CONTRATO",
"linha": 292,
"pagina": 3
},
{
"chave": "rh.total",
"secao": "rh",
"rotulo": "TOTAL DAS DESPESAS COM RH (CLT + TERCEIRIZADOS)",
"linha": 293,
"pagina": 3
},
{
"chave": "rh.perc",
"secao": "rh",
"rotulo": "TOTAL RH % EM RELAÇÃO A PARCELA DA RECEITA",
"linha": 294,
"pagina": 3
},
{
"chave": "ensino.proposta",
"secao": "ensino",
"rotulo": "DESPESAS COM ENSINO E PESQUISA CONFORME PROPOSTA DA O.S.S",
"linha": 300,
"pagina": 3
},
{
"chave": "ensino.fim",
"secao": "ensino",
"rotulo": "SALDO FINAL",
"linha": 301,
"pagina": 3
}
];
