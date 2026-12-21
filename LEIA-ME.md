# Sistema GGCCG — Monitoramento Financeiro dos Contratos de Gestão

Gerência de Gestão de Custos dos Contratos de Gestão (GGCCG) · DGMCG · SES-PE
Versão: **Fase 1 (unidades piloto)** · dezembro/2026

O sistema recebe a PCF (Excel + PDF) de cada unidade, lê os valores sozinho, confere o Excel
com o PDF, aplica as regras de conferência e organiza a análise até o parecer e a publicação.

---

## 1. O que vem neste pacote

| Pasta / arquivo | Para que serve |
|---|---|
| `index.html`, `css/`, `js/` | O site (telas e regras). Roda em qualquer hospedagem de site estático (GitHub Pages, dgmcg.com.br). |
| `vendor/` | Bibliotecas usadas no navegador: leitura de Excel (SheetJS), de PDF (pdf.js), OCR (Tesseract) e Supabase. Vão junto com o site, então nada depende de outro endereço. |
| `supabase/migracoes/001_estrutura.sql` | Cria o banco do GGCCG: tabelas, permissões, auditoria e regras de publicação. |
| `supabase/migracoes/002_regras.sql` | Carrega o catálogo das 21 regras de conferência. |
| `supabase/migracoes/003_usuarios.sql` | Gestão de usuários dentro do sistema e proteções de acesso. |
| `supabase/funcoes/gerenciar-usuarios/index.ts` | Função que cadastra, exclui e redefine a senha de usuários (tela Usuários). |
| `supabase/migracoes/004_sugestoes.sql` | Tela Sugestões: tabela, regras de acesso e espaço privado para os anexos. |
| `supabase/migracoes/005_atividades.sql` | Registro de atividades: trilha completa de quem fez o quê, visível só para o administrador. |
| `supabase/funcoes/notificar-sugestao/index.ts` | Função que manda cada sugestão, com os anexos, para o e-mail do desenvolvedor. |
| `supabase/funcoes/sincronizar-unidades/index.ts` | Função que traz unidades, OSS e contratos da base única do SEI Monitor. |
| `supabase/central/vitrine_unidades_ggccg.sql` | Roda no Supabase do **SEI Monitor**: cria a "vitrine" somente leitura da base única. |
| `ferramentas/` | Scripts para atualizar o plano de contas quando sair um modelo novo da PCF. |
| `vendor/licencas/` | Licenças das bibliotecas de terceiros. |

## 2. Para conhecer as telas antes de configurar (modo demonstração)

Com `js/config.js` sem endereço do Supabase, o sistema abre em **modo demonstração**.
Os dados ficam só no navegador. Publique a pasta (ou abra com um servidor local) e use
as quatro unidades piloto de exemplo para registrar PCFs reais e ver o fluxo inteiro.
No topo, "ver como" troca entre os perfis gestora, analista e leitura.

> O site precisa ser aberto por um endereço `http(s)://`. Ele não funciona com um clique duplo no
> `index.html` (`file://`), porque o navegador bloqueia os módulos.

## 3. Implantação (uso real)

### 3.1 Criar o Supabase do GGCCG
1. Em supabase.com, crie um projeto novo com o e-mail reservado para o GGCCG.
2. Abra **SQL Editor**, cole e rode `supabase/migracoes/001_estrutura.sql`.
3. Em seguida, cole e rode `supabase/migracoes/002_regras.sql` e depois `supabase/migracoes/003_usuarios.sql`.

   Os três podem ser rodados de novo sem duplicar nada.
4. Em **Authentication → Providers → Email**, **desligue "Allow new users to sign up"**.
   Assim, só quem você cadastrar entra.

### 3.2 Criar o seu usuário (administrador)
Em **Authentication → Users → Add user → Create new user**, crie **só o seu** usuário (marque
*Auto Confirm User*). O primeiro usuário vira administrador automaticamente. As demais pessoas são
cadastradas dentro do sistema (passo 3.5).

