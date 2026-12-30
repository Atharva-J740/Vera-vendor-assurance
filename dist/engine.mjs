/** Vera's deterministic, explainable review engine. All identifiers are demo data. */
export const VERSION = '1.0';
export const COUNTRIES = { IN: 'India', US: 'United States', GB: 'United Kingdom' };
export const DOCS = {
  registration: { title: 'Company registration', fields: ['legalName','country','registrationId'] },
  tax: { title: 'Tax registration', fields: ['legalName','country','taxId'] },
  bank: { title: 'Bank confirmation', fields: ['beneficiary','bankRef'] }
};
export const STAGES = [
  { id: 'intake', title: 'Intake & normalization', desc: 'Check required submission fields and standardize identifiers.' },
  { id: 'extraction', title: 'Evidence extraction', desc: 'Read document fields and retain their original evidence.' },
  { id: 'validation', title: 'Policy validation', desc: 'Apply jurisdiction, format and document completeness rules.' },
  { id: 'consistency', title: 'Cross-document reconciliation', desc: 'Compare the vendor’s claim with independent evidence.' },
  { id: 'registry', title: 'Registry & duplicate screening', desc: 'Check for exact duplicate vendors and reused account references.' },
  { id: 'decision', title: 'Decision & follow-up', desc: 'Apply explicit decision gates and prepare an actionable response.' }
];

const LABELS = {
  legalName: ['legal name','legalname','company name','company','registered name','registered company name','entity name','vendor name'],
  country: ['country','jurisdiction','country code','countrycode','registration country'],
  registrationId: ['registration number','registration id','registrationid','company registration number','company registration no','registration no','cin','company number'],
  taxId: ['tax id','taxid','tax number','tax registration number','gstin','ein','vat number','vat','tax identification number'],
  beneficiary: ['beneficiary','beneficiary name','bank account name','account holder','account holder name','account name','account holder legal name'],
  bankRef: ['account reference','account ref','bank reference','bank ref','bankref','bank account reference','account token','account number','bank account'],
  docType: ['document type','doc type','doctype','type','document']
};
const FIELD_LABELS = { legalName:'Legal name', country:'Country', registrationId:'Registration number', taxId:'Tax identifier', beneficiary:'Account beneficiary', bankRef:'Account reference', docType:'Document type' };
const DOC_TYPES = { registration:['registration','company registration','business registration','certificate of incorporation','incorporation'], tax:['tax','tax registration','tax certificate','gst registration','vat registration','ein confirmation'], bank:['bank','bank confirmation','bank proof','bank letter','account confirmation'] };
const MAX_DOC_LENGTH = 100_000;
const c = value => String(value ?? '').trim();
const labelKey = value => c(value).replace(/([a-z])([A-Z])/g,'$1 $2').toLowerCase().replaceAll('_',' ').replaceAll('-',' ').replace(/\s+/g,' ').trim();
const canonical = value => c(value).toUpperCase().replace(/[^A-Z0-9]/g,'');
const country = value => ({ INDIA:'IN', IND:'IN', 'UNITED STATES':'US', 'UNITED STATES OF AMERICA':'US', USA:'US', 'UNITED KINGDOM':'GB', UK:'GB', GBR:'GB' })[c(value).toUpperCase()] || c(value).toUpperCase();
const masked = value => {const v=c(value); return v ? `•••• ${v.slice(-4)}` : 'Not provided';};
export function normalizeName(value) {
  return c(value).normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/&/g,' and ').replace(/[^a-z0-9]+/g,' ').trim().replace(/\b(private|pvt)\s+(limited|ltd)\s*$/,'').replace(/\b(limited|ltd|llc|incorporated|inc|corp|corporation|plc|llp)\s*$/,'').replace(/\s+/g,' ').trim();
}
export function similarity(a,b) {
  a=normalizeName(a); b=normalizeName(b); if (!a || !b) return 0; if(a===b) return 1;
  let previous=Array.from({length:b.length+1},(_,i)=>i);
  for (let i=1;i<=a.length;i++) {const current=[i]; for(let j=1;j<=b.length;j++) current[j]=Math.min(current[j-1]+1,previous[j]+1,previous[j-1]+(a[i-1]===b[j-1]?0:1)); previous=current;}
  const left=new Set(a.split(' ')),right=new Set(b.split(' ')); const overlap=[...left].filter(x=>right.has(x)).length;
  return Math.max(1-previous[b.length]/Math.max(a.length,b.length),2*overlap/(left.size+right.size));
}
export const validTax = (id, jurisdiction) => {
  const raw=c(id).toUpperCase();
  if(jurisdiction==='IN') return /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[A-Z0-9]$/.test(raw);
  if(jurisdiction==='US') return /^\d{2}-?\d{7}$/.test(raw);
  if(jurisdiction==='GB') return /^(?:GB)?\d{9}$/.test(raw);
  return false;
};
export const normalizeTax = (id, jurisdiction) => jurisdiction==='GB' ? canonical(id).replace(/^GB/,'') : canonical(id);
export const normalizeRef = value => canonical(value);
const validRef = value => /^DEMO-[A-Z0-9]+(?:-[A-Z0-9]+)*$/i.test(c(value)) && c(value).length>=10 && c(value).length<=40;
const sameValue = (field,a,b) => field==='country' ? country(a)===country(b) : field==='legalName'||field==='beneficiary' ? normalizeName(a)===normalizeName(b) : canonical(a)===canonical(b);

