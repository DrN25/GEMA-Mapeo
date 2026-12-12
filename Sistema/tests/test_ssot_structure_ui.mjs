/**
 * Real headless App smoke with intercepted APIs only. No backend/DB or credentials.
 * Requires an already built frontend/dist and an installed Playwright Chromium.
 * Run from any cwd: node --test Sistema/tests/test_ssot_structure_ui.mjs
 * Fixture responses come from Python evaluation; this checks transport/rendering,
 * editing/revalidation and stale-response rejection, not browser-side evaluation.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const frontend = path.resolve(here, '../frontend');
const dist = path.join(frontend, 'dist');
const require = createRequire(path.join(frontend, 'package.json'));
const { chromium } = require('playwright');
const scenarios = [
  {name:'numeric',file:'ssot_numeric_preview.json'},
  {name:'required',file:'ssot_required_preview.json'},
  {name:'cell-segment',file:'ssot_cell_segment_preview.json'},
  {name:'geology-invalid',file:'ssot_geology_invalid_preview.json'},
  {name:'geology-k',file:'ssot_geology_k_preview.json'},
  {name:'header-checks',file:'ssot_header_checks_preview.json'},
  {name:'resistance',file:'ssot_resistance_preview.json'},
  {name:'catalogs',file:'ssot_structure_preview.json'},
  {name:'relations',file:'ssot_structure_relations_preview.json'},
];
const catalogIds = [
  'WRN_TIPO_ESTRUCTURA_J', 'ERR_TIPO_ESTRUCTURA_INVALIDO',
  'ERR_RELLENO_1_INVALIDO', 'ERR_RELLENO_2_INVALIDO', 'ERR_JRC_RANGO',
  'ERR_RUGOSIDAD_RANGO', 'ERR_FORMA_ESTRUCTURA_INVALIDA', 'ERR_ALTERACION_INVALIDA',
];
const mime = { '.html':'text/html; charset=utf-8', '.js':'text/javascript', '.css':'text/css',
  '.svg':'image/svg+xml', '.png':'image/png', '.ico':'image/x-icon' };
const user = { usuario_id:900001, usuario:'SSOT_UI_SYNTHETIC', email:'ssot-ui@example.invalid',
  nombre_completo:'SSOT UI Synthetic', rol_id:1, rol_nombre:'admin', geotecnico_id:null, estado:true };

async function staticServer() {
  const server = http.createServer((req, res) => {
    const requested = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    let file = path.resolve(dist, '.' + (requested === '/' ? '/index.html' : requested));
    if (!file.startsWith(dist + path.sep)) { res.writeHead(403);res.end();return; }
    if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(dist, 'index.html');
    res.writeHead(200, { 'Content-Type':mime[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  await new Promise((resolve,reject) => { server.once('error',reject);server.listen(0,'127.0.0.1',resolve); });
  return { server, origin:`http://127.0.0.1:${server.address().port}` };
}
function browserExecutable() {
  if (fs.existsSync(chromium.executablePath())) return chromium.executablePath();
  const base = process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'ms-playwright');
  if (base && fs.existsSync(base)) {
    for (const directory of fs.readdirSync(base).filter(n=>n.startsWith('chromium-')).sort().reverse()) {
      for (const binary of ['chrome-win64/chrome.exe','chrome-win/chrome.exe']) {
        const candidate = path.join(base,directory,binary);
        if (fs.existsSync(candidate)) return candidate;
      }
    }
  }
  for (const candidate of [
    process.env.PROGRAMFILES && path.join(process.env.PROGRAMFILES,'Google/Chrome/Application/chrome.exe'),
    process.env['PROGRAMFILES(X86)'] && path.join(process.env['PROGRAMFILES(X86)'],'Microsoft/Edge/Application/msedge.exe'),
  ].filter(Boolean)) if (fs.existsSync(candidate)) return candidate;
  throw new Error('Installed Chromium/Chrome/Edge not found; no browser download is performed by this test.');
}
async function waitFor(check, description, timeout=20000) {
  const end = Date.now()+timeout;
  while (Date.now()<end) { if (await check()) return;await new Promise(r=>setTimeout(r,50)); }
  throw new Error('Timed out: '+description);
}

for (const scenario of scenarios) {
test(`App ${scenario.name}: displays migrated issues, clears resolved issues and rejects a late preview`, { timeout:120000 }, async () => {
  const fixtureFile = path.join(here,'fixtures',scenario.file);
  assert.ok(fs.existsSync(path.join(dist,'index.html')), 'Build frontend first; this test never runs a build.');
  assert.ok(fs.existsSync(fixtureFile), 'Generate the backend structure preview fixture first.');
  const fixture = JSON.parse(fs.readFileSync(fixtureFile,'utf8'));
  const structureIds = fixture.target_rule_ids || catalogIds;
  assert.ok(fixture.draft?.header?.celda && Array.isArray(fixture.draft.joints));
  assert.ok(fixture.invalid?.issues && fixture.valid?.issues);
  const migratedIssues = fixture.invalid.issues.filter(i=>structureIds.includes(i.rule_id || i.ruleId));
  assert.deepEqual(new Set(migratedIssues.map(i=>i.rule_id || i.ruleId)),new Set(structureIds));
  assert.ok(fixture.valid.issues.every(i=>!structureIds.includes(i.rule_id || i.ruleId)));
  const {server,origin} = await staticServer();
  let browser;
  const lateReleases=[];
  const releaseLate=()=>{for(const release of lateReleases.splice(0))release();};
  const runtimeErrors=[];
  const apiCalls=[];
  const blockedExternal=[];
  let phase='invalid';
  let previewCount=0;
  let lateCaptured=false;
  let validCompleted=0;
  try {
    browser=await chromium.launch({headless:true,executablePath:browserExecutable()});
    const context=await browser.newContext({viewport:{width:1440,height:1000},serviceWorkers:'block'});
    await context.addInitScript(draft=>{
      localStorage.clear();
      localStorage.setItem('geolog_window_current_view','mapeo');
      localStorage.setItem('geolog_active_window_celda',draft.header.celda);
      localStorage.setItem(`geolog_window_${draft.header.celda}`,JSON.stringify(draft));
      localStorage.setItem('geolog_unsaved_windows',JSON.stringify([draft.header.celda]));
    },fixture.draft);
    const page=await context.newPage();
    page.on('pageerror',error=>runtimeErrors.push(error.message));
    await context.route('**/*',async route=>{
      const request=route.request();
      const url=new URL(request.url());
      const send=data=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(data),
        headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*'}});
      if (url.pathname.startsWith('/api/')) {
        apiCalls.push({method:request.method(),path:url.pathname});
        if (request.method()==='OPTIONS') return send({});
        if (url.pathname==='/api/auth/login') return send({access_token:'synthetic-offline-token',token_type:'bearer',user});
        if (url.pathname==='/api/auth/me') return send(user);
        if (url.pathname==='/api/health') return send({status:'ok'});
        if (url.pathname==='/api/catalogs/all') return send({campaigns:[{id:7,label:'Campaña 2026'}],
          lithology_full:[],agua:[],resistencia:[],estructura:[],relleno:[],alteracion:[],rugosidad:[],forma:[],gsi_superficie:[],gsi_estructura:[]});
        if (url.pathname==='/api/ventanas') return send({items:[],kpis:{total_windows:0,total_meters:0,avg_rmr89:0,rmr_classes:{}},total_filtered:0,total_pages:1,page:1});
        if (url.pathname==='/api/ventanas/celdas' || url.pathname==='/api/ensayos-plt' || url.pathname.endsWith('/fotos')) return send([]);
        if (url.pathname==='/api/validation/windows/preview') {
          assert.equal(request.method(),'POST');
          assert.equal(request.headers().authorization,'Bearer synthetic-offline-token');
          const body=request.postDataJSON();
          assert.equal(body.windows.length,1);
          assert.equal(body.windows[0].header.celda,fixture.draft.header.celda);
          const currentPhase=phase;
          previewCount++;
          if (currentPhase==='late-invalid') {
            lateCaptured=true;
            await new Promise(resolve=>lateReleases.push(resolve));
          }
          const source=currentPhase==='valid' ? fixture.valid : fixture.invalid;
          const version=source.ruleset_version || 'ssot-structure-fixture';
          const result={...source,client_id:body.windows[0].header.celda,ruleset_version:version};
          try {
            await send({request_id:body.request_id,draft_revision:body.draft_revision,ruleset_version:version,windows:[result]});
            if(currentPhase==='valid')validCompleted++;
          } catch(error) { if(currentPhase!=='late-invalid')throw error; }
          return;
        }
        // Safe defaults for read-only startup lookups. Mutation endpoints are forbidden.
        assert.equal(request.method(),'GET','Unexpected mutation: '+url.pathname);
        return send([]);
      }
      if(url.origin===origin)return route.continue();
      blockedExternal.push(request.url());
      return route.abort('blockedbyclient');
    });
    async function assertSaveGate(blocked) {
      await page.getByTitle('Guardar todos los cambios en SQL Server').click();
      const confirm = page.getByRole('button',{name:/Guardar Cambios$/});
      await confirm.waitFor({state:'visible'});
      await waitFor(async()=>await confirm.isDisabled()===blocked,
                    blocked ? 'critical findings block confirmation' : 'clean review enables confirmation');
      // Never confirm: API writes are forbidden by the route interceptor.
      await page.getByRole('button',{name:'Cancelar',exact:true}).click();
      await confirm.waitFor({state:'detached'});
    }
    await page.goto(origin,{waitUntil:'domcontentloaded'});
    await page.getByPlaceholder('ej: ADMIN o usuario@gema.com').fill('SSOT_UI_SYNTHETIC');
    await page.locator('input[type="password"]').fill('synthetic-only-password');
    await page.getByRole('button',{name:'Iniciar Sesión',exact:true}).click();
    const jrc=page.locator('#joint-jrc-0');
    await jrc.waitFor({state:'visible'});
    await waitFor(()=>{ assert.deepEqual(runtimeErrors,[],'App runtime errors before initial preview'); return previewCount>0; },'initial preview request');
    const expand=page.locator('button[title*="validaciones QA/QC pendientes"]');
    await expand.waitFor({state:'visible'});
    await expand.click();
    for(const issue of migratedIssues) await page.getByText(issue.message,{exact:true}).first().waitFor({state:'visible'});
    if(fixture.raw_display_value) assert.ok(await page.getByText(fixture.raw_display_value,{exact:true}).count()>0,'Raw invalid value remains visible');
    await assertSaveGate(true);
    // The actual App is edited. Responses are deliberately controlled to isolate UI contract/races.
    phase='valid';
    await jrc.fill('1');await jrc.blur();
    await waitFor(()=>validCompleted>0,'resolved preview response');
    for(const issue of migratedIssues) await page.getByText(issue.message,{exact:true}).waitFor({state:'detached'});
    await assertSaveGate(false);
    phase='late-invalid';
    await jrc.fill('2');await jrc.blur();
    await waitFor(()=>lateCaptured,'held obsolete preview');
    await assertSaveGate(true); // A newer draft must block while its review is pending.
    phase='valid';const completedBefore=validCompleted;
    await jrc.fill('3');await jrc.blur();
    await waitFor(()=>validCompleted>completedBefore,'latest valid preview response');
    releaseLate();
    await page.waitForTimeout(500);
    for(const issue of migratedIssues) assert.equal(await page.getByText(issue.message,{exact:true}).count(),0,'Obsolete issue returned: '+issue.ruleId);
    await assertSaveGate(false);
    assert.deepEqual(runtimeErrors,[],'App runtime errors');
    assert.ok(apiCalls.some(r=>r.path==='/api/auth/login'));
    assert.ok(previewCount>=4,'Initial, resolved, held obsolete and latest preview requests');
    console.log(JSON.stringify({scenario:scenario.name,browser:'chromium-headless',structureIds:structureIds.length,previewRequests:previewCount,
      saveConfirmation:'blocked-with-critical-or-pending-enabled-when-clean-never-submitted',auth:'synthetic-intercepted',externalRequestsBlocked:blockedExternal.length,
      scope:'Real built App, QA/QC rendering and request races; all APIs intercepted; no backend/DB evaluation in browser test.'}));
  } finally {
    releaseLate();
    if(browser)await browser.close();
    await new Promise(resolve=>{server.closeAllConnections?.();server.close(resolve);});
  }
});
}

