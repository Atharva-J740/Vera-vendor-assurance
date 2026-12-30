import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {SCENARIOS, makeRegistry, review} from '../dist/engine.mjs';

// Render the actual browser report markup in a minimal test environment. These tests
// verify output and regression behavior; they are not a visual browser/layout test.
const src=name=>readFileSync(new URL(`../dist/${name}`,import.meta.url),'utf8');
const script=src('engine.mjs').replace(/^export\s+/gm,'')+'\n'+src('app.mjs').replace(/^import .*? from '\.\/engine\.mjs';\r?\n/,'');
function renderReport(run,registry=makeRegistry()){
  const element={innerHTML:'',querySelector:()=>null,addEventListener:()=>{}};
  const ctx=vm.createContext({document:{getElementById:()=>element},localStorage:{getItem:()=>JSON.stringify({version:1,runs:[run],registry})},__run:run,console});
  vm.runInContext(script,ctx);
  vm.runInContext('currentRun=__run; view="result"; render();',ctx);
  return element.innerHTML;
}
const sample=id=>SCENARIOS.find(s=>s.id===id).make();

test('Duplicate report contains a side-by-side registry comparison with the observed beneficiary and matched account token',async()=>{
  const run=await review(sample('duplicate'));const html=renderReport(run);
  assert.match(html,/Compare with existing vendor/);assert.match(html,/Incoming submission/);assert.match(html,/Existing registry record/);
  assert.match(html,/Same beneficiary/);assert.match(html,/Bank beneficiary/);assert.match(html,/VR-1001/);
  assert.match(html,/beneficiary-row/);assert.match(html,/•••• 7192/);assert.doesNotMatch(html,/DEMO-ACCT-7192/);
});
test('Combined audit checklist renders every flagged and passed check, with flagged red-cross rows first',async()=>{
  const run=await review(sample('duplicate'));const html=renderReport(run);
  assert.match(html,/<summary>Audit checklist/);assert.match(html,new RegExp(`${run.decision.passed} passed`));assert.match(html,new RegExp(`${run.decision.flags} flagged`));
  const flagged=(html.match(/class="pass-line audit-line audit-flag"/g)||[]).length;
  const passes=(html.match(/class="pass-line audit-line "/g)||[]).length;
  assert.equal(flagged,run.decision.flags);assert.equal(passes,run.decision.passed);
  assert.ok(html.indexOf('aria-label="Flagged"')<html.indexOf('aria-label="Passed"'));
  assert.match(html,/aria-label="Flagged"[^]*?m9 9 6 6m0-6-6 6/);
});
test('Shared account report shows both different company names without claiming same beneficiary',async()=>{
  const s=sample('clean');s.bankRef='DEMO-ACCT-7192';s.docs.bank=s.docs.bank.replace('DEMO-ACCT-4061',s.bankRef);
  const run=await review(s);const html=renderReport(run);
  assert.match(html,/Asterfield Components Pvt Ltd/);assert.match(html,/Northridge Industrial Services Pvt Ltd/);
  assert.match(html,/Different beneficiary/);assert.match(html,/Shared account reference/);assert.doesNotMatch(html,/>Same beneficiary</);
});
test('Historical reports support the complete audit list and labeled legacy comparison without claiming masked account equality',async()=>{
  const run=await review(sample('duplicate'));delete run.registryMatches;const registry=makeRegistry();for(const row of registry)delete row.beneficiary;
  const html=renderReport(run,registry);assert.match(html,/Same beneficiary/);assert.match(html,/earlier report compares against the current registry/);assert.match(html,/full account-token comparison was not saved/);
  assert.match(html,/aria-label="Flagged"/);assert.match(html,/Unavailable/);
});
test('Clean report displays passed checks and zero flagged rows without misleading registry match details',async()=>{
  const run=await review(sample('clean'));const html=renderReport(run);assert.match(html,/0 flagged/);assert.doesNotMatch(html,/class="pass-line audit-line audit-flag"/);assert.doesNotMatch(html,/Compare with existing vendor/);
});

function renderGuide(){
  const element={innerHTML:'',querySelector:()=>null,addEventListener:()=>{}};
  const ctx=vm.createContext({document:{getElementById:()=>element},localStorage:{getItem:()=>null},console});
  vm.runInContext(script,ctx);vm.runInContext('view="guide"; render();',ctx);return element.innerHTML;
}
test('Recruiter guide is a real navigation view and attributes the case study to Atharva Jagadale',()=>{
  const html=renderGuide();assert.match(html,/data-view="guide"/);assert.match(html,/Solution guide/);assert.match(html,/class="author-name">Atharva Jagadale/);assert.match(html,/A solution by <strong>Atharva Jagadale/);
  for(const id of ['problem','workflow','cases','logic','data','product','testing','boundaries','roadmap']){assert.ok(html.includes(`id="guide-${id}"`));assert.ok(html.includes(`data-action="guide-jump:${id}"`));}
});
test('Guide documents every real scenario and links to the existing editable scenario loader',()=>{
  const html=renderGuide();for(const scenario of SCENARIOS){assert.ok(html.includes(scenario.title));assert.ok(html.includes(`data-action="scenario:${scenario.id}"`));}
  assert.equal((html.match(/<article class="guide-case">/g)||[]).length,SCENARIOS.length);assert.match(html,/Expected results below assume a fresh registry/);
  assert.match(html,/PS-2 requirement/);assert.match(html,/not an allegation of fraud/);
});
test('Guide truthfully documents local persistence, scope boundaries and actual test strategy',()=>{
  const html=renderGuide();assert.match(html,/Only an approved outcome creates a new registry record/);assert.match(html,/three fictional pre-existing/);assert.match(html,/localStorage/);assert.match(html,/does not call an LLM/);assert.match(html,/not screenshot-based or full browser automation/);assert.match(html,/npm test/);
});
