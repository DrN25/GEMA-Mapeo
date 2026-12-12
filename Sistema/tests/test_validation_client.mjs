/** Offline contract/race tests: no HTTP, SQL or running app required. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { readFileSync, mkdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import vm from 'node:vm';

const here = path.dirname(fileURLToPath(import.meta.url));
const frontend = path.resolve(here, '../frontend');
const cache = path.join(here, '.cache/validation');
mkdirSync(cache, { recursive: true });
execFileSync(process.execPath, [path.join(frontend, 'node_modules/typescript/bin/tsc'),
  'src/services/validationApi.ts', 'src/services/pltValidationApi.ts', 'src/services/pltPositiveValidationApi.ts', 'src/services/pltIdentityValidationApi.ts', 'src/hooks/usePltIdentityValidation.ts', 'src/services/pltLoadValidationApi.ts', 'src/hooks/usePltLoadValidation.ts', 'src/hooks/usePltPositiveValidation.ts', 'src/hooks/usePltCatalogOptions.ts', 'src/features/grid/columnsDefinition.ts', 'src/hooks/usePltCatalogValidation.ts', 'src/hooks/useWindowValidation.ts', 'src/utils/rmrCalculator.ts', 'src/utils/mandatoryRules.ts', 'src/utils/numericDisplay.ts', 'src/utils/pltQaQcRules.ts',
  '--module', 'commonjs', '--outDir', cache, '--target', 'es2022', '--skipLibCheck',
  '--esModuleInterop', '--ignoreConfig', '--types', 'react'], { cwd: frontend, stdio: 'inherit' });
const require = createRequire(import.meta.url);
const { validateWindows, validationErrorMessage } = require(path.join(cache, 'services/validationApi.js'));
globalThis.localStorage = { getItem: () => 'test-token' };

test('preview sends auth and correlates the exact request', async () => {
  globalThis.fetch = async (url, options) => {
    const body = JSON.parse(options.body);
    assert.equal(options.headers.Authorization, 'Bearer test-token');
    assert.ok(url.endsWith('/api/validation/windows/preview'));
    return { ok: true, status: 200, json: async () => ({ ...body, ruleset_version: 'v1', windows: [{ client_id: 'A', can_save: true, issues: [], ruleset_version: 'v1' }] }) };
  };
  assert.equal((await validateWindows('', [{ header: { celda: 'A' }, joints: [] }])).windows[0].can_save, true);
});

test('wrong revision and HTTP failures never approve a draft', async () => {
  globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => ({ request_id: 'old', windows: [{}] }) });
  await assert.rejects(validateWindows('', [{ header: {}, joints: [] }]));
  globalThis.fetch = async () => ({ ok: false, status: 422 });
  await assert.rejects(validateWindows('', [{ header: {}, joints: [] }]), /HTTP 422/);
  globalThis.fetch = async () => { throw new Error('offline'); };
  await assert.rejects(validateWindows('', [{ header: {}, joints: [] }]), /offline/);
});

test('structured save errors remain readable', () => {
  assert.equal(validationErrorMessage({ issues: [{ message: 'Campo requerido' }] }, 'fallback'), 'Campo requerido');
  assert.equal(validationErrorMessage('Error anterior', 'fallback'), 'Error anterior');
  assert.equal(validationErrorMessage([{ msg: 'schema' }], 'fallback'), 'fallback');
});

test('PLT required fields and severity policy remain independent', () => {
  const plt = require(path.join(cache, 'utils/mandatoryRules.js'));
  assert.equal(plt.validatePltEnsayosList([]).length, 0);
  const expectedMandatoryCount = Object.values(plt.MANDATORY_FIELD_RULES.pltEnsayos).filter(Boolean).length;
  assert.equal(expectedMandatoryCount, 19);
  assert.equal(plt.validatePltEnsayosList([{}]).length, expectedMandatoryCount);
  assert.equal(plt.isBlockingValidationAlert('ADVERTENCIA'), false);
  assert.equal(plt.isBlockingValidationAlert('VACIO'), true);
});

function hookHarness() {
  let state = { key: '' }, effect, timer, cleanup;
  const requests = [];
  const module = { exports: {} };
  const react = {
    useState: () => [state, value => { state = value; }],
    useEffect: fn => { effect = fn; },
  };
  vm.runInNewContext(readFileSync(path.join(cache, 'hooks/useWindowValidation.js'), 'utf8'), {
    module, exports: module.exports, AbortController, Error,
    setTimeout: fn => { timer = fn; return 1; }, clearTimeout: () => {},
    require: name => name === 'react' ? react : { validateWindows: () => new Promise((resolve, reject) => requests.push({ resolve, reject })) },
  });
  return {
    render: draft => module.exports.useWindowValidation('', draft, true),
    dispatch: () => { cleanup?.(); cleanup = effect(); timer(); }, requests,
  };
}
const flush = () => new Promise(resolve => setImmediate(resolve));
test('late response cannot replace the current draft or approve an edited one', async () => {
  const h = hookHarness();
  const a = { header: { celda: 'A' }, joints: [] }, b = { header: { celda: 'B' }, joints: [] };
  assert.equal(h.render(a).pending, true); h.dispatch();
  assert.equal(h.render(b).pending, true); h.dispatch();
  h.requests[1].resolve({ windows: [{ client_id: 'B', can_save: true }] }); await flush();
  assert.equal(h.render(b).result.client_id, 'B');
  h.requests[0].resolve({ windows: [{ client_id: 'A', can_save: true }] }); await flush();
  assert.equal(h.render(b).result.client_id, 'B');
  assert.equal(h.render({ ...b, header: { celda: 'B', altura: 0 } }).result, undefined);
});

test('offline hook retains no stale approval', async () => {
  const h = hookHarness(), draft = { header: { celda: 'A' }, joints: [] };
  h.render(draft); h.dispatch(); h.requests[0].reject(new Error('offline')); await flush();
  assert.equal(h.render(draft).result, undefined);
  assert.equal(h.render(draft).error, 'offline');
});

test('Python GSI subgraph matches the editor across mixed families and materials', () => {
  const venvRel = process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python';
  const python = [
    path.resolve(here, '../backend/.venv', venvRel),
    path.resolve(here, '../backend/venv', venvRel),
  ].find(p => existsSync(p)) || 'python';
  const code = `
import json, random
from app.core import catalogs as c
from app.validation.derived import effective_gsi
from app.validation.context import CAMPAIGNS
random.seed(27)
fixtures=[]
for size in [0,1,2,4,9,20,50]:
 for trial in range(10):
  rows=[]
  for i in range(size):
   rows.append(dict(id=i,familia=random.randint(1,9),n_estructuras=random.choice([-1,1,2,5]),espaciamiento=random.choice([-1,0,.01,.3,1,2]),continuidad=random.choice([-1,0,.5,2,5,15,25]),abertura=random.choice([-1,0,.05,.1,.9,1,5]),espesor=random.choice([-1,0,1,5,10]),alteracion=random.choice(['f','d','m','s','-1']),rugosidad=random.randint(1,9),relleno1=random.choice(['c','si','cl','-1']),relleno2=random.choice(['-1',None,'c','cl'])))
  fixtures.append(dict(rows=rows,expected=effective_gsi(rows)))
catalog=dict(campaigns=[dict(id=id,label=f'Campaña {year}') for id,year in CAMPAIGNS],lithology_full=[],agua=[],resistencia=[],estructura=[],forma=[],relleno=c.RELLENO_DISPLAY_CATALOG,alteracion=c.ALTERACION_DISPLAY_CATALOG,rugosidad=c.RUGOSIDAD_DISPLAY_CATALOG)
print(json.dumps(dict(fixtures=fixtures,catalog=catalog)))
`;
  const data = JSON.parse(execFileSync(python, ['-c', code], { cwd: path.resolve(here, '../backend'), encoding: 'utf8' }));
  require(path.join(cache, 'utils/catalogData.js')).initCatalogs(data.catalog);
  const campaigns = require(path.join(cache, 'utils/campaniasCatalog.js'));
  assert.equal(campaigns.getCampaniaIdFromYear(2022), 3);
  assert.equal(campaigns.getCampaniaYear(3), 2022);
  const calc = require(path.join(cache, 'utils/rmrCalculator.js'));
  for (const [index, fixture] of data.fixtures.entries()) {
    const value = calc.calculateWindowGeomec({ celda: 'TEST', largo: 20 }, fixture.rows);
    assert.equal(value.rqd_est, fixture.expected.rqd_est, `RQD fixture ${index}`);
    assert.equal(value.condicion_rating_89, fixture.expected.condicion_rating_89, `JCond fixture ${index}`);
    assert.equal(calc.suggestGsiVisual(value.rqd_est, value.condicion_rating_89), fixture.expected.gsi_visual, `GSI fixture ${index}`);
  }
});


test('numeric display preserves doubtful raw values and formats actual numbers', () => {
  const {formatNumericDisplay} = require(path.join(cache, 'utils/numericDisplay.js'));
  for(const [value,expected] of [[12.345,'12.35'],[0,'0.00'],[undefined,'\u2014'],[null,'\u2014'],
                                ['BAD','BAD'],['1,25','1,25'],[true,'true'],[Infinity,'Infinity']]) {
    assert.equal(formatNumericDisplay(value),expected);
  }
});


test('captured PLT catalog alerts survive transport without local evaluation', async()=>{
  const baseline=JSON.parse(readFileSync(path.join(here,'../backend/tests/fixtures/plt_ui_catalog_before_ssot.json'),'utf8'));
  const api=require(path.join(cache,'services/pltValidationApi.js'));
  for(const fixture of baseline.cases){
    globalThis.fetch=async(url,options)=>{
      const body=JSON.parse(options.body);
      assert.deepEqual(body.rows,api.pltCatalogRows(fixture.rows));
      return {ok:true,json:async()=>({...body,status:'complete',coverage:[...api.PLT_CATALOG_IDS],row_count:body.rows.length,issues:fixture.expected,ruleset_version:'captured'})};
    };
    assert.deepEqual((await api.validatePltCatalogs('',fixture.rows)).issues,fixture.expected);
  }
});


test('PLT load projection and prior warning alerts survive remote transport',async()=>{
  const baseline=JSON.parse(readFileSync(path.join(here,'../backend/tests/fixtures/plt_ui_load_before_ssot.json'),'utf8'));
  const api=require(path.join(cache,'services/pltLoadValidationApi.js'));
  const {validatePltQAQC}=require(path.join(cache,'utils/pltQaQcRules.js'));
  for(const fixture of baseline.cases){
    assert.deepEqual(api.pltLoadRows(fixture.rows).map(({fuerza_p})=>({fuerza_p})),fixture.projected);
    assert.ok(validatePltQAQC(fixture.rows,null).every(a=>!api.PLT_LOAD_IDS.includes(a.ruleId)));
    globalThis.fetch=async(url,options)=>{
      assert.ok(url.endsWith('/api/validation/plt/load/preview'));assert.equal(options.headers.Authorization,'Bearer test-token');
      const body=JSON.parse(options.body);assert.deepEqual(body.rows.map(({fuerza_p})=>({fuerza_p})),fixture.projected);
      return {ok:true,json:async()=>({...body,status:'complete',coverage:[...api.PLT_LOAD_COVERAGE],row_count:body.rows.length,issues:fixture.expected,ruleset_version:'load-captured'})};
    };
    assert.deepEqual((await api.validatePltLoad('',fixture.rows)).issues,fixture.expected);
  }
});


test('fresh PLT review carries prepared mapping context without changing the source header',async()=>{
  const api=require(path.join(cache,'services/pltIdentityValidationApi.js'));
  const header={celda:'CE-LL',este_from:'10',este_to:20,norte_from:30,norte_to:40,cota_from:100,cota_to:110};
  const before=JSON.stringify(header);let sent;
  globalThis.fetch=async(url,options)=>{sent=JSON.parse(options.body);return {ok:true,json:async()=>({...sent,status:'complete',coverage:[...api.PLT_SAMPLE_COVERAGE],row_count:1,issues:[],ruleset_version:'mapping-save'})}};
  await api.validatePltIdentity('',[{celda_mapeo:'CELL',este:15}],undefined,'plt_save',header);
  assert.equal(sent.operation,'plt_save');assert.equal(sent.mapping_header.cell_key,'CELL');
  assert.deepEqual(sent.mapping_header.este_from,{value:10,display:'10'});assert.equal(JSON.stringify(header),before);
});


test('PLT positivity keeps the captured JS preparation and transports prior alerts', async()=>{
  const baseline=JSON.parse(readFileSync(path.join(here,'../backend/tests/fixtures/plt_ui_positive_before_ssot.json'),'utf8'));
  const api=require(path.join(cache,'services/pltPositiveValidationApi.js'));
  const {validatePltQAQC}=require(path.join(cache,'utils/pltQaQcRules.js'));
  for(const fixture of baseline.cases){
    assert.deepEqual(api.pltPositiveRows(fixture.rows),fixture.projected);
    assert.ok(validatePltQAQC(fixture.rows,null).every(a=>!api.PLT_POSITIVE_IDS.includes(a.ruleId)));
    globalThis.fetch=async(url,options)=>{
      assert.ok(url.endsWith('/api/validation/plt/positive/preview'));
      assert.equal(options.headers.Authorization,'Bearer test-token');
      const body=JSON.parse(options.body);assert.deepEqual(body.rows,fixture.projected);
      return {ok:true,json:async()=>({...body,status:'complete',coverage:[...api.PLT_POSITIVE_IDS],row_count:body.rows.length,issues:fixture.expected,ruleset_version:'captured-positive'})};
    };
    assert.deepEqual((await api.validatePltPositive('',fixture.rows)).issues,fixture.expected);
  }
});


test('PLT identity preserves previous string preparation and alert transport',async()=>{
  const baseline=JSON.parse(readFileSync(path.join(here,'../backend/tests/fixtures/plt_ui_identity_before_ssot.json'),'utf8'));
  const api=require(path.join(cache,'services/pltIdentityValidationApi.js'));
  const {validatePltQAQC}=require(path.join(cache,'utils/pltQaQcRules.js'));
  for(const fixture of baseline.cases){
    assert.deepEqual(api.pltIdentityRows(fixture.rows).map(({cell,sample,code})=>({cell,sample,code})),fixture.projected);
    assert.ok(validatePltQAQC(fixture.rows,null).every(a=>!api.PLT_IDENTITY_IDS.includes(a.ruleId)));
    globalThis.fetch=async(url,options)=>{
      assert.ok(url.endsWith('/api/validation/plt/identity/preview'));assert.equal(options.headers.Authorization,'Bearer test-token');
      const body=JSON.parse(options.body);assert.deepEqual(body.rows.map(({cell,sample,code})=>({cell,sample,code})),fixture.projected);
      return {ok:true,json:async()=>({...body,status:'complete',coverage:[...api.PLT_SAMPLE_COVERAGE],row_count:body.rows.length,issues:fixture.expected,ruleset_version:'identity-captured'})};
    };
    assert.deepEqual((await api.validatePltIdentity('',fixture.rows)).issues,fixture.expected);
  }
  // Characterize the existing derivation, not approval of silently repairing imported codes.
  const {applyPltFormulas}=require(path.join(cache,'utils/geomecColumns.js'));
  const raw={celda_mapeo:'CELL',muestra:'A',codigo_muestra:'WRONG'};
  assert.equal(applyPltFormulas(raw).codigo_muestra,'CELLA');assert.equal(raw.codigo_muestra,'WRONG');
});


test('PLT groups retain prior JS keys, output and remote transport without local evaluation',async()=>{
  const baseline=JSON.parse(readFileSync(path.join(here,'../backend/tests/fixtures/plt_ui_groups_before_ssot.json'),'utf8'));
  const api=require(path.join(cache,'services/pltIdentityValidationApi.js'));
  const {validatePltQAQC}=require(path.join(cache,'utils/pltQaQcRules.js'));
  for(const fixture of baseline.cases){
    const projected=api.pltIdentityRows(fixture.rows);assert.deepEqual(projected.map(({group_key,display_cell,sample})=>({group_key,display_cell,sample})),fixture.projected);
    assert.ok(validatePltQAQC(fixture.rows,null).every(a=>!api.PLT_GROUP_IDS.includes(a.ruleId)));
    globalThis.fetch=async(url,options)=>{
      const body=JSON.parse(options.body);assert.deepEqual(body.rows,projected);
      return {ok:true,json:async()=>({...body,status:'complete',coverage:[...api.PLT_SAMPLE_COVERAGE],row_count:body.rows.length,issues:fixture.expected,ruleset_version:'group-captured'})};
    };
    assert.deepEqual((await api.validatePltIdentity('',fixture.rows)).issues,fixture.expected);
  }
});


test('PLT duplicate coordinates retain prior projection and remote alerts without local emission',async()=>{
  const baseline=JSON.parse(readFileSync(path.join(here,'../backend/tests/fixtures/plt_ui_coordinate_duplicates_before_ssot.json'),'utf8'));
  const api=require(path.join(cache,'services/pltIdentityValidationApi.js'));
  const {validatePltQAQC}=require(path.join(cache,'utils/pltQaQcRules.js'));
  for(const fixture of baseline.cases){
    const projected=api.pltIdentityRows(fixture.rows);
    assert.deepEqual(projected.map(({group_key,display_cell,coordinates})=>({group_key,display_cell,coordinates})),fixture.projected);
    assert.ok(validatePltQAQC(fixture.rows,null).every(a=>!api.PLT_COORDINATE_IDS.includes(a.ruleId)));
    globalThis.fetch=async(url,options)=>{
      const body=JSON.parse(options.body);assert.deepEqual(body.rows,projected);
      return {ok:true,json:async()=>({...body,status:'complete',coverage:[...api.PLT_SAMPLE_COVERAGE],row_count:body.rows.length,issues:fixture.expected,ruleset_version:'coordinates-captured'})};
    };
    assert.deepEqual((await api.validatePltIdentity('',fixture.rows)).issues,fixture.expected);
  }
});


test('PLT local mandatory policy keeps optional lithologies and its sentinel differences', () => {
  const {MANDATORY_FIELD_RULES,validatePltEnsayosList}=require(path.join(cache,'utils/mandatoryRules.js'));
  const row=Object.fromEntries(Object.entries(MANDATORY_FIELD_RULES.pltEnsayos).filter(([,required])=>required).map(([key])=>[key,'VALUE']));
  row.fuerza_p=10;
  assert.deepEqual(validatePltEnsayosList([{...row,litologia_2:null,litologia_3:null,ejecutado_por:null,diametro_equivalente:null}]),[]);
  assert.deepEqual(validatePltEnsayosList([{...row,fecha_ensayo:'N/A'}]),[]);
  const sentinel=validatePltEnsayosList([{...row,este:-1}]);
  assert.deepEqual(sentinel.map(i=>i.fieldKey),['este']);
  const observed=validatePltEnsayosList([{...row,fuerza_p:65,observaciones:''}]);
  assert.deepEqual(observed,[]); // Conditional observations now come from the backend.
});


const pltApi = require(path.join(cache,'services/pltValidationApi.js'));
function pltResponse(body, changes={}) {
  return {request_id:body.request_id,draft_revision:body.draft_revision,status:'complete',coverage:[...pltApi.PLT_CATALOG_IDS],
    row_count:body.rows.length,issues:[],ruleset_version:'plt-test',...changes};
}
test('PLT catalogs project raw strings and require exact coverage and correlation', async()=>{
  const rows=[{tipo_fractura:' BAD ',direccion_rotura:'Pá',fuerza_p:30}];const before=JSON.stringify(rows);
  globalThis.fetch=async(url,options)=>{
    assert.ok(url.endsWith('/api/validation/plt/catalogs/preview'));assert.equal(options.headers.Authorization,'Bearer test-token');
    const body=JSON.parse(options.body);assert.equal(body.operation,'plt_save');
    assert.deepEqual(body.rows,[{tipo_fractura:'BAD',direccion_rotura:'Pá'}]);
    return {ok:true,json:async()=>pltResponse(body)};
  };
  assert.deepEqual((await pltApi.validatePltCatalogs('',rows,undefined,'plt_save')).issues,[]);
  assert.equal(JSON.stringify(rows),before);
  for(const change of [{request_id:'old'},{draft_revision:-1},{status:'partial'},{row_count:0},
    {coverage:[]},{coverage:[pltApi.PLT_CATALOG_IDS[0],pltApi.PLT_CATALOG_IDS[0]]},{ruleset_version:''},
    {issues:[{fieldId:'plt-tipo_fractura-99',type:'CRITICA',ruleId:pltApi.PLT_CATALOG_IDS[0],message:'bad',section:'ENSAYOS PLT IRREGULARES'}]}]){
    globalThis.fetch=async(url,options)=>({ok:true,json:async()=>pltResponse(JSON.parse(options.body),change)});
    await assert.rejects(pltApi.validatePltCatalogs('',rows));
  }
  globalThis.fetch=async()=>({ok:false,status:503});await assert.rejects(pltApi.validatePltCatalogs('',rows),/HTTP 503/);
  globalThis.fetch=async()=>{throw new Error('offline')};await assert.rejects(pltApi.validatePltCatalogs('',rows),/offline/);
});

test('PLT migrated catalogs no longer emit locally and retain raw sentinels in transport',()=>{
  const {validatePltQAQC,PLT_QAQC_RULE_REGISTRY}=require(path.join(cache,'utils/pltQaQcRules.js'));
  const issues=validatePltQAQC([{tipo_fractura:'BAD',direccion_rotura:'BAD'}],null);
  assert.ok(issues.every(i=>!pltApi.PLT_CATALOG_IDS.includes(i.ruleId)));
  for(const id of pltApi.PLT_CATALOG_IDS)assert.equal(PLT_QAQC_RULE_REGISTRY[id],undefined);
  assert.deepEqual(pltApi.pltCatalogRows([{tipo_fractura:-1,direccion_rotura:false}]),[{tipo_fractura:'-1',direccion_rotura:'false'}]);
});

test('PLT hook rejects a late response, invalidates immediately and preserves errors',async()=>{
  let state={key:''},effect,timer,cleanup;const requests=[];const module={exports:{}};
  const react={useState:()=>[state,value=>{state=value}],useEffect:fn=>{effect=fn}};
  vm.runInNewContext(readFileSync(path.join(cache,'hooks/usePltCatalogValidation.js'),'utf8'),{
    module,exports:module.exports,AbortController,Error,setTimeout:fn=>{timer=fn;return 1},clearTimeout:()=>{},
    require:name=>name==='react'?react:{pltCatalogRows:pltApi.pltCatalogRows,validatePltCatalogs:()=>new Promise((resolve,reject)=>requests.push({resolve,reject}))},
  });
  const render=(value,enabled=true)=>module.exports.usePltCatalogValidation('',[{tipo_fractura:value}],enabled);
  const dispatch=()=>{cleanup?.();cleanup=effect();timer()};
  assert.equal(render('BAD').pending,true);dispatch();assert.equal(render('M').result,undefined);dispatch();
  requests[1].resolve({issues:[]});await flush();assert.equal(render('M').pending,false);
  requests[0].resolve({issues:[{message:'obsolete'}]});await flush();assert.equal(render('M').result.issues.length,0);
  assert.equal(render('E').result,undefined);dispatch();requests[2].reject(new Error('offline'));await flush();
  assert.equal(render('E').error,'offline');assert.equal(render('E',false).error,undefined);
});


test('PLT editor choices load with auth and reject incomplete or malformed catalogs', async()=>{
  const fixture=JSON.parse(readFileSync(path.join(here,'fixtures/ssot_plt_catalog_preview.json'),'utf8'));
  globalThis.fetch=async(url,options)=>{
    assert.ok(url.endsWith('/api/validation/plt/catalogs'));
    assert.equal(options.headers.Authorization,'Bearer test-token');
    return {ok:true,json:async()=>structuredClone(fixture.catalog)};
  };
  const data=await pltApi.loadPltCatalogs('');const choices=pltApi.pltCatalogOptions(data);
  assert.deepEqual(choices.direccion_rotura,fixture.catalog.rules.find(r=>r.field==='direccion_rotura').parameters.allowed);
  choices.direccion_rotura.push('LOCAL_CHANGE');
  assert.ok(!data.rules.find(r=>r.field==='direccion_rotura').parameters.allowed.includes('LOCAL_CHANGE'));
  const mutations=[d=>{d.schema_version='unknown'},d=>{d.ruleset_version=''},d=>{d.rules.pop()},
    d=>{d.rules[1]=d.rules[0]},d=>{d.rules[0].field='other'},d=>{d.rules[0].enabled='yes'},
    d=>{d.rules[0].parameters.allowed=[]},d=>{d.rules[0].parameters.allowed=[42]},
    d=>{d.rules[0].parameters.allowed=['M','m']},d=>{d.rules[0].parameters.allowed=[' M ']},
    d=>{d.rules[0].scope=[1]},d=>{d.rules[0].operations=null}];
  for(const mutate of mutations){
    const changed=structuredClone(fixture.catalog);mutate(changed);
    globalThis.fetch=async()=>({ok:true,json:async()=>changed});await assert.rejects(pltApi.loadPltCatalogs(''));
  }
  globalThis.fetch=async()=>({ok:false,status:404});await assert.rejects(pltApi.loadPltCatalogs(''),/HTTP 404/);
  globalThis.fetch=async()=>{throw new Error('offline')};await assert.rejects(pltApi.loadPltCatalogs(''),/offline/);
});

test('PLT columns use only remote choices, preserve source schemas and leave other editors available',()=>{
  const {getPltGridColumns}=require(path.join(cache,'features/grid/columnsDefinition.js'));
  const original=getPltGridColumns();const snapshot=JSON.stringify(original);
  for(const field of ['direccion_rotura','tipo_fractura']){
    assert.equal(original.find(c=>c.id===field).editor,'none');assert.deepEqual(original.find(c=>c.id===field).options,[]);
  }
  const options={direccion_rotura:['REMOTE','N/A'],tipo_fractura:['REMOTE_FRACTURE']};
  const current=getPltGridColumns(options);
  for(const field of Object.keys(options)){
    const column=current.find(c=>c.id===field);assert.equal(column.editor,'select');assert.deepEqual(column.options,options[field]);
    column.options.push('LOCAL');assert.ok(!options[field].includes('LOCAL'));
  }
  assert.equal(original.find(c=>c.id==='observaciones').editor,'text');
  assert.equal(JSON.stringify(original),snapshot);
  const legacy=require(path.join(cache,'utils/geomecColumns.js'));
  assert.equal(legacy.CAT_DIRECCION_ROTURA,undefined);assert.equal(legacy.CAT_TIPO_FRACTURA,undefined);
});

test('PLT choices hook clears stale choices, retries errors and ignores an old API response',async()=>{
  const slots=[];let index=0,effect,cleanup;const requests=[];const module={exports:{}};
  const react={useState:initial=>{
    const slot=index++;if(!(slot in slots))slots[slot]=initial;
    return [slots[slot],value=>{slots[slot]=typeof value==='function'?value(slots[slot]):value}];
  },useEffect:fn=>{effect=fn},useMemo:fn=>fn()};
  vm.runInNewContext(readFileSync(path.join(cache,'hooks/usePltCatalogOptions.js'),'utf8'),{
    module,exports:module.exports,AbortController,Error,
    require:name=>name==='react'?react:{loadPltCatalogs:(base,signal)=>new Promise((resolve,reject)=>requests.push({base,signal,resolve,reject})),pltCatalogOptions:pltApi.pltCatalogOptions},
  });
  const render=base=>{index=0;return module.exports.usePltCatalogOptions(base)};
  const dispatch=()=>{cleanup?.();cleanup=effect()};
  const fixture=JSON.parse(readFileSync(path.join(here,'fixtures/ssot_plt_catalog_preview.json'),'utf8')).catalog;
  assert.equal(render('A').options,undefined);dispatch();assert.equal(render('B').options,undefined);dispatch();
  assert.ok(requests[0].signal.aborted);
  requests[1].resolve(fixture);await flush();assert.ok(render('B').options.direccion_rotura.includes('N/A'));
  requests[0].resolve({rules:[]});await flush();assert.ok(render('B').options.direccion_rotura.includes('N/A'));
  assert.equal(render('C').options,undefined);dispatch();requests[2].reject(new Error('offline'));await flush();
  const failed=render('C');assert.equal(failed.error,'offline');assert.equal(failed.options,undefined);
  failed.retry();assert.equal(render('C').error,undefined);dispatch();requests[3].resolve(fixture);await flush();
  assert.equal(render('C').pending,false);assert.ok(render('C').options.tipo_fractura.length);
});


test('PLT positivity requires matching coverage, field identity and fresh response', async()=>{
  const api=require(path.join(cache,'services/pltPositiveValidationApi.js'));
  const row={espesor_d:0,fuerza_p:10};const before=JSON.stringify(row);
  const response=(body,changes={})=>({...body,status:'complete',coverage:[...api.PLT_POSITIVE_IDS],row_count:body.rows.length,issues:[],ruleset_version:'positive-test',...changes});
  globalThis.fetch=async(url,options)=>{const body=JSON.parse(options.body);assert.equal(body.operation,'plt_save');return{ok:true,json:async()=>response(body)}};
  assert.deepEqual((await api.validatePltPositive('',[row],undefined,'plt_save')).issues,[]);assert.equal(JSON.stringify(row),before);
  const validIssue={fieldId:'plt-espesor_d-0',type:'CRITICA',ruleId:'PLT_DIMENSION_NO_POSITIVA',message:'bad',section:'ENSAYOS PLT IRREGULARES'};
  for(const changes of [{request_id:'old'},{draft_revision:-1},{status:'partial'},{coverage:[]},{coverage:['PLT_DIMENSION_NO_POSITIVA','PLT_DIMENSION_NO_POSITIVA']},
    {row_count:0},{ruleset_version:''},{issues:[{...validIssue,fieldId:'plt-fuerza_p-0'}]},
    {issues:[{...validIssue,fieldId:'plt-espesor_d-1'}]},{issues:[{...validIssue,type:'UNKNOWN'}]}]){
    globalThis.fetch=async(url,options)=>({ok:true,json:async()=>response(JSON.parse(options.body),changes)});
    await assert.rejects(api.validatePltPositive('',[row]));
  }
  globalThis.fetch=async()=>({ok:false,status:422});await assert.rejects(api.validatePltPositive('',[row]),/HTTP 422/);
  globalThis.fetch=async()=>{throw new Error('offline')};await assert.rejects(api.validatePltPositive('',[row]),/offline/);
});

test('PLT positivity invalidates edited numbers immediately and rejects obsolete replies',async()=>{
  const api=require(path.join(cache,'services/pltPositiveValidationApi.js'));
  let state={key:''},effect,timer,cleanup;const requests=[];const module={exports:{}};
  const react={useState:()=>[state,value=>{state=value}],useEffect:fn=>{effect=fn}};
  vm.runInNewContext(readFileSync(path.join(cache,'hooks/usePltPositiveValidation.js'),'utf8'),{
    module,exports:module.exports,AbortController,Error,setTimeout:fn=>{timer=fn;return 1},clearTimeout:()=>{},
    require:name=>name==='react'?react:{pltPositiveRows:api.pltPositiveRows,validatePltPositivePrepared:(base,rows,signal,operation,header,catalogReady)=>new Promise((resolve,reject)=>requests.push({rows,header,catalogReady,resolve,reject}))},
  });
  const render=value=>module.exports.usePltPositiveValidation('',[{espesor_d:value}],true);
  const dispatch=()=>{cleanup?.();cleanup=effect();timer()};
  assert.equal(render(0).pending,true);dispatch();assert.equal(render(3).result,undefined);dispatch();
  assert.equal(requests[1].rows[0].espesor_d.value,3,'The prepared number must not be projected a second time');
  requests[1].resolve({issues:[]});await flush();requests[0].resolve({issues:[{message:'obsolete'}]});await flush();
  assert.equal(render(3).result.issues.length,0);assert.equal(render(0).result,undefined);
  dispatch();requests[2].reject(new Error('offline'));await flush();assert.equal(render(0).error,'offline');
});


test('PLT load respects declared server severity and rejects incomplete or misdirected responses',async()=>{
  const api=require(path.join(cache,'services/pltLoadValidationApi.js'));
  const issue={fieldId:'plt-fuerza_p-0',type:'ADVERTENCIA',ruleId:'PLT_CARGA_P_VERIFICACION',message:'verify',section:'ENSAYOS PLT IRREGULARES'};
  const response=(body,changes={})=>({...body,status:'complete',coverage:[...api.PLT_LOAD_COVERAGE],row_count:body.rows.length,issues:[issue],ruleset_version:'load-test',...changes});
  const original={fuerza_p:65};const before=JSON.stringify(original);
  for(const severity of ['ADVERTENCIA','CRITICA']){
    globalThis.fetch=async(url,options)=>{const body=JSON.parse(options.body);assert.equal(body.operation,'plt_save');return{ok:true,json:async()=>response(body,{issues:[{...issue,type:severity}]})}};
    assert.equal((await api.validatePltLoad('',[original],undefined,'plt_save')).issues[0].type,severity);
  }
  assert.equal(JSON.stringify(original),before);
  for(const changes of [{request_id:'old'},{draft_revision:-1},{status:'partial'},{coverage:[]},{coverage:[api.PLT_LOAD_IDS[0],api.PLT_LOAD_IDS[0]]},
    {row_count:2},{ruleset_version:''},{issues:[{...issue,fieldId:'plt-espesor_d-0'}]},
    {issues:[{...issue,fieldId:'plt-fuerza_p-1'}]},{issues:[{...issue,type:'UNKNOWN'}]}]){
    globalThis.fetch=async(url,options)=>({ok:true,json:async()=>response(JSON.parse(options.body),changes)});
    await assert.rejects(api.validatePltLoad('',[original]));
  }
  globalThis.fetch=async()=>({ok:false,status:422});await assert.rejects(api.validatePltLoad('',[original]),/HTTP 422/);
  globalThis.fetch=async()=>{throw new Error('offline')};await assert.rejects(api.validatePltLoad('',[original]),/offline/);
});

test('PLT load invalidates edited drafts and ignores a late warning',async()=>{
  const api=require(path.join(cache,'services/pltLoadValidationApi.js'));
  let state={key:''},effect,timer,cleanup;const requests=[];const module={exports:{}};
  const react={useState:()=>[state,value=>{state=value}],useEffect:fn=>{effect=fn}};
  vm.runInNewContext(readFileSync(path.join(cache,'hooks/usePltLoadValidation.js'),'utf8'),{
    module,exports:module.exports,AbortController,Error,setTimeout:fn=>{timer=fn;return 1},clearTimeout:()=>{},
    require:name=>name==='react'?react:{pltLoadRows:api.pltLoadRows,validatePltLoadPrepared:(base,rows,signal,operation,header,catalogReady)=>new Promise((resolve,reject)=>requests.push({rows,header,catalogReady,resolve,reject}))},
  });
  const render=(value,observaciones)=>module.exports.usePltLoadValidation('',[{fuerza_p:value,observaciones}],true);
  const dispatch=()=>{cleanup?.();cleanup=effect();timer()};
  assert.equal(render(65).pending,true);dispatch();assert.equal(render(10).result,undefined);dispatch();
  assert.equal(requests[1].rows[0].fuerza_p.value,10);
  requests[1].resolve({issues:[]});await flush();requests[0].resolve({issues:[{message:'old warning'}]});await flush();
  assert.equal(render(10).result.issues.length,0);assert.equal(render(65).result,undefined);
  dispatch();requests[2].reject(new Error('offline'));await flush();assert.equal(render(65).error,'offline');
  assert.equal(render(65,'present').error,undefined);dispatch();assert.equal(requests[3].rows[0].observation_blank,false);
  requests[3].resolve({issues:[]});await flush();assert.equal(render(65,'present').result.issues.length,0);
});


test('conditional observations preserve previous vacancy and remote VACIO alerts without local emission',async()=>{
  const baseline=JSON.parse(readFileSync(path.join(here,'../backend/tests/fixtures/plt_ui_observation_before_ssot.json'),'utf8'));
  const api=require(path.join(cache,'services/pltLoadValidationApi.js'));
  const mandatory=require(path.join(cache,'utils/mandatoryRules.js'));
  for(const fixture of baseline.cases){
    assert.deepEqual(api.pltLoadRows(fixture.rows),fixture.projected);
    assert.ok(mandatory.validatePltEnsayosList(fixture.rows).every(issue=>issue.fieldKey!=='observaciones'));
    globalThis.fetch=async(url,options)=>{
      const body=JSON.parse(options.body);assert.deepEqual(body.rows,fixture.projected);
      return {ok:true,json:async()=>({...body,status:'complete',coverage:[...api.PLT_LOAD_COVERAGE],row_count:body.rows.length,issues:fixture.expected,ruleset_version:'observation-captured'})};
    };
    assert.deepEqual((await api.validatePltLoad('',fixture.rows)).issues,fixture.expected);
  }
  const tagged={NaN:NaN,Infinity:Infinity,'-Infinity':-Infinity,undefined:undefined};
  for(const probe of baseline.blank_probes)assert.equal(mandatory.isPltMandatoryBlank(tagged[probe.tag]),probe.expected);
  const issue={fieldId:'plt-observaciones-0',ruleId:'CAMPO_OBLIGATORIO_VACIO',type:'VACIO',message:'comment required',section:'ENSAYOS PLT IRREGULARES'};
  const make=(body,changes={})=>({...body,status:'complete',coverage:[...api.PLT_LOAD_COVERAGE],row_count:body.rows.length,issues:[issue],ruleset_version:'observation-test',...changes});
  for(const invalid of [{...issue,fieldId:'plt-fuerza_p-0'},{...issue,fieldId:'plt-observaciones-1'}]){
    globalThis.fetch=async(url,options)=>({ok:true,json:async()=>make(JSON.parse(options.body),{issues:[invalid]})});
    await assert.rejects(api.validatePltLoad('',[{fuerza_p:65}]));
  }
});


test('PLT identity requires correlated coverage and field identity',async()=>{
  const api=require(path.join(cache,'services/pltIdentityValidationApi.js'));
  const issue={fieldId:'plt-muestra-0',type:'CRITICA',ruleId:'PLT_MUESTRA_INVALIDA',message:'sample invalid',section:'ENSAYOS PLT IRREGULARES'};
  const response=(body,changes={})=>({...body,status:'complete',coverage:[...api.PLT_SAMPLE_COVERAGE],row_count:body.rows.length,issues:[issue],ruleset_version:'identity-test',...changes});
  const row={celda_mapeo:'CELL',muestra:'E',codigo_muestra:'CELLE'},before=JSON.stringify(row);
  globalThis.fetch=async(url,options)=>{const body=JSON.parse(options.body);assert.equal(body.operation,'plt_save');return{ok:true,json:async()=>response(body)}};
  assert.equal((await api.validatePltIdentity('',[row],undefined,'plt_save')).issues[0].type,'CRITICA');assert.equal(JSON.stringify(row),before);
  for(const changes of [{request_id:'old'},{draft_revision:-1},{status:'partial'},{coverage:[]},{coverage:[api.PLT_IDENTITY_IDS[0],api.PLT_IDENTITY_IDS[0]]},
    {row_count:0},{ruleset_version:''},{issues:[{...issue,fieldId:'plt-codigo_muestra-0'}]},{issues:[{...issue,fieldId:'plt-muestra-1'}]}]){
    globalThis.fetch=async(url,options)=>({ok:true,json:async()=>response(JSON.parse(options.body),changes)});
    await assert.rejects(api.validatePltIdentity('',[row]));
  }
  globalThis.fetch=async()=>({ok:false,status:422});await assert.rejects(api.validatePltIdentity('',[row]),/HTTP 422/);
  globalThis.fetch=async()=>{throw new Error('offline')};await assert.rejects(api.validatePltIdentity('',[row]),/offline/);
});

test('PLT identity invalidates draft edits and ignores obsolete results',async()=>{
  const api=require(path.join(cache,'services/pltIdentityValidationApi.js'));
  let state={key:''},effect,timer,cleanup;const requests=[];const module={exports:{}};
  const react={useState:()=>[state,value=>{state=value}],useEffect:fn=>{effect=fn}};
  vm.runInNewContext(readFileSync(path.join(cache,'hooks/usePltIdentityValidation.js'),'utf8'),{
    module,exports:module.exports,AbortController,Error,setTimeout:fn=>{timer=fn;return 1},clearTimeout:()=>{},
    require:name=>name==='react'?react:{pltMaterialCatalogReady:api.pltMaterialCatalogReady,pltMappingHeader:api.pltMappingHeader,pltIdentityRows:api.pltIdentityRows,validatePltIdentityPrepared:(base,rows,signal,operation,header,catalogReady)=>new Promise((resolve,reject)=>requests.push({rows,header,catalogReady,resolve,reject}))},
  });
  const render=(code,coordinates={},header=null)=>module.exports.usePltIdentityValidation('',[{celda_mapeo:'CELL',muestra:'A',codigo_muestra:code,...coordinates}],true,header);
  const dispatch=()=>{cleanup?.();cleanup=effect();timer()};
  assert.equal(render('CELL-A').pending,true);dispatch();assert.equal(render('CELLA').result,undefined);dispatch();
  assert.equal(requests[1].rows[0].code,'CELLA');requests[1].resolve({issues:[]});await flush();
  requests[0].resolve({issues:[{message:'old code'}]});await flush();assert.equal(render('CELLA').result.issues.length,0);
  assert.equal(render('BAD').result,undefined);dispatch();requests[2].reject(new Error('offline'));await flush();assert.equal(render('BAD').error,'offline');
  assert.equal(render('BAD',{este:791000}).pending,true);dispatch();
  assert.equal(render('BAD',{este:791001}).result,undefined);dispatch();
  assert.equal(requests[4].rows[0].coordinates.este.value,791001);
  requests[4].resolve({issues:[]});await flush();requests[3].resolve({issues:[{message:'old coordinates'}]});await flush();
  assert.equal(render('BAD',{este:791001}).result.issues.length,0);
  assert.equal(render('BAD',{este:'791001.0'}).pending,true,'Raw display edit invalidates the prior message too');
  const header={celda:'CELL',este_from:791000,este_to:791010};
  assert.equal(render('BAD',{este:791001},header).pending,true);dispatch();
  const changed={...header,este_to:791020};assert.equal(render('BAD',{este:791001},changed).result,undefined);dispatch();
  assert.equal(requests[6].header.este_to.value,791020);requests[6].resolve({issues:[]});await flush();
  requests[5].resolve({issues:[{message:'old header'}]});await flush();
  assert.equal(render('BAD',{este:791001},changed).result.issues.length,0);
  assert.equal(render('BAD',{este:791001,factor_conversion_k:9.87},changed).pending,true);dispatch();
  assert.equal(render('BAD',{este:791001,factor_conversion_k:4},changed).result,undefined);dispatch();
  requests[8].resolve({issues:[]});await flush();requests[7].resolve({issues:[{message:'old material'}]});await flush();
  assert.equal(render('BAD',{este:791001,factor_conversion_k:4},changed).result.issues.length,0);
  const catalogs=require(path.join(cache,'utils/catalogData.js'));const saved=[...catalogs.LITHOLOGY_CLASSIFICATION];
  try{
    catalogs.LITHOLOGY_CLASSIFICATION.push({unidad:'TEST',litologia:'TEST',codigo:'TEST',k:10});
    assert.equal(render('BAD',{este:791001,factor_conversion_k:4},changed).pending,true);dispatch();
    assert.equal(requests[9].catalogReady,true);
  }finally{catalogs.LITHOLOGY_CLASSIFICATION.splice(0,catalogs.LITHOLOGY_CLASSIFICATION.length,...saved)}



});


test('sample batch accepts only matching group field/index and complete declared coverage',async()=>{
  const api=require(path.join(cache,'services/pltIdentityValidationApi.js'));
  const issue={fieldId:'plt-muestra-0',type:'CRITICA',ruleId:'PLT_MUESTRAS_CANTIDAD_ABCD',message:'missing samples',section:'ENSAYOS PLT IRREGULARES'};
  const response=(body,changes={})=>({...body,status:'complete',coverage:[...api.PLT_SAMPLE_COVERAGE],row_count:body.rows.length,issues:[issue],ruleset_version:'group-test',...changes});
  globalThis.fetch=async(url,options)=>({ok:true,json:async()=>response(JSON.parse(options.body))});
  assert.equal((await api.validatePltIdentity('',[{celda_mapeo:'CELL',muestra:'A'}])).issues[0].ruleId,issue.ruleId);
  for(const change of [{coverage:[...api.PLT_IDENTITY_IDS]},{issues:[{...issue,fieldId:'plt-codigo_muestra-0'}]},{issues:[{...issue,fieldId:'plt-muestra-1'}]}]){
    globalThis.fetch=async(url,options)=>({ok:true,json:async()=>response(JSON.parse(options.body),change)});
    await assert.rejects(api.validatePltIdentity('',[{celda_mapeo:'CELL',muestra:'A'}]));
  }
});


test('sample batch validates coordinate focus and rejects incomplete coordinate coverage',async()=>{
  const api=require(path.join(cache,'services/pltIdentityValidationApi.js'));
  const rows=[{celda_mapeo:'CELL',este:791000,norte:8420000,elevacion:4000}];
  const issue={fieldId:'plt-este-0',type:'CRITICA',ruleId:'PLT_COORD_DUPLICADAS',message:'coordinates duplicate',section:'ENSAYOS PLT IRREGULARES'};
  let change={};
  globalThis.fetch=async(url,options)=>{const body=JSON.parse(options.body);return {ok:true,json:async()=>({...body,status:'complete',coverage:[...api.PLT_SAMPLE_COVERAGE],row_count:1,issues:[issue],ruleset_version:'coord-test',...change})}};
  assert.deepEqual((await api.validatePltIdentity('',rows)).issues,[issue]);
  for(const invalid of [{coverage:api.PLT_SAMPLE_COVERAGE.filter(id=>id!=='PLT_COORD_DUPLICADAS')},{issues:[{...issue,fieldId:'plt-muestra-0'}]},{issues:[{...issue,fieldId:'plt-este-1'}]}]){
    change=invalid;await assert.rejects(api.validatePltIdentity('',rows),/incompleta/);
  }
});


test('PLT mapping bounds preserve previous prepared context and remote output without local emission',async()=>{
  const baseline=JSON.parse(readFileSync(path.join(here,'../backend/tests/fixtures/plt_ui_mapping_bounds_before_ssot.json'),'utf8'));
  const api=require(path.join(cache,'services/pltIdentityValidationApi.js'));
  const {validatePltQAQC}=require(path.join(cache,'utils/pltQaQcRules.js'));
  for(const fixture of baseline.cases){
    assert.deepEqual(api.pltIdentityRows(fixture.rows).map(({specimen,material,...previous})=>previous),fixture.projected);
    const currentHeader=api.pltMappingHeader(fixture.header);const previousHeader=currentHeader&&(({lito_1,lito_2,lito_3,...previous})=>previous)(currentHeader);assert.deepEqual(previousHeader,fixture.mapping_header);
    assert.ok(validatePltQAQC(fixture.rows,fixture.header).every(issue=>!api.PLT_MAPPING_IDS.includes(issue.ruleId)));
    globalThis.fetch=async(url,options)=>{const body=JSON.parse(options.body);assert.deepEqual(body.rows.map(({specimen,material,...previous})=>previous),fixture.projected);const previous=body.mapping_header&&(({lito_1,lito_2,lito_3,...rest})=>rest)(body.mapping_header);assert.deepEqual(previous,fixture.mapping_header);
      return {ok:true,json:async()=>({...body,status:'complete',coverage:[...api.PLT_SAMPLE_COVERAGE],row_count:body.rows.length,issues:fixture.expected,ruleset_version:'mapping-captured'})}};
    assert.deepEqual((await api.validatePltIdentity('',fixture.rows,undefined,'plt_preview',fixture.header)).issues,fixture.expected);
  }
});


test('mapping response permits Este/Norte and elevation only on their declared rules',async()=>{
  const api=require(path.join(cache,'services/pltIdentityValidationApi.js'));let issue={fieldId:'plt-norte-0',ruleId:'PLT_COORD_FUERA_FROM_TO',type:'CRITICA',message:'outside',section:'ENSAYOS PLT IRREGULARES'};
  globalThis.fetch=async(url,options)=>{const body=JSON.parse(options.body);return {ok:true,json:async()=>({...body,status:'complete',coverage:[...api.PLT_SAMPLE_COVERAGE],row_count:1,issues:[issue],ruleset_version:'mapping-test'})}};
  assert.equal((await api.validatePltIdentity('',[{}])).issues[0].fieldId,'plt-norte-0');
  issue={...issue,fieldId:'plt-este-0'};assert.equal((await api.validatePltIdentity('',[{}])).issues[0].fieldId,'plt-este-0');
  for(const invalid of [{...issue,fieldId:'plt-elevacion-0'},{...issue,ruleId:'PLT_ELEVACION_FUERA_MAPEO',fieldId:'plt-norte-0'}]){
    issue=invalid;await assert.rejects(api.validatePltIdentity('',[{}]),/incompleta/);
  }
});


test('remaining five PLT rules preserve captured inputs and alerts over the shared sample batch',async()=>{
  const f=JSON.parse(readFileSync(path.join(here,'../backend/tests/fixtures/plt_ui_remaining_before_ssot.json'),'utf8'));
  const api=require(path.join(cache,'services/pltIdentityValidationApi.js'));
  const catalogs=require(path.join(cache,'utils/catalogData.js'));
  const catalog=JSON.parse(readFileSync(path.join(here,'../backend/tests/fixtures/plt_ui_material_catalog.json'),'utf8').replace(/^\uFEFF/,''));
  const saved=[...catalogs.LITHOLOGY_CLASSIFICATION];
  try{
    let ready;
    for(const fixture of f.cases){
      if(ready!==fixture.ready){ready=fixture.ready;catalogs.LITHOLOGY_CLASSIFICATION.splice(0,catalogs.LITHOLOGY_CLASSIFICATION.length,...(ready?catalog.map(item=>({unidad:item.lito1,litologia:item.lito2,codigo:item.lito3,k:item.k})):[]));}
      assert.deepEqual(api.pltIdentityRows(fixture.rows).map(({group_key,material,specimen})=>({group_key,material,specimen})),fixture.projected);
      globalThis.fetch=async(url,options)=>{const body=JSON.parse(options.body);assert.equal(body.catalog_ready,ready);
        return {ok:true,json:async()=>({...body,status:'complete',coverage:[...api.PLT_SAMPLE_COVERAGE],row_count:body.rows.length,issues:fixture.expected,ruleset_version:'final-five-capture'})}};
      assert.deepEqual((await api.validatePltIdentity('',fixture.rows,undefined,'plt_preview',fixture.header)).issues,fixture.expected);
    }
  }finally{catalogs.LITHOLOGY_CLASSIFICATION.splice(0,catalogs.LITHOLOGY_CLASSIFICATION.length,...saved)}
});


test('retired local PLT facade emits no QA findings and five remote IDs require correct focus',async()=>{
  const local=require(path.join(cache,'utils/pltQaQcRules.js'));assert.deepEqual(Object.keys(local.PLT_QAQC_RULE_REGISTRY),[]);
  assert.deepEqual(local.validatePltQAQC([{espesor_d:1,_raw_de:99,factor_conversion_k:4}],{}),[]);
  const api=require(path.join(cache,'services/pltIdentityValidationApi.js'));
  let issue;globalThis.fetch=async(url,options)=>{const body=JSON.parse(options.body);return {ok:true,json:async()=>({...body,status:'complete',coverage:[...api.PLT_SAMPLE_COVERAGE],row_count:1,issues:[issue],ruleset_version:'final-focus'})}};
  for(const [ruleId,field] of [['PLT_GEOMETRIA_FUERA_NORMA','espesor_d'],['PLT_DIAMETRO_EQUIV_TOLERANCIA','diametro_equivalente'],['PLT_LITOLOGIA_DISTINTA_MAPEO','litologia_1'],['PLT_FACTOR_K_RANGO','factor_conversion_k'],['PLT_FACTOR_K_INCONGRUENTE','factor_conversion_k']]){
    issue={ruleId,fieldId:`plt-${field}-0`,type:'ADVERTENCIA',section:'ENSAYOS PLT IRREGULARES',message:'controlled'};
    assert.equal((await api.validatePltIdentity('',[{}])).issues[0].ruleId,ruleId);
    issue={...issue,fieldId:'plt-muestra-0'};await assert.rejects(api.validatePltIdentity('',[{}]),/incompleta/);
  }
});