const catalogScenarios = [
  {name:'association',file:'ssot_association_catalog.json',technical:false, ids:['ERR_CELDA_PADRE_MISSING']},
  {name:'workbook',file:'ssot_workbook_catalog.json',technical:false, ids:["WRN_DIP_TALUD_DISCREPANCIA", "ERR_CODIGO_CELDA_DUPLICADO", "ERR_COORDENADAS_CELDA_DUPLICADAS"]},
  {name:'cell-geometry',file:'ssot_cell_geometry_catalog.json',technical:true, ids:["GEOM_ERR_COORD_FUERA_DE_PROYECTO", "GEOM_WRN_COTA_VS_NIVEL", "ERR_DISTANCIA_CELDA_DISCREPANCIA_COORD"]},
  {name:'rmr',file:'ssot_rmr_catalog.json',technical:false, ids:['ERR_RMR_76_CERO','ERR_RMR_89_CERO']},
  {name:'resistance',file:'ssot_resistance_catalog.json',technical:false, ids:["ERR_RESISTENCIA_76_LIMITE_EXCEDIDO", "ERR_RESISTENCIA_89_LIMITE_EXCEDIDO", "ERR_RESISTENCIA_76_INCONGRUENTE", "ERR_RESISTENCIA_89_INCONGRUENTE", "WRN_RESISTENCIA_76_VALOR_ALEJADO"]},
  {name:'spacing',file:'ssot_spacing_catalog.json',technical:false,
   ids:["ERR_ESPACIAMIENTO_PROMEDIO_76_NEGATIVO", "ERR_ESPACIAMIENTO_PROMEDIO_89_NEGATIVO", "ERR_ESPACIAMIENTO_PROMEDIO_76_CERO", "ERR_ESPACIAMIENTO_PROMEDIO_89_CERO", "ERR_ESPACIAMIENTO_VALOR_76_RANGO", "ERR_ESPACIAMIENTO_VALOR_89_RANGO", "WRN_ESPACIAMIENTO_VALOR_76_VALOR_MEDIO", "WRN_ESPACIAMIENTO_VALOR_89_VALOR_MEDIO", "ERR_ESPACIAMIENTO_VALOR_76_NO_ALINEADO", "ERR_ESPACIAMIENTO_VALOR_89_NO_ALINEADO"]},
  {name:'geometry',file:'ssot_geometry_catalog.json',technical:true,
   ids:['ERR_COORD_ESTRUCTURA_FUERA_DE_CELDA','ERR_COORD_ESTRUCTURA_DISCREPANCIA_CALCULO']},
  {name:'rqd',file:'ssot_rqd_catalog.json',technical:false,
   ids:['WRN_RQD_VAL_76_VALOR_ALEJADO','WRN_RQD_VAL_89_VALOR_ALEJADO',
        'ERR_RQD_76_SUPERIOR_100','ERR_RQD_89_SUPERIOR_100','ERR_RQD_76_INCONGRUENTE','ERR_RQD_89_INCONGRUENTE']},
];
for(const catalogScenario of catalogScenarios) {
test(`App catalog ${catalogScenario.name}: Excel-only rules expose metadata without becoming preview rules`, {timeout:90000}, async()=>{
  const fixtureFile=path.join(here,'fixtures',catalogScenario.file);
  assert.ok(fs.existsSync(path.join(dist,'index.html')),'Build frontend first; no build is performed by this test.');
  assert.ok(fs.existsSync(fixtureFile),'Generate the real backend geometry catalog fixture first.');
  const payload=JSON.parse(fs.readFileSync(fixtureFile,'utf8'));
  assert.ok(payload.ruleset_version && Array.isArray(payload.rules));
  const ids=catalogScenario.ids;
  const rules=ids.map(id=>{
    const rule=payload.rules.find(r=>r.code===id);
    assert.ok(rule,'Missing geometry rule '+id);
    assert.ok(rule.description && rule.category_name);
    if(catalogScenario.technical)assert.ok(rule.technical_formula);
    assert.ok(!rule.scope.includes('frontend'),'Geometry remains backend-only');
    assert.deepEqual(rule.operations,['excel_review'],'Geometry remains Excel-only');
    return rule;
  });
  const {server,origin}=await staticServer();
  let browser;
  const runtimeErrors=[];
  const apiCalls=[];
  const blockedExternal=[];
  try{
    browser=await chromium.launch({headless:true,executablePath:browserExecutable()});
    const context=await browser.newContext({viewport:{width:1440,height:1000},serviceWorkers:'block'});
    await context.addInitScript(syntheticUser=>{
      localStorage.clear();
      localStorage.setItem('gema_auth_token','synthetic-offline-token');
      localStorage.setItem('gema_auth_user',JSON.stringify(syntheticUser));
      localStorage.setItem('geolog_window_current_view','auditoria_masiva');
      localStorage.setItem('gema_active_audit_mode','reglas');
    },user);
    const page=await context.newPage();
    page.on('pageerror',error=>runtimeErrors.push(error.message));
    await context.route('**/*',async route=>{
      const request=route.request();
      const url=new URL(request.url());
      const send=data=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(data),
        headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*'}});
      if(url.pathname.startsWith('/api/')){
        apiCalls.push({method:request.method(),path:url.pathname});
        if(request.method()==='OPTIONS')return send({});
        assert.equal(request.method(),'GET','Catalog smoke must not mutate or request preview: '+url.pathname);
        if(url.pathname==='/api/auth/me')return send(user);
        if(url.pathname==='/api/health')return send({status:'ok'});
        if(url.pathname==='/api/validation/rules'){
          assert.equal(request.headers().authorization,'Bearer synthetic-offline-token');
          return send(payload);
        }
        if(url.pathname==='/api/catalogs/all')return send({campaigns:[{id:7,label:'Campaña 2026'}],
          lithology_full:[],agua:[],resistencia:[],estructura:[],relleno:[],alteracion:[],rugosidad:[],forma:[],gsi_superficie:[],gsi_estructura:[]});
        if(url.pathname==='/api/ventanas')return send({items:[],kpis:{total_windows:0,total_meters:0,avg_rmr89:0,rmr_classes:{}},total_filtered:0,total_pages:1,page:1});
        return send([]);
      }
      if(url.origin===origin)return route.continue();
      blockedExternal.push(request.url());return route.abort('blockedbyclient');
    });
    await page.goto(origin,{waitUntil:'domcontentloaded'});
    await page.getByRole('heading',{name:'Diccionario de Reglas Geomecánicas',exact:true}).waitFor({state:'visible'});
    await page.getByRole('status').filter({hasText:payload.ruleset_version}).waitFor({state:'visible'});
    const search=page.getByPlaceholder('Buscar regla por código, columna (ej: Nivel, Dist.Celda), fórmula o descripción...');
    for(const rule of rules){
      await search.fill(rule.code);
      const code=page.getByText(rule.code,{exact:true});
      await code.waitFor({state:'visible'});
      const card=code.locator('xpath=..');
      const severity=rule.severity==='CRITICA'?'ALERTA':rule.severity;
      await card.getByText(severity,{exact:true}).waitFor({state:'visible'});
      await card.getByRole('heading',{name:rule.category_name,exact:true}).waitFor({state:'visible'});
      await code.click();
      const close=page.getByTitle('Cerrar (Esc)');
      await close.waitFor({state:'visible'});
      const modal=close.locator('xpath=../..');
      await modal.getByText(rule.code,{exact:true}).waitFor({state:'visible'});
      await modal.getByText(severity,{exact:true}).waitFor({state:'visible'});
      await modal.getByRole('heading',{name:/^Fundamento/}).locator('..').getByText(rule.description,{exact:true}).waitFor({state:'visible'});
      if(rule.technical_formula)await modal.getByText(rule.technical_formula,{exact:true}).waitFor({state:'visible'});
      await modal.getByText('"'+rule.message_template+'"',{exact:true}).waitFor({state:'visible'});
      for(const column of rule.columns)await modal.getByText(column,{exact:true}).waitFor({state:'visible'});
      await close.click();await close.waitFor({state:'detached'});
    }
    assert.ok(apiCalls.some(r=>r.path==='/api/auth/me'));
    assert.ok(apiCalls.some(r=>r.path==='/api/validation/rules'));
    assert.ok(apiCalls.every(r=>r.path!=='/api/validation/windows/preview'));
    assert.deepEqual(runtimeErrors,[],'App catalog runtime errors');
    console.log(JSON.stringify({scenario:catalogScenario.name+'-catalog',browser:'chromium-headless',ruleIds:ids,
      catalogVersion:payload.ruleset_version,modalDetails:'severity-description-formula-message-columns',
      externalRequestsBlocked:blockedExternal.length,
      scope:'Real built App dictionary UI with intercepted catalog API; Excel-only rules stay out of preview; no backend/DB evaluation.'}));
  }finally{
    if(browser)await browser.close();
    await new Promise(resolve=>{server.closeAllConnections?.();server.close(resolve);});
  }
});
}