/** Parse transparent key/value text or a flat JSON object. Conflicting values are not trusted. */
export function extractDocument(raw, kind) {
  const source=c(raw); const fields={}, evidence={}, conflicts=[], unrecognized=[];
  if(!source) return { kind, present:false, fields, evidence, conflicts, unrecognized, problem:'Document not supplied' };
  if(source.length>MAX_DOC_LENGTH) return { kind,present:true,fields,evidence,conflicts,unrecognized,problem:'Document exceeds the 100 KB text limit' };
  let pairs=[];
  if(source.startsWith('{')) {
    try { const obj=JSON.parse(source); if(!obj || typeof obj!=='object' || Array.isArray(obj)) throw Error(); pairs=Object.entries(obj).filter(([,v])=>typeof v==='string'||typeof v==='number').map(([key,value])=>({key,value:c(value),line:`JSON: ${key}`})); }
    catch {return {kind,present:true,fields,evidence,conflicts,unrecognized,problem:'Invalid JSON object; provide flat key/value evidence'};}
  } else {
    for(const [i,line] of source.split(/\r?\n/).entries()) {
      const match=line.match(/^\s*([^:=]{1,80})\s*[:=]\s*(.*?)\s*$/); if(match) pairs.push({key:match[1], value:c(match[2]), line:`Line ${i+1}: ${match[1].trim()}`});
    }
  }
  for(const pair of pairs) {
    const k=labelKey(pair.key); const field=Object.keys(LABELS).find(f=>LABELS[f].includes(k));
    if (!field) {if(unrecognized.length<12)unrecognized.push(pair.key);continue;}
    if(!pair.value)continue;
    if(pair.value.length>250) { conflicts.push({field,first:'Oversized field',second:'Value exceeds limit'});delete fields[field];continue; }
    if(conflicts.some(x=>x.field===field)) continue;
    if(fields[field] && !sameValue(field,fields[field],pair.value)) {conflicts.push({field,first:field==='bankRef'?masked(fields[field]):fields[field],second:field==='bankRef'?masked(pair.value):pair.value});delete fields[field];continue;}
    fields[field]=pair.value; evidence[field]=pair.line;
  }
  let problem='';
  if(fields.docType && !DOC_TYPES[kind]?.includes(labelKey(fields.docType))) problem=`Document declares “${fields.docType}”, not ${DOCS[kind].title.toLowerCase()}`;
  else if(!Object.keys(fields).some(key=>key!=='docType')) problem='No recognized evidence fields; use labeled text or a flat JSON object';
  return {kind,present:true,fields,evidence,conflicts,unrecognized,problem};
}

export const makeRegistry = () => [
  {id:'VR-1001',legalName:'Northridge Industrial Services Pvt Ltd',country:'IN',taxId:'27NRTGS4821K1Z4',beneficiary:'Northridge Industrial Services Pvt Ltd',bankRef:'DEMO-ACCT-7192',source:'Demo registry'},
  {id:'VR-1002',legalName:'Harborline Systems LLC',country:'US',taxId:'98-7654321',beneficiary:'Harborline Systems LLC',bankRef:'DEMO-ACCT-8291',source:'Demo registry'},
  {id:'VR-1003',legalName:'Cedar Vale Supplies Ltd',country:'GB',taxId:'GB923456781',beneficiary:'Cedar Vale Supplies Ltd',bankRef:'DEMO-ACCT-9328',source:'Demo registry'}
];