| Perfil | O que pode fazer |
|---|---|
| leitura | Vê painéis e fichas. |
| analista | Registra PCF, decide alertas, lança ajustes, escreve o parecer, envia para parecer. |
| gestora | Tudo do analista, além de: publicar, reabrir, configurar regras e unidades, gerenciar usuários (menos administradores). |
| admin | Tudo, além de: gerenciar administradores, sincronizar unidades e incluir unidade manualmente. |

### 3.3 Ligar o site ao Supabase
Em **Project Settings → API**, copie a *Project URL* e a chave *anon public*. Cole as duas em
`js/config.js` (`SUPABASE_URL` e `SUPABASE_ANON_KEY`). A chave *anon* é pública por natureza.
Quem protege os dados são as regras de acesso criadas pela migração 001.

### 3.4 Publicar o site
Publique a pasta inteira (com `vendor/`) no GitHub Pages ou em
`dgmcg.com.br/sistema-de-gestao/ggccg`. Todos os caminhos são relativos, então funciona em
qualquer subpasta.

### 3.5 Usuários dentro do sistema
1. No Supabase do GGCCG: **Edge Functions → Deploy a new function → Via editor**, nome
   `gerenciar-usuarios`, cole `supabase/funcoes/gerenciar-usuarios/index.ts` e publique. Não há segredos.
2. No sistema, **Cadastros e regras → Usuários → + Novo usuário**: nome, e-mail, perfil e primeiro
   acesso (senha provisória, recomendada, ou convite por e-mail). Na mesma tela: editar nome e perfil,
   suspender o acesso, redefinir senha (provisória ou link) e excluir. Cada pessoa troca a própria senha
   em **Minha senha**, no topo.
3. Proteções (no banco): a gestora não mexe em administradores; ninguém muda o próprio perfil nem se
   exclui; sempre sobra um administrador ativo. Usuário excluído perde o login, mas o nome continua
   no histórico das PCFs.

### 3.6 Ligar à base única do SEI Monitor
1. No Supabase do **SEI Monitor**, rode `supabase/central/vitrine_unidades_ggccg.sql`.
2. No mesmo SQL Editor, cadastre a chave do GGCCG. Troque o texto por uma senha longa:
   ```sql
   insert into cad_vitrine_chaves (sistema, chave_hash)
   values ('ggccg', encode(digest('SUA-CHAVE-LONGA-AQUI', 'sha256'), 'hex'))
   on conflict (sistema) do update set chave_hash = excluded.chave_hash, ativo = true;
   ```
3. No Supabase do **GGCCG**, crie a função **Edge Functions → Deploy a new function → Via editor**.
   Use o nome `sincronizar-unidades` e cole o conteúdo de `supabase/funcoes/sincronizar-unidades/index.ts`.
4. Em **Edge Functions → Secrets**, cadastre:
   - `CENTRAL_URL`: endereço do Supabase do SEI Monitor;
   - `CENTRAL_ANON_KEY`: a chave *anon* do SEI Monitor;
   - `CENTRAL_CHAVE`: a mesma senha longa do passo 2.
5. No sistema, como administrador: **Cadastros e regras → Unidades → Atualizar da base única**.
6. Marque as unidades **Monitoradas** e **Piloto** e indique o analista responsável.

Enquanto a vitrine não estiver no ar, o administrador pode incluir unidades à mão. Use o **mesmo
código** da base única (ex.: `un_001`) para a sincronização reconhecer a unidade depois.

### 3.7 Sugestões de melhoria
Todo usuário ativo vê **Sugestões** no menu lateral e envia melhorias, problemas ou ideias, com até
5 anexos (imagem, PDF, Word ou Excel, até 10 MB cada; um print da tela pode ser colado com Ctrl+V).
Cada pessoa acompanha as próprias sugestões e a resposta. Só o **administrador** vê todas, muda a
situação (nova, em análise, planejada, implementada, não será feita) e responde. Cada sugestão chega
por e-mail em ggccg.sistema@gmail.com.

1. No SQL Editor do GGCCG, rode `supabase/migracoes/004_sugestoes.sql`.
2. Crie uma conta gratuita no **Resend** (resend.com) **com o e-mail ggccg.sistema@gmail.com**, por
   e-mail e senha, e confirme pelo link que chega na caixa de entrada. Em **API Keys → Create API Key**
   (permissão *Sending access*), copie a chave, que começa com `re_`. Ela só aparece uma vez.
