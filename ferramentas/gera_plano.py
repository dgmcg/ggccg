# Gera js/nucleo/plano-contas.js a partir do modelo REV.10 V5 (PCF HMA ago/2026)
import openpyxl, re, json, sys, warnings; warnings.filterwarnings('ignore')
f=sys.argv[1]; out=sys.argv[2]
ws=openpyxl.load_workbook(f,data_only=True)['CONTÁBIL- FINANCEIRA ']
fixos={ # linha do modelo -> (chave, secao)
12:'rec.repasse_cg',13:'rec.repasse_odonto',14:'rec.repasse_ensino',15:'rec.plano_invest',16:'rec.programas_especiais',
17:'rec.adm_central',18:'rec.desconto',19:'rec.total_repasses',20:'rec.rend_aplic',21:'rec.rend_aplic_invest',22:'rec.reembolso',
23:'rec.recursos_externos',24:'rec.convenios',25:'rec.outras',26:'rec.transf_provisao',27:'rec.total_outras',28:'rec.total',
183:'res.desp_antes',184:'res.resultado_antes',185:'res.saldo_prov_mes',186:'res.desp_apos',187:'res.resultado_apos',
188:'res.devolucao_superavit',189:'res.ressarcimento_deficit',190:'res.turnover',
206:'caixa.ini',207:'caixa.deb',208:'caixa.cred',209:'caixa.fim',
213:'cc.ini',214:'cc.deb',215:'cc.cred',216:'cc.fim',
221:'aplic.ini',222:'aplic.resg',223:'aplic.aplic',224:'aplic.rend',225:'aplic.trib',226:'aplic.fim',228:'disp.total',
233:'empr.concedidos',234:'empr.receb_concedidos',235:'empr.recebidos',236:'empr.pag_recebidos',
242:'estoque.insumos',243:'estoque.materiais',244:'estoque.invest',245:'estoque.fim',
250:'pagar_pessoal.ordenados',251:'pagar_pessoal.encargos',252:'pagar_pessoal.beneficios',253:'pagar_pessoal.total',
257:'fornec.venc_mes',258:'fornec.venc_ant',259:'fornec.vencer_prox',260:'fornec.vencer_post',261:'fornec.total',263:'pagar.total',
267:'prov.ini',268:'prov.transf_cred',269:'prov.mes',270:'prov.ferias',271:'prov.decimo',272:'prov.rescisoes',273:'prov.transf_deb',274:'prov.nao_acatada',275:'prov.fim',
279:'invest.ant',280:'invest.receita',281:'invest.despesa',282:'invest.9_1',283:'invest.9_2',284:'invest.9_3',285:'invest.9_4',286:'invest.9_5',287:'invest.devolucao',288:'invest.fim',
292:'rh.limite',293:'rh.total',294:'rh.perc',300:'ensino.proposta',301:'ensino.fim'}
secoes={ # linha -> secao (cabeçalhos)
11:'receita',30:'despesa',101:'despesa',204:'caixa',211:'cc',219:'aplic',231:'empr',240:'estoque',248:'pagar_pessoal',255:'fornec',265:'prov',277:'invest',290:'rh',298:'ensino'}
pag=lambda r: 1 if r<94 else (2 if r<195 else 3)
itens=[]; cab=[]
sec=None
for r in range(1,306):
    lab=ws.cell(r,3).value
    if r in secoes:
        sec=secoes[r]; cab.append({'linha':r,'secao':sec,'rotulo':re.sub(r'\s+',' ',str(lab).strip())}); continue
    if not isinstance(lab,str) or not lab.strip(): continue
    rot=re.sub(r'\s+',' ',lab.strip())
    if r in fixos:
        k=fixos[r]; s=k.split('.')[0]
        s={'rec':'receita','res':'resultado','disp':'aplic','pagar':'fornec'}.get(s,s)
        itens.append({'chave':k,'secao':s,'rotulo':rot,'linha':r,'pagina':pag(r)}); continue
    if sec=='despesa' and r<=182:
        m=re.match(r'^(\d+(?:\.\d+)*)\.?\s+(.*)$',rot)
        if m:
            cod=m.group(1); 
            itens.append({'chave':'desp.'+cod,'secao':'despesa','codigo':cod,'rotulo':rot,'linha':r,'pagina':pag(r),'nivel':cod.count('.')+1})
# pais das despesas
cods={i['codigo'] for i in itens if i.get('codigo')}
for i in itens:
    c=i.get('codigo')
    if c and '.' in c:
        p=c.rsplit('.',1)[0]
        if p in cods: i['pai']='desp.'+p
js='// Gerado por gera_plano.py a partir do modelo "PCF - Fevereiro/2026 - Revisão 10 - V5". Não editar à mão.\n'
js+='export const MODELO_PCF = "REV10-V5";\n'
js+='export const CABECALHOS = '+json.dumps(cab,ensure_ascii=False,indent=0)+';\n'
js+='export const ITENS = '+json.dumps(itens,ensure_ascii=False,indent=0)+';\n'
open(out,'w',encoding='utf-8').write(js)
print(len(itens),'itens', sum(1 for i in itens if i.get('codigo')),'despesas')