/** Capture only observed registry evidence. Match on full values before masking account tokens. */
function recordRegistryMatch(ctx, row, reason) {
  const existing=ctx.registryMatches.find(m=>m.registryId===row.id);
  if(existing){if(!existing.reasons.includes(reason))existing.reasons.push(reason);return;}
  const s=ctx.submission, bank=ctx.documents.bank;
  const beneficiary=bank?.present&&!bank.problem?bank.fields.beneficiary||'':'';
  const nameMatch=(a,b)=>normalizeName(a)&&normalizeName(b)?(normalizeName(a)===normalizeName(b)?'Match':'Different'):'Unavailable';
  const match=(a,b,eq)=>a&&b?(eq?'Match':'Different'):'Unavailable';
  ctx.registryMatches.push({
    registryId:row.id,reasons:[reason],
    submitted:{legalName:s.legalName,country:s.country,taxId:s.taxId,beneficiary,bankRef:masked(s.bankRef)},
    registered:{legalName:row.legalName,country:row.country,taxId:row.taxId,beneficiary:row.beneficiary||'',bankRef:masked(row.bankRef)},
    comparison:{
      legalName:nameMatch(s.legalName,row.legalName),
      beneficiary:nameMatch(beneficiary,row.beneficiary),
      country:match(s.country,row.country,s.country===row.country),
      taxId:match(s.taxId,row.taxId,s.country===row.country&&normalizeTax(s.taxId,s.country)===normalizeTax(row.taxId,row.country)),
      bankRef:validRef(s.bankRef)&&validRef(row.bankRef)?(normalizeRef(s.bankRef)===normalizeRef(row.bankRef)?'Match':'Different'):'Unavailable'
    }
  });
}

function makeDocs(s) {
  return {
    registration: `Document type: Company registration\nRegistered name: ${s.legalName}\nJurisdiction: ${COUNTRIES[s.country] || s.country}\nRegistration number: ${s.registrationId}\n`,
    tax: `Document type: Tax registration\nLegal name: ${s.legalName}\nCountry: ${s.country}\nTax ID: ${s.taxId}\n`,
    bank: `Document type: Bank confirmation\nAccount holder: ${s.legalName}\nAccount reference: ${s.bankRef}\n`
  };
}
const base = {legalName:'Asterfield Components Pvt Ltd',country:'IN',registrationId:'DEMO-REG-4061',taxId:'27ASTFC6204K1Z7',bankRef:'DEMO-ACCT-4061',email:'accounts@asterfield.example'};
function fixture(changes={}, docsChanges={}) {const s={...base,...changes};return { ...s,docs:{...makeDocs(s),...docsChanges} };}
const duplicate = makeRegistry()[0];
export const SCENARIOS = [
  {id:'clean',title:'Complete submission',subtitle:'Consistent company, tax and banking evidence',expected:'Approved',detail:'A clean first-time vendor with matching records.',make:()=>fixture()},
  {id:'missing',title:'Missing bank evidence',subtitle:'A required confirmation was not attached',expected:'Pending',detail:'Submission is otherwise valid; the vendor needs to provide one document.',make:()=>fixture({legalName:'Birchstone Packaging Pvt Ltd',registrationId:'DEMO-REG-4062',taxId:'27BIRSP6205K1Z8',bankRef:'DEMO-ACCT-4062',email:'accounts@birchstone.example'},{bank:''})},
  {id:'mismatch',title:'Beneficiary mismatch',subtitle:'Bank account belongs to a different entity',expected:'Pending',detail:'A legitimate-looking form conflicts with the supplied banking evidence.',make:()=>{const s=fixture({legalName:'Cobaltline Manufacturing Pvt Ltd',registrationId:'DEMO-REG-4063',taxId:'27COBLM6206K1Z9',bankRef:'DEMO-ACCT-4063',email:'accounts@cobaltline.example'});s.docs.bank=s.docs.bank.replace(s.legalName,'Cobaltline Trading Pvt Ltd');return s;}},
  {id:'duplicate',title:'Duplicate registration',subtitle:'Already-onboarded vendor reapplies',expected:'Rejected',detail:'Exact legal identity and tax identifier match an existing registry record.',make:()=>fixture({...duplicate,registrationId:'DEMO-REG-7192',email:'accounts@northridge.example'})},
  {id:'taxconflict',title:'Subtle tax ID conflict',subtitle:'Two individually valid IDs disagree',expected:'Pending',detail:'One changed digit exposes a cross-document inconsistency.',make:()=>{const s=fixture({legalName:'Dovetail Materials Pvt Ltd',registrationId:'DEMO-REG-4065',taxId:'27DOVTM6208K1Z1',bankRef:'DEMO-ACCT-4065',email:'accounts@dovetail.example'});s.docs.tax=s.docs.tax.replace(s.taxId,'27DOVTM6209K1Z1');return s;}}
];
export function blankSubmission() {return {legalName:'',country:'IN',registrationId:'',taxId:'',bankRef:'',email:'',docs:{registration:'',tax:'',bank:''}};}