3. No Supabase do GGCCG: **Edge Functions → Deploy a new function → Via editor**, nome
   `notificar-sugestao`, cole `supabase/funcoes/notificar-sugestao/index.ts` e publique.
4. Em **Edge Functions → Secrets**, cadastre `RESEND_API_KEY` com a chave do passo 2.
5. Teste: envie uma sugestão pelo sistema. Em **Sugestões → Recebidas**, a coluna **E-mail** mostra
   "enviado" ou, ao passar o mouse, o motivo da falha. Na sugestão, o botão **Tentar enviar de novo**
   repete o envio.

Observações: o plano gratuito do Resend envia até 100 e-mails por dia. Sem domínio próprio, o Resend
só entrega para o e-mail dono da conta; por isso a conta precisa ser a do ggccg.sistema@gmail.com.
Se o primeiro e-mail cair em Spam, marque "Não é spam". Sem a chave, a sugestão é gravada do mesmo
jeito e aparece para o administrador no sistema. No modo treinamento, a sugestão fica só no navegador.

### 3.8 Registro de atividades (administrador)
No SQL Editor do GGCCG, rode `supabase/migracoes/005_atividades.sql`. Não há função nem segredo.
O administrador passa a ver **Registro de atividades** no menu (grupo Gestão): tudo o que cada pessoa
fez, com data e hora, filtros por período, pessoa, área e texto, o detalhe de cada mudança (antes e
depois) e exportação para Excel.

- **Entra no registro:** entrada e saída do sistema (com IP e navegador), primeiro acesso do dia,
  troca de senha; registro, mudança de situação, publicação e exclusão de PCF; ajustes; decisão sobre
  alertas; regras; configuração e inclusão de unidades; sincronização com a base única; cadastro,
  perfil, liberação, senha e exclusão de usuários; sugestões.
- **Registros automáticos** (alertas gerados pela conferência, versão substituída, envio de e-mail,
  mudanças feitas pelo próprio sistema) ficam ocultos até marcar "Mostrar registros automáticos".
- **Ninguém altera nem apaga** o registro pelo sistema. Só o administrador o consulta.
- O que foi feito direto no painel do Supabase (SQL Editor) aparece como **Sistema**.
- O histórico das PCFs, ajustes, alertas, regras, unidades e usuários já vinha sendo gravado desde a
  migração 001, então ele aparece completo. Entradas no sistema e sugestões contam a partir da 005.
- Tentativas de entrada com senha errada não aparecem aqui: veja em **Supabase → Authentication → Logs**.

## 4. Como funciona no dia a dia

1. **Registrar PCF**:
   - escolha a unidade e a competência;
   - informe as datas de entrega e de conferência no SIPEF;
   - anexe o Excel e o PDF;
   - clique em **Ler e conferir**.
2. O sistema faz, nesta ordem:
   - lê o Excel pelo código de cada item;
   - identifica sozinho se o PDF tem texto ou é imagem (se for imagem, faz OCR; leva cerca de 1 minuto);
   - confere os 223 itens do demonstrativo entre Excel e PDF, relendo em resolução maior as linhas que ficaram em dúvida;
   - lê as assinaturas;
   - aplica as regras.
3. **Registrar**: grava os valores, a impressão digital dos dois arquivos e os alertas.
4. **Ficha da PCF**:
   - confirme ou descarte cada alerta (descartar exige justificativa);
   - lance os ajustes formais (glosas);
   - revise a minuta do parecer e copie para o SEI.
5. **Enviar para parecer**. Em seguida, a gestora **publica**. A publicação é recusada enquanto
   houver alerta **bloqueante** que não tenha sido descartado. Depois de publicada, os ajustes ficam travados.
6. **Nova versão**: se a OSS reenviar a PCF, registre de novo. A versão anterior fica guardada
   como "substituída".