for (const rejectedFamily of ['catalogs','positive','load','observation','identity','groups','coordinates','mapping','material']) {
test(`App PLT catalogs and positivity (${rejectedFamily}): metadata, edits, late replies, offline and fresh save rejection`, {timeout:120000},async()=>{
  const fixture=JSON.parse(fs.readFileSync(path.join(here,'fixtures/ssot_plt_catalog_preview.json'),'utf8'));
  const {server,origin}=await staticServer();let browser;const releases=[];const errors=[];const dialogs=[];
  let phase='invalid',requests=0,completed=0,held=false,saveRequests=0;
  let catalogPhase='held',catalogRequests=0,catalogCompleted=0;
  let positivePhase='valid',positiveRequests=0,positiveCompleted=0,positiveHeld=false,positiveSaveRequests=0;
  let loadPhase='valid',loadRequests=0,loadCompleted=0,loadHeld=false,loadSaveRequests=0;
  let identityPhase='invalid',identityRequests=0,identityCompleted=0,identitySaveRequests=0;
  const release=()=>{for(const fn of releases.splice(0))fn()};
  try{
    browser=await chromium.launch({headless:true,executablePath:browserExecutable()});
    const context=await browser.newContext({viewport:{width:1440,height:1000},serviceWorkers:'block'});
    await context.addInitScript(draft=>{
      localStorage.clear();localStorage.setItem('geolog_window_current_view','plt_ensayos');
      localStorage.setItem('geolog_active_window_celda',draft.header.celda);
      localStorage.setItem(`geolog_window_${draft.header.celda}`,JSON.stringify(draft));
      localStorage.setItem('geolog_unsaved_windows',JSON.stringify([draft.header.celda]));
    },fixture.draft);
    const page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));
    page.on('dialog',dialog=>{dialogs.push(dialog.message());return dialog.accept()});
    await context.route('**/*',async route=>{
      const req=route.request();const url=new URL(req.url());
      const send=(data,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(data),headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*'}});
      if(url.pathname.startsWith('/api/')){
        if(req.method()==='OPTIONS')return send({});
        if(req.method()!=='GET')assert.ok(['/api/auth/login','/api/validation/windows/preview','/api/validation/plt/catalogs/preview','/api/validation/plt/positive/preview','/api/validation/plt/load/preview','/api/validation/plt/identity/preview'].includes(url.pathname),'SQL write forbidden: '+url.pathname);
        if(url.pathname==='/api/auth/login')return send({access_token:'synthetic-offline-token',token_type:'bearer',user});
        if(url.pathname==='/api/auth/me')return send(user);
        if(url.pathname==='/api/health')return send({status:'ok'});
        if(url.pathname==='/api/catalogs/all')return send({campaigns:[{id:7,label:'Campaña 2026'}],lithology_full:[],agua:[],resistencia:[],estructura:[],relleno:[],alteracion:[],rugosidad:[],forma:[],gsi_superficie:[],gsi_estructura:[]});
        if(url.pathname==='/api/ventanas')return send({items:[],kpis:{total_windows:0,total_meters:0,avg_rmr89:0,rmr_classes:{}},total_filtered:0,total_pages:1,page:1});
        if(url.pathname==='/api/ensayos-plt')return send(fixture.rows);
        if(url.pathname==='/api/validation/plt/catalogs'){
          catalogRequests++;const current=catalogPhase;
          if(current==='held')await new Promise(resolve=>releases.push(resolve));
          if(current==='held')return send({detail:'synthetic options unavailable'},503);
          const data=structuredClone(fixture.catalog);
          data.rules.find(rule=>rule.field==='direccion_rotura').parameters.allowed.push('REMOTE_ONLY');
          await send(data);catalogCompleted++;return;
        }
        if(url.pathname==='/api/validation/windows/preview'){
          const body=req.postDataJSON();const v=fixture.mapping.ruleset_version;
          return send({request_id:body.request_id,draft_revision:body.draft_revision,ruleset_version:v,
            windows:body.windows.map(w=>({...fixture.mapping,client_id:w.header.celda,ruleset_version:v}))});
        }
        if(url.pathname==='/api/validation/plt/identity/preview'){
          assert.equal(req.method(),'POST');assert.equal(req.headers().authorization,'Bearer synthetic-offline-token');
          const body=req.postDataJSON();assert.equal(body.rows.length,4);assert.deepEqual(body.mapping_header,fixture.mapping_header);identityRequests++;
          const current=identityPhase;if(body.operation==='plt_save')identitySaveRequests++;
          if(current==='offline')return send({detail:'synthetic identity unavailable'},503);
          const source=body.operation==='plt_save'&&rejectedFamily==='material'?fixture.material_range:current==='materialRange'?fixture.material_range:current==='materialMatch'?fixture.material_match:current==='specimen'?fixture.specimen_invalid:body.operation==='plt_save'&&rejectedFamily==='mapping'?fixture.mapping_plan:current==='mappingPlan'?fixture.mapping_plan:current==='mappingWarning'?fixture.mapping_warning:current==='mappingCritical'?fixture.mapping_critical:body.operation==='plt_save'&&rejectedFamily==='coordinates'?fixture.coordinate_duplicate:current==='coordinates'?fixture.coordinate_duplicate:body.operation==='plt_save'&&rejectedFamily==='groups'?fixture.group_duplicate:body.operation==='plt_save'&&rejectedFamily==='identity'?fixture.sample_bad_code:current==='duplicate'?fixture.group_duplicate:current==='order'?fixture.group_order:current==='invalid'?fixture.sample_invalid:fixture.sample_valid;
          await send({...source,request_id:body.request_id,draft_revision:body.draft_revision});if(current==='valid')identityCompleted++;return;
        }
        if(url.pathname==='/api/validation/plt/load/preview'){
          assert.equal(req.method(),'POST');assert.equal(req.headers().authorization,'Bearer synthetic-offline-token');
          const body=req.postDataJSON();assert.equal(body.rows.length,4);loadRequests++;
          const current=loadPhase;if(body.operation==='plt_save')loadSaveRequests++;
          if(current==='held'){loadHeld=true;await new Promise(resolve=>releases.push(resolve))}
          if(current==='offline'||(body.operation==='plt_save'&&rejectedFamily==='load'))return send({detail:'synthetic load unavailable'},503);
          const source=current==='missing'||(body.operation==='plt_save'&&rejectedFamily==='observation')?fixture.load_missing:current==='high'||current==='held'?fixture.load_high:current==='precaution'?fixture.load_precaution:fixture.load_valid;
          try{await send({...source,request_id:body.request_id,draft_revision:body.draft_revision});if(current==='valid')loadCompleted++}
          catch(error){if(current!=='held')throw error}return;
        }
        if(url.pathname==='/api/validation/plt/positive/preview'){
          assert.equal(req.method(),'POST');assert.equal(req.headers().authorization,'Bearer synthetic-offline-token');
          const body=req.postDataJSON();assert.equal(body.rows.length,4);positiveRequests++;
          const current=positivePhase;
          if(body.operation==='plt_save')positiveSaveRequests++;
          if(current==='held'){positiveHeld=true;await new Promise(resolve=>releases.push(resolve))}
          if(current==='offline')return send({detail:'synthetic positivity unavailable'},503);
          const bad=current==='invalid'||current==='held'||(body.operation==='plt_save'&&rejectedFamily==='positive');
          const source=bad?fixture.positive_invalid:fixture.positive_valid;
          try{await send({...source,request_id:body.request_id,draft_revision:body.draft_revision});if(current==='valid')positiveCompleted++}
          catch(error){if(current!=='held')throw error}return;
        }
        if(url.pathname==='/api/validation/plt/catalogs/preview'){
          assert.equal(req.method(),'POST');assert.equal(req.headers().authorization,'Bearer synthetic-offline-token');
          const body=req.postDataJSON();assert.equal(body.rows.length,4);requests++;
          const current=phase;
          if(body.operation==='plt_save')saveRequests++;
          if(current==='held'){held=true;await new Promise(resolve=>releases.push(resolve))}
          if(current==='offline')return send({detail:'synthetic unavailable'},503);
          const source=current==='invalid'||current==='held'||(body.operation==='plt_save'&&rejectedFamily==='catalogs')?fixture.invalid:fixture.valid;
          try{await send({...source,request_id:body.request_id,draft_revision:body.draft_revision});if(current==='valid')completed++}
          catch(error){if(current!=='held')throw error}
          return;
        }
        assert.equal(req.method(),'GET','SQL write forbidden: '+url.pathname);return send([]);
      }
      if(url.origin===origin)return route.continue();return route.abort('blockedbyclient');
    });
    await page.goto(origin,{waitUntil:'domcontentloaded'});
    await page.getByPlaceholder('ej: ADMIN o usuario@gema.com').fill('SSOT_UI_SYNTHETIC');
    await page.locator('input[type="password"]').fill('synthetic-only-password');
    await page.getByRole('button',{name:'Iniciar Sesión',exact:true}).click();
    await page.locator('#plt-tipo_fractura-0').waitFor({state:'attached'});
    await waitFor(()=>requests>0,'PLT initial preview');
    const expand=page.locator('button[title*="validaciones QA/QC pendientes"]');await expand.waitFor({state:'visible'});await expand.click();
    for(const issue of fixture.invalid.issues)await page.getByText(issue.message,{exact:true}).first().waitFor({state:'visible'});
    async function gate(blocked,error){
      await page.getByTitle('Guardar todos los cambios en SQL Server').click();
      const button=page.getByRole('button',{name:/Guardar Cambios$/});await button.waitFor({state:'visible'});
      await waitFor(async()=>await button.isDisabled()===blocked,'PLT save gate '+blocked);
      if(error)await page.locator('.fixed.inset-0').getByText(error).first().waitFor({state:'visible'});
      if(loadPhase==='missing')await page.locator('.fixed.inset-0').getByText('Vacío',{exact:true}).waitFor({state:'visible'});
      await page.getByRole('button',{name:'Cancelar',exact:true}).click();await button.waitFor({state:'detached'});
    }
    async function edit(field,value,row=0){
      const cell=page.locator(`#plt-${field}-${row}`);await cell.scrollIntoViewIfNeeded();await cell.dblclick();
      const select=page.getByTestId('floating-select');await select.waitFor({state:'visible'});await select.selectOption(value);await select.press('Enter');
    }
    assert.equal((await page.locator('#plt-tipo_fractura-0').textContent()).trim(),'BAD');
    await waitFor(()=>catalogRequests>0,'held remote editor options');
    const fractureCell=page.locator('#plt-tipo_fractura-0');await fractureCell.scrollIntoViewIfNeeded();await fractureCell.dblclick();
    assert.equal(await page.getByTestId('floating-select').count(),0,'Pending metadata must not open a fallback select');
    const observations=page.locator('#plt-observaciones-0');await observations.scrollIntoViewIfNeeded();await observations.dblclick();
    const textEditor=page.getByTestId('floating-input');await textEditor.fill('KEEP_WHILE_OPTIONS_PENDING');await textEditor.press('Enter');
    release();await page.getByRole('button',{name:'Reintentar opciones PLT',exact:true}).waitFor({state:'visible'});
    assert.equal((await fractureCell.textContent()).trim(),'BAD','Metadata failure must not correct raw data');
    await fractureCell.scrollIntoViewIfNeeded();await fractureCell.dblclick();assert.equal(await page.getByTestId('floating-select').count(),0);
    catalogPhase='valid';await page.getByRole('button',{name:'Reintentar opciones PLT',exact:true}).click();
    await waitFor(()=>catalogCompleted>0,'recovered remote options');
    const directionCell=page.locator('#plt-direccion_rotura-0');await directionCell.scrollIntoViewIfNeeded();await directionCell.dblclick();
    const choices=page.getByTestId('floating-select');await choices.waitFor({state:'visible'});
    const choiceValues=await choices.locator('option').evaluateAll(options=>options.map(option=>option.value));
    assert.ok(choiceValues.includes('N/A')&&choiceValues.includes('REMOTE_ONLY'),'Server options reach the editor without TS lists');
    assert.equal(await choices.locator('option[value="BAD"]').isDisabled(),true);
    assert.equal(await choices.inputValue(),'BAD');await choices.press('Escape');
    assert.equal((await directionCell.textContent()).trim(),'BAD','Opening/canceling keeps the original value');
    for(const issue of fixture.identity_invalid.issues)await page.getByText(issue.message,{exact:true}).first().waitFor({state:'visible'});
    assert.equal((await page.locator('#plt-muestra-0').textContent()).trim(),'E');
    identityPhase='valid';await edit('muestra','A');await waitFor(()=>identityCompleted>0,'corrected sample preview');
    for(const issue of fixture.identity_invalid.issues)await page.getByText(issue.message,{exact:true}).waitFor({state:'detached'});
    await gate(true);phase='valid';await edit('tipo_fractura','M');await edit('direccion_rotura','Pa');
    await waitFor(()=>completed>0,'valid PLT preview');
    for(const issue of fixture.invalid.issues)await page.getByText(issue.message,{exact:true}).waitFor({state:'detached'});
    await gate(false);
    identityPhase='duplicate';await edit('muestra','B');
    const expandGroup=page.locator('button[title*="validaciones QA/QC pendientes"]');
    await waitFor(async()=>await expandGroup.isVisible()||await page.getByText(fixture.group_duplicate.issues[0].message,{exact:true}).first().isVisible(),'sample group panel');
    if(await expandGroup.isVisible())await expandGroup.click();
    for(const issue of fixture.group_duplicate.issues)await page.getByText(issue.message,{exact:true}).first().waitFor({state:'visible'});
    await gate(true);
    identityPhase='order';await edit('muestra','A',1);
    for(const issue of fixture.group_order.issues)await page.getByText(issue.message,{exact:true}).first().waitFor({state:'visible'});
    for(const issue of fixture.group_duplicate.issues.filter(issue=>['PLT_MUESTRA_DUPLICADA','PLT_MUESTRAS_CANTIDAD_ABCD'].includes(issue.ruleId)))assert.equal(await page.getByText(issue.message,{exact:true}).count(),0);
    await gate(false);
    identityPhase='valid';const groupBefore=identityCompleted;await edit('muestra','A');await edit('muestra','B',1);
    await waitFor(()=>identityCompleted>groupBefore,'canonical group recovery');await gate(false);
    async function editNumber(field,value,row=0){
      const cell=page.locator(`#plt-${field}-${row}`);await cell.scrollIntoViewIfNeeded();await cell.dblclick();
      const input=page.getByTestId('floating-input');await input.waitFor({state:'visible'});await input.fill(value);await input.press('Enter');
    }
    identityPhase='coordinates';await editNumber('este','791000',1);
    const coordinateIssue=fixture.coordinate_duplicate.issues.find(issue=>issue.ruleId==='PLT_COORD_DUPLICADAS');
    const expandCoordinates=page.locator('button[title*="validaciones QA/QC pendientes"]');
    await waitFor(async()=>await expandCoordinates.isVisible()||await page.getByText(coordinateIssue.message,{exact:true}).first().isVisible(),'coordinate duplicate panel');
    if(await expandCoordinates.isVisible())await expandCoordinates.click();
    await page.getByText(coordinateIssue.message,{exact:true}).first().waitFor({state:'visible'});await gate(true);
    identityPhase='valid';const coordinatesBefore=identityCompleted;await editNumber('este','791000.1',1);
    await waitFor(()=>identityCompleted>coordinatesBefore,'coordinate edit revalidates sample batch');
    await page.getByText(coordinateIssue.message,{exact:true}).waitFor({state:'detached'});await gate(false);
    identityPhase='mappingPlan';await editNumber('este','790999');
    const planIssue=fixture.mapping_plan.issues.find(issue=>issue.ruleId==='PLT_COORD_FUERA_FROM_TO');
    const expandMapping=page.locator('button[title*="validaciones QA/QC pendientes"]');
    await waitFor(async()=>await expandMapping.isVisible()||await page.getByText(planIssue.message,{exact:true}).first().isVisible(),'mapping bounds panel');
    if(await expandMapping.isVisible())await expandMapping.click();
    await page.getByText(planIssue.message,{exact:true}).first().waitFor({state:'visible'});await gate(true);
    identityPhase='valid';const planBefore=identityCompleted;await editNumber('este','791000');
    await waitFor(()=>identityCompleted>planBefore,'plan bounds recovery');await gate(false);
    identityPhase='mappingWarning';await editNumber('elevacion','4001');
    await waitFor(async()=>await expandMapping.isVisible()||await page.getByText(fixture.mapping_warning.issues[0].message,{exact:true}).first().isVisible(),'elevation warning panel');
    if(await expandMapping.isVisible())await expandMapping.click();
    await page.getByText(fixture.mapping_warning.issues[0].message,{exact:true}).first().waitFor({state:'visible'});await gate(false);
    identityPhase='mappingCritical';await editNumber('elevacion','4001.6');
    await page.getByText(fixture.mapping_critical.issues[0].message,{exact:true}).first().waitFor({state:'visible'});await gate(true);
    identityPhase='valid';const cotaBefore=identityCompleted;await editNumber('elevacion','4000');
    await waitFor(()=>identityCompleted>cotaBefore,'elevation bounds recovery');await gate(false);
    for(const id of ['PLT_LITOLOGIA_DISTINTA_MAPEO','PLT_DIAMETRO_EQUIV_TOLERANCIA']){
      const warning=fixture.sample_valid.issues.find(issue=>issue.ruleId===id);assert.ok(warning,'imported source warning '+id);
      await page.getByText(warning.message,{exact:true}).first().waitFor({state:'visible'});
    }
    identityPhase='materialRange';await editNumber('factor_conversion_k','4');
    const kRange=fixture.material_range.issues.find(issue=>issue.ruleId==='PLT_FACTOR_K_RANGO');
    await page.getByText(kRange.message,{exact:true}).first().waitFor({state:'visible'});await gate(true);
    identityPhase='materialMatch';await editNumber('factor_conversion_k','10.05');
    const kMatch=fixture.material_match.issues.find(issue=>issue.ruleId==='PLT_FACTOR_K_INCONGRUENTE');
    await page.getByText(kMatch.message,{exact:true}).first().waitFor({state:'visible'});await gate(false);
    identityPhase='valid';const kBefore=identityCompleted;await editNumber('factor_conversion_k','9.87');
    await waitFor(()=>identityCompleted>kBefore,'K recovery');await gate(false);
    identityPhase='specimen';await editNumber('espesor_d','1');
    const geometry=fixture.specimen_invalid.issues.find(issue=>issue.ruleId==='PLT_GEOMETRIA_FUERA_NORMA');
    await page.getByText(geometry.message,{exact:true}).first().waitFor({state:'visible'});await gate(false);
    identityPhase='valid';const specimenBefore=identityCompleted;await editNumber('espesor_d','3');
    await waitFor(()=>identityCompleted>specimenBefore,'specimen recovery');
    await page.getByText(geometry.message,{exact:true}).waitFor({state:'detached'});await gate(false);
    loadPhase='high';const loadInitial=loadRequests;await editNumber('fuerza_p','65');
    await waitFor(()=>loadRequests>loadInitial,'load warning preview request');
    const expandLoad=page.locator('button[title*="validaciones QA/QC pendientes"]');
    await waitFor(async()=>await expandLoad.isVisible()||await page.getByText(fixture.load_high.issues[0].message,{exact:true}).first().isVisible(),'load QA panel mounted');
    if(await expandLoad.isVisible())await expandLoad.click();
    for(const issue of fixture.load_high.issues)await page.getByText(issue.message,{exact:true}).first().waitFor({state:'visible'});
    await gate(false); // Existing P>60 UI warning with observations must not become critical.
    async function editObservation(value){
      const cell=page.locator('#plt-observaciones-0');await cell.scrollIntoViewIfNeeded();await cell.dblclick();
      const editor=page.getByTestId('floating-input');await editor.fill(value);await editor.press('Enter');
    }
    loadPhase='missing';await editObservation('');
    const missing=fixture.load_missing.issues.find(issue=>issue.fieldId==='plt-observaciones-0');
    await page.getByText(missing.message,{exact:true}).first().waitFor({state:'visible'});await gate(true);
    loadPhase='high';await editObservation('COMENTARIO DEL USUARIO');
    await page.getByText(missing.message,{exact:true}).waitFor({state:'detached'});await gate(false);

    loadPhase='precaution';await editNumber('fuerza_p','57');
    for(const issue of fixture.load_precaution.issues)await page.getByText(issue.message,{exact:true}).first().waitFor({state:'visible'});
    await gate(false);
    loadPhase='held';await editNumber('fuerza_p','65');await waitFor(()=>loadHeld,'held load response');await gate(true);
    loadPhase='valid';const loadBefore=loadCompleted;await editNumber('fuerza_p','10');await waitFor(()=>loadCompleted>loadBefore,'latest load response');release();await page.waitForTimeout(350);
    for(const issue of fixture.load_high.issues)assert.equal(await page.getByText(issue.message,{exact:true}).count(),0);
    loadPhase='offline';await editNumber('fuerza_p','20');await gate(true,/HTTP 503/);
    loadPhase='valid';const loadRecovered=loadCompleted;await editNumber('fuerza_p','10');await waitFor(()=>loadCompleted>loadRecovered,'load recovery');await gate(false);
    positivePhase='invalid';await editNumber('espesor_d','0');await editNumber('fuerza_p','0');
    const expandPositive=page.locator('button[title*="validaciones QA/QC pendientes"]');
    if(await expandPositive.isVisible())await expandPositive.click();
    for(const issue of fixture.positive_invalid.issues)await page.getByText(issue.message,{exact:true}).first().waitFor({state:'visible'});
    assert.equal((await page.locator('#plt-espesor_d-0').textContent()).trim(),'0');await gate(true);
    positivePhase='held';await editNumber('espesor_d','3');await waitFor(()=>positiveHeld,'held positivity response');await gate(true);
    positivePhase='valid';const positiveBefore=positiveCompleted;await editNumber('fuerza_p','10');
    await waitFor(()=>positiveCompleted>positiveBefore,'latest positivity response');release();await page.waitForTimeout(350);
    for(const issue of fixture.positive_invalid.issues)assert.equal(await page.getByText(issue.message,{exact:true}).count(),0);
    positivePhase='offline';await editNumber('espesor_d','2');await gate(true,/HTTP 503/);
    positivePhase='valid';const recoveredBefore=positiveCompleted;await editNumber('espesor_d','3');
    await waitFor(()=>positiveCompleted>recoveredBefore,'positivity recovery');await gate(false);
    phase='held';await edit('tipo_fractura','E');await waitFor(()=>held,'held PLT preview');await gate(true);
    phase='valid';const before=completed;await edit('tipo_fractura','C');await waitFor(()=>completed>before,'new PLT preview');release();
    await page.waitForTimeout(350);for(const issue of fixture.invalid.issues)assert.equal(await page.getByText(issue.message,{exact:true}).count(),0);
    phase='offline';await edit('tipo_fractura','M');await gate(true,/HTTP 503/);
    phase='valid';const prior=completed;await edit('tipo_fractura','E');await waitFor(()=>completed>prior,'PLT recovery');await gate(false);
    identityPhase='offline';await edit('muestra','B');await edit('muestra','A',1);await gate(true,/HTTP 503/);
    identityPhase='valid';const identityBefore=identityCompleted;await edit('muestra','A');await edit('muestra','B',1);
    await waitFor(()=>identityCompleted>identityBefore,'identity recovery');await gate(false);
    await page.getByTitle('Guardar todos los cambios en SQL Server').click();
    await page.getByRole('button',{name:/Guardar Cambios$/}).click();await waitFor(()=>saveRequests>0&&positiveSaveRequests>0&&loadSaveRequests>0&&identitySaveRequests>0,'fresh PLT save reviews');
    await waitFor(()=>dialogs.some(message=>message.includes(rejectedFamily==='load'?'HTTP 503':'No se puede guardar ensayos PLT')),'fresh PLT rejection before SQL');
    await waitFor(()=>errors.length===0,'no runtime errors');assert.deepEqual(errors,[]);
    console.log(JSON.stringify({scenario:'plt-catalogs-positive',rejectedFamily,requests,saveRequests,catalogRequests,positiveRequests,positiveSaveRequests,loadRequests,loadSaveRequests,identityRequests,identitySaveRequests,scope:'App/headless APIs intercepted, stale/offline/save rejection; no SQL writes'}));
  }finally{release();if(browser)await browser.close();await new Promise(resolve=>{server.closeAllConnections?.();server.close(resolve)})}
});

}