function normalizeSubmission(input) {
  const out=blankSubmission();
  for(const key of ['legalName','country','registrationId','taxId','bankRef','email']) out[key]=c(input?.[key]).slice(0,250);
  out.country=country(out.country); out.taxId=out.taxId.toUpperCase(); out.bankRef=out.bankRef.toUpperCase();
  for(const kind of Object.keys(DOCS)) out.docs[kind]=c(input?.docs?.[kind]).slice(0,MAX_DOC_LENGTH+1);
  return out;
}
function check(ctx, stage, code, title, outcome, severity, source, observed, action='', gate='') {
  const finding={stage,code,title,outcome,severity,source,observed,action,gate};ctx.checks.push(finding);return finding;
}
const ok = (ctx,stage,code,title,source,observed) => check(ctx,stage,code,title,'Pass','None',source,observed);
const issue = (ctx,stage,code,title,severity,source,observed,action,gate='pending') => check(ctx,stage,code,title,'Flag',severity,source,observed,action,gate);

const handlers = {
  intake(ctx) {
    const s=ctx.submission;const required=['legalName','country','registrationId','taxId','bankRef','email'];
    for(const key of required) {
      const name=FIELD_LABELS[key]||'Contact email';
      if(!s[key] || (key==='legalName' && !normalizeName(s[key]))) issue(ctx,'intake',`missing_${key}`,`Missing ${name.toLowerCase()}`,'Medium','Submission',`${name} is required.`,`Provide the ${name.toLowerCase()}.`);
      else ok(ctx,'intake',`present_${key}`,`${name} supplied`,'Submission',key==='bankRef'?masked(s[key]):s[key]);
    }
    return `${required.filter(k=>s[k]).length}/${required.length} submission fields supplied`;
  },
  extraction(ctx) {
    for(const [kind,meta] of Object.entries(DOCS)) {
      const doc=extractDocument(ctx.submission.docs[kind],kind);ctx.documents[kind]=doc;
      if(!doc.present) issue(ctx,'extraction',`doc_missing_${kind}`,`${meta.title} missing`,'Medium',meta.title,'No document attached.',`Supply ${meta.title.toLowerCase()} evidence.`);
      else if(doc.problem) issue(ctx,'extraction',`doc_unreadable_${kind}`,`${meta.title} needs attention`,'High',meta.title,doc.problem,`Replace ${meta.title.toLowerCase()} with the correct labeled evidence.`);
      else ok(ctx,'extraction',`doc_parsed_${kind}`,`${meta.title} parsed`,meta.title,`${meta.fields.filter(f=>doc.fields[f]).length}/${meta.fields.length} required evidence fields extracted.`);
      for(const conflict of doc.conflicts) issue(ctx,'extraction',`conflict_${kind}_${conflict.field}`,`Ambiguous ${FIELD_LABELS[conflict.field]||conflict.field}`,'High',meta.title,`Conflicting values: ${conflict.first} / ${conflict.second}`,`Provide a corrected ${meta.title.toLowerCase()} with one definitive value.`);
    }
    const n=Object.values(ctx.documents).filter(d=>d.present&&!d.problem).length;return `${n}/3 documents readable`;
  },
  validation(ctx) {
    const s=ctx.submission;
    if(COUNTRIES[s.country]) ok(ctx,'validation','country_supported','Supported jurisdiction','Submission',COUNTRIES[s.country]);
    else issue(ctx,'validation','country_unsupported','Unsupported jurisdiction','High','Submission',`Country “${s.country||'not supplied'}” is outside the demo policy.`,`Choose India, United States, or United Kingdom, or escalate for manual jurisdiction review.`);
    if(s.taxId) {if(validTax(s.taxId,s.country)) ok(ctx,'validation','tax_format','Tax identifier format valid','Submission',`${s.taxId} matches the ${COUNTRIES[s.country]} demo pattern (not registry verification).`);else issue(ctx,'validation','tax_format_invalid','Invalid tax identifier format','High','Submission',`${s.taxId} does not match the selected jurisdiction pattern.`,`Provide the correct tax identifier for ${COUNTRIES[s.country]||'the selected country'}.`);}
    if(s.email) {if(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.email)) ok(ctx,'validation','email_format','Contact format valid','Submission',s.email);else issue(ctx,'validation','email_invalid','Invalid contact email','Medium','Submission','Email cannot be used for follow-up.','Provide a correctly formatted contact email.');}
    if(s.bankRef) {if(validRef(s.bankRef)) ok(ctx,'validation','bank_ref_format','Demo bank reference valid','Submission',masked(s.bankRef));else issue(ctx,'validation','bank_ref_invalid','Invalid demo account reference','High','Submission','Use a fictional DEMO- reference, not a real account number.','Replace the account reference with a fictional DEMO- account token.');}
    for(const [kind,meta] of Object.entries(DOCS)) {
      const doc=ctx.documents[kind];if(!doc.present||doc.problem)continue;
      for(const key of meta.fields) {
        if(!doc.fields[key]) {if(!doc.conflicts.some(x=>x.field===key))issue(ctx,'validation',`evidence_missing_${kind}_${key}`,`${FIELD_LABELS[key]} absent from evidence`,'Medium',meta.title,`The required field could not be extracted.`,`Supply corrected ${meta.title.toLowerCase()} showing ${FIELD_LABELS[key].toLowerCase()}.`);}
        else if(key==='taxId' && !validTax(doc.fields[key],country(doc.fields.country||s.country))) issue(ctx,'validation','doc_tax_invalid','Tax document format invalid','High',meta.title,doc.fields[key],`Provide corrected tax evidence containing a jurisdiction-appropriate identifier.`);
        else if(key==='bankRef' && !validRef(doc.fields[key]))issue(ctx,'validation','doc_ref_invalid','Bank document reference invalid','High',meta.title,'Evidence does not contain a DEMO- account token.','Provide bank confirmation with a fictional demo account reference.');
        else ok(ctx,'validation',`evidence_present_${kind}_${key}`,`${FIELD_LABELS[key]} extracted`,`${meta.title} · ${doc.evidence[key]}`,key==='bankRef'?masked(doc.fields[key]):doc.fields[key]);
      }
    }
    return 'Jurisdiction, required evidence and format checks evaluated';
  },
  consistency(ctx) {
    const s=ctx.submission;
    const compare=(kind,field,claimField=field)=>{
      const d=ctx.documents[kind];const name=FIELD_LABELS[field],a=s[claimField],b=d.fields[field];if(!d.present||d.problem||!a||!b)return;
      const src=`Submission ↔ ${DOCS[kind].title} · ${d.evidence[field]}`;
      const isName=field==='legalName'||field==='beneficiary';const same=field==='taxId'?normalizeTax(a,s.country)===normalizeTax(b,s.country):sameValue(field,a,b);
      const av=field==='bankRef'?masked(a):a,bv=field==='bankRef'?masked(b):b;
      if(same)ok(ctx,'consistency',`match_${kind}_${field}`,`${name} matches`,src,`${av} agrees with ${bv}${isName?' after normalization':''}.`);
      else {const score=isName?similarity(a,b):null;const near=isName&&score>=.84;issue(ctx,'consistency',`mismatch_${kind}_${field}`,near?`${name}: near match requires review`:`${name} mismatch`,'High',src,`Claim: ${av} · Evidence: ${bv}${isName?` · Name similarity ${Math.round(score*100)}% (not proof of identity)`:''}`,`Reconcile ${name.toLowerCase()} across the form and ${DOCS[kind].title.toLowerCase()}; provide corrected evidence.`);}
    };
    compare('registration','legalName');compare('registration','country');compare('registration','registrationId');compare('tax','legalName');compare('tax','country');compare('tax','taxId');compare('bank','beneficiary','legalName');compare('bank','bankRef');
    return 'Available evidence reconciled against the submitted claims';
  },
  registry(ctx) {
    const s=ctx.submission;const rows=ctx.registry;const tax=normalizeTax(s.taxId,s.country);const hasValid=validTax(s.taxId,s.country);const hits=hasValid?rows.filter(r=>r.country===s.country&&normalizeTax(r.taxId,r.country)===tax):[];
    if(hits.length) {
      for(const r of hits) {
        const sameName=normalizeName(s.legalName)&&normalizeName(s.legalName)===normalizeName(r.legalName);
        if(sameName){recordRegistryMatch(ctx,r,'Confirmed duplicate identity');issue(ctx,'registry','duplicate_vendor','Confirmed duplicate registration','Critical',`Vendor registry · ${r.id}`,`${r.legalName} already has the same country and tax identifier.`,`Use the existing vendor record ${r.id}; contact procurement if the record needs an update.`,'reject');}
        else {recordRegistryMatch(ctx,r,'Conflicting tax identity');issue(ctx,'registry','tax_identity_conflict','Existing tax identifier with different name','Critical',`Vendor registry · ${r.id}`,`The submitted tax ID belongs to registry name ${r.legalName}.`,`Escalate the identity conflict to procurement; provide evidence of the legal entity and ownership.`);}
      }
    } else if(hasValid) ok(ctx,'registry','no_tax_duplicate','No exact tax identifier duplicate','Vendor registry',`Compared with ${rows.length} registered demo vendors.`);
    else issue(ctx,'registry','duplicate_uncheckable','Duplicate screening incomplete','High','Vendor registry','No valid tax identifier available.','Correct the tax identifier before screening.');
    if(validRef(s.bankRef)) {
      const other=rows.filter(r=>normalizeRef(r.bankRef)===normalizeRef(s.bankRef)&&!(r.country===s.country&&normalizeTax(r.taxId,r.country)===tax));
      if(other.length) for(const r of other){recordRegistryMatch(ctx,r,'Shared account reference');issue(ctx,'registry','shared_account','Account reference used by another vendor','Critical',`Vendor registry · ${r.id}`,`${masked(s.bankRef)} is linked to ${r.legalName}.`,'Verify account ownership and obtain written procurement approval before onboarding.');}
      else ok(ctx,'registry','no_shared_account','No conflicting account reference','Vendor registry','No other legal identity matched this account token.');
    }
    const near=rows.find(r=>r.country===s.country&&normalizeTax(r.taxId,r.country)!==tax&&similarity(s.legalName,r.legalName)>=.91);
    if(near){recordRegistryMatch(ctx,near,'Similar registered entity');issue(ctx,'registry','similar_vendor','Similar registered entity','High',`Vendor registry · ${near.id}`,`Possible related entity: ${near.legalName}.`,`Confirm that the submission is a distinct legal entity before onboarding.`);}
    return `${rows.length} existing vendor record${rows.length===1?'':'s'} screened`;
  },
  decision(ctx) {
    const flags=ctx.checks.filter(x=>x.outcome==='Flag');const rejects=flags.filter(x=>x.gate==='reject');const status=rejects.length?'Rejected':flags.length?'Pending':'Approved';
    const rank={None:0,Medium:1,High:2,Critical:3};const priority=flags.reduce((max,f)=>rank[f.severity]>rank[max]?f.severity:max,'None');
    const summary = status==='Approved'?'All configured checks passed. The vendor can enter the demo registry.':status==='Rejected'?'An exact duplicate identity is already registered. A new vendor record will not be created.':`${flags.length} finding${flags.length===1?' requires':'s require'} correction or review before approval.`;
    const actions=[...new Set(flags.map(f=>f.action).filter(Boolean))];
    const s=ctx.submission;
    const next=status==='Approved'?'No follow-up required. Approval is limited to the configured demo policy.':status==='Rejected'?'Do not create another vendor record. Refer the vendor to the existing record.':'Keep onboarding on hold until the requested evidence is corrected and a new review passes.';
    const message=status==='Approved'?'':`Subject: Vendor onboarding — ${status==='Rejected'?'duplicate registration':'additional information required'}\n\nHello ${s.legalName||'vendor team'},\n\nWe reviewed your onboarding submission. ${status==='Rejected'?'We found an existing registered vendor identity, so we cannot create a second record.':'We cannot approve the submission yet because additional verification is required.'}\n\n${actions.map((x,i)=>`${i+1}. ${x}`).join('\n')}\n\n${status==='Rejected'?'Please contact procurement to update your existing vendor record, if needed.':'Please provide the requested corrections so we can reassess your submission.'}\n\nRegards,\nVendor Onboarding Team`;
    ctx.decision={status,priority,summary,next,actions,message,flags:flags.length,passed:ctx.checks.filter(x=>x.outcome==='Pass').length};
    return `${status} · ${flags.length} flagged check${flags.length===1?'':'s'}`;
  }
};