7. **Excluir registro** (só para registro feito por engano: arquivo de outra unidade, competência
   errada, duplicidade): exige motivo e justificativa. O registro some das telas e dos cálculos,
   mas fica guardado em **Cadastros e regras → Registros excluídos**, com quem excluiu e quando.
   Se ele tinha substituído uma versão anterior, a anterior volta a valer. Quem exclui: o analista
   que registrou (em análise ou em pendência) ou a gestão (até a fase de parecer). PCF publicada
   não se exclui: a gestora reabre antes.

**Modo treinamento:** botão **Modo treinamento** no topo (ou link na tela de login). O topo fica
amarelo e tudo é gravado só no navegador, com unidades fictícias; nada chega ao banco oficial.
Lá a exclusão apaga de vez. **Zerar treinamento** recomeça do zero; **Voltar ao sistema oficial** sai.

**Resultado oficial:** depois das provisões, como teste (decisão de 30/11/2026). O resultado
antes das provisões aparece como visão de caixa.

**Resultado apurado:**
> receita + ajuste de receita − (despesa após provisões − despesas não acatadas)

## 5. Regras desta fase

Ativas na Fase 1:
- **Documentais:** assinatura, signatários, Excel × PDF, competência e contrato, modelo da PCF, arquivo repetido.
- **Aritméticas:** todos os totais e subtotais do demonstrativo, além das verificações internas da própria planilha.
- **Continuidade:** saldo inicial igual ao final do mês anterior.
- **Consistência:** conta negativa, bloco repetido, faixa histórica.
- **Contratuais:** Indicador 1 e déficit em meses seguidos.

Desligadas, à espera de dados ou de decisão:
- contratado × executado (±10%);
- limite de RH;
- glosas acima de 5%;
- provisões e contas (extratos);
- prazo de entrega.

A gestora liga, desliga e muda a gravidade em **Cadastros e regras → Regras**.

## 6. Testes feitos antes da entrega

- **Excel:** leitura das PCFs reais do HMA de junho e agosto/2026. Os 223 itens foram lidos, nenhum ficou de fora.
- **Conferência Excel × PDF:**
  - PDF de imagem (OCR): 223 de 223 itens iguais em junho e em agosto. Em junho, uma linha foi confirmada pela releitura automática.
  - PDF com texto: 223 de 223, em menos de 1 segundo.
- **Regras:** reproduziram os achados conhecidos e detectaram uma divergência plantada de propósito:
  - diferença de R$ 18,01 nas aplicações de junho para julho;
  - conta corrente negativa;
  - fornecedores repetidos;
  - assinatura da responsável ausente.
- **Banco de dados:** permissões testadas por perfil:
  - leitor não registra;
  - analista não publica;
  - ninguém publica com bloqueante em aberto;
  - nada é apagado;
  - conta nova nasce bloqueada.
- **Ponta a ponta:** feito no navegador, no modo demonstração e com uma API igual à do Supabase. Cobriu login, registro de três versões, decisão de alertas, ajuste, parecer, publicação, auditoria e sincronização com a base única (inclusive recusa de chave errada).

## 7. Próximas fases (já previstas na estrutura)

- **Fase 2:**
  - extratos das três contas;
  - provisão futura (conta do FES);
  - planilha de custos (contratado × executado);
  - descontos e compensações com repasse integral × líquido;
  - relatório trimestral da CTAI.
- **Fase 3:** rede inteira (47 unidades, núcleos e emendas) e migração do histórico de 2026.
- **Fase 4:** custeio sazonal, novos indicadores, integração com o SIPEF.

## 8. Atualizar o site depois de configurado
Ao subir uma versão nova dos arquivos para o GitHub, **não suba `js/config.js`**: ele está vazio no
pacote e apagaria o endereço e a chave do Supabase (o sistema voltaria ao modo demonstração).

## 9. Quando sair um modelo novo da PCF
Rode `ferramentas/gera_plano.py <pcf_modelo_novo.xlsx> js/nucleo/plano-contas.js` (Python 3 com
openpyxl). Depois, ajuste no script as linhas fixas que mudaram de lugar. O leitor procura pelo
**rótulo e pelo código**, então inclusões ou exclusões simples de linhas não quebram a leitura.