/** Each stage performs actual work. A caller can render stage start/end events and pace the UI. */
export async function review(input, registry=makeRegistry(), options={}) {
  const start=Date.now();const ctx={submission:normalizeSubmission(input),registry:Array.isArray(registry)?registry:makeRegistry(),documents:{},checks:[],decision:null,events:[],registryMatches:[]};
  for(const stage of STAGES) {
    const before=Date.now();const event={id:stage.id,title:stage.title,status:'Running',startedAt:new Date(before).toISOString()};ctx.events.push(event);await options.onStage?.({...event},ctx);
    const count=ctx.checks.length; const summary=handlers[stage.id](ctx); const findings=ctx.checks.slice(count);Object.assign(event,{status:'Complete',finishedAt:new Date().toISOString(),elapsedMs:Date.now()-before,summary,flags:findings.filter(x=>x.outcome==='Flag').length,checks:findings.length});await options.onStage?.({...event},ctx);
  }
  const s=ctx.submission;
  const id=options.id||`RUN-${globalThis.crypto?.randomUUID?.().slice(0,8).toUpperCase()||Math.random().toString(36).slice(2,10).toUpperCase()}`;
  const evidence=Object.fromEntries(Object.entries(ctx.documents).map(([kind,doc])=>[kind,{present:doc.present,problem:doc.problem,fields:Object.fromEntries(Object.entries(doc.fields).map(([key,value])=>[key,{label:FIELD_LABELS[key]||key,value:key==='bankRef'?masked(value):value,source:doc.evidence[key]}])),conflicts:doc.conflicts,required:DOCS[kind].fields.length,extracted:DOCS[kind].fields.filter(f=>doc.fields[f]).length}]));
  return {id,createdAt:new Date(start).toISOString(),durationMs:Date.now()-start,policyVersion:VERSION,vendor:{legalName:s.legalName||'Unnamed vendor',country:s.country,registrationId:s.registrationId,taxId:s.taxId,bankRef:masked(s.bankRef),email:s.email},decision:ctx.decision,checks:ctx.checks,events:ctx.events,evidence,registryMatches:ctx.registryMatches,registryAddition:ctx.decision.status==='Approved'?{id:`VR-${id.replace('RUN-','')}`,legalName:s.legalName,country:s.country,taxId:s.taxId,beneficiary:ctx.documents.bank.fields.beneficiary,bankRef:s.bankRef,source:id}:null};
}

export const POLICY = [
  ['Required fields & documents','All six submission fields and three evidence documents are mandatory.','Missing or unreadable evidence → Pending'],
  ['Jurisdiction-specific format','India GSTIN pattern, US EIN pattern, UK VAT number pattern. No registry lookup or checksum verification.','Invalid or unsupported format → Pending'],
  ['Document consistency','Tax ID, country, registration number, legal entity and bank reference must agree. Normalized legal suffixes are allowed; fuzzy scores are informational.','Mismatch or ambiguity → Pending'],
  ['Duplicate identity','Exact country and tax identifier plus normalized legal name match an existing registry entry.','Confirmed duplicate → Rejected'],
  ['Identity or account conflict','Tax identifier belongs to another name, bank reference is shared across different legal identities, or highly similar registered entity.','Conflict → Pending · manual review'],
  ['Decision precedence','Confirmed duplicate outranks other findings. Otherwise any flag blocks approval. Only zero flags can approve.','Reject > Pending > Approved']
];
