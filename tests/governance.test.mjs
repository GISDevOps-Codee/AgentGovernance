import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import test from 'node:test';
import YAML from 'yaml';
import {baseline, collect, displayTitles, git, hash, json, localSkills, skill} from '../scripts/collection.mjs';
import {discoverSkills, humanizeSkillName, loadSelectedSkillBodies, rankSkillsForPrompt, renderAppliedSkillsSummary, renderChecklist, resolveSelection, validateSkillTitle} from '../scripts/catalog.mjs';
import {locked, publish, verifyAdapters} from '../scripts/sync.mjs';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const read = file => fs.readFileSync(file,'utf8');
function write(rootDir,relative,data) { const file=path.join(rootDir,relative); fs.mkdirSync(path.dirname(file),{recursive:true}); fs.writeFileSync(file,data); }
function fixture(context) {
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'governance test '));
  context.after(()=>fs.rmSync(tmp,{force:true,recursive:true,maxRetries:3}));
  const [source,live,stage]=['fake upstream','local repo','stage'].map(name=>path.join(tmp,name));
  for(const dir of [source,live,stage]) fs.mkdirSync(dir);
  const upstream='plugins/dotnet/skills/example';
  write(source,'.github/plugin/marketplace.json',json({plugins:[...baseline,'extra'].map(name=>({name,source:`./plugins/${name}`}))}));
  for(const name of baseline) {
    write(source,`plugins/${name}/plugin.json`,json({name,version:'1.2.3',description:'Fixture plugin',agents:['./not-shipped']}));
    write(source,`plugins/${name}/version.json`,json({version:'1.2'}));
  }
  for(const name of baseline.slice(1)) write(source,`plugins/${name}/skills/${name}/SKILL.md`,`---\nname: ${name}\ndescription: Fixture skill.\n---\nBody.\n`);
  write(source,'LICENSE','fixture only');
  write(source,upstream+'/SKILL.md','---\nname: example\ndescription: Tests the fixture.\n---\nRead [reference](references/example.md).\n');
  write(source,upstream+'/references/example.md','reference'); git(source,'init','--quiet');
  const build=()=>{ git(source,'add','-A'); fs.rmSync(stage,{recursive:true}); fs.mkdirSync(stage); return collect(source,stage,'fixture'); };
  const sync=(mode='apply',hook)=>publish(live,stage,build(),mode,hook);
  return {source,live,stage,upstream,build,sync};
}

test('real collection: lock integrity, per-file hashes, exact index coverage, no extra bodies, host adapters',()=>{
  const {integrity,...lock}=JSON.parse(read(path.join(root,'upstream-skills.lock.json')));
  assert.equal(hash(json(lock)),integrity); assert.match(lock.commit,/^[a-f0-9]{40}$/); verifyAdapters(root);
  assert.deepEqual(Object.keys(lock.categories).sort(),[...baseline].sort());
  assert.ok(Object.values(lock.categories).every(count=>count>0));
  const index=read(path.join(root,'SKILL-INDEX.md'));
  for(const [file,expected] of Object.entries(lock.files)) assert.equal(hash(fs.readFileSync(path.join(root,file))),expected.sha256,file);
  const paths=Object.values(lock.skills).map(item=>item.destination).sort();
  assert.deepEqual([...index.matchAll(/\]\((plugins\/[^/]+\/skills\/[^)]+)\)/g)].map(match=>match[1]).sort(),paths);
  assert.deepEqual(Object.keys(lock.skills).filter(name=>lock.skills[name].category==='dotnet-advanced').sort(),['csharp-scripts','dotnet-pinvoke','nuget-trusted-publishing','vectorization']);
  for(const name of baseline) {
    const dir=path.join(root,'plugins',name), manifest=JSON.parse(read(path.join(dir,'plugin.json')));
    assert.deepEqual(Object.keys(manifest).sort(),['description','name','skills','version']);
    assert.match(manifest.version,/^\d+\.\d+\.\d+/);
    assert.ok(JSON.parse(read(path.join(dir,'version.json'))).version);
    assert.equal(read(path.join(dir,'LICENSE')),read(path.join(root,'licenses/upstream/LICENSE')));
  }
  assert.deepEqual(Object.keys(lock.files).filter(file=>file.endsWith('/SKILL.md')).sort(),paths);
  for(const [name,item] of Object.entries(lock.skills)) {
    const bytes=fs.readFileSync(path.join(root,item.destination)); const parsed=skill(bytes,name);
    assert.deepEqual(parsed.bytes,bytes); assert.match(parsed.description,/USE FOR:/); assert.match(parsed.description,/DO NOT USE FOR:/);
    if(!item.transformations.length) assert.equal(hash(bytes),item.upstreamSha256);
  }
});

test('local enterprise skills stay verbatim, valid, and discoverable across upstream sync',context=>{
  const {source,stage,build}=fixture(context), lock=build();
  for(const item of localSkills) {
    const destination=`local-skills/${item.name}/SKILL.md`;
    const bytes=fs.readFileSync(path.join(root,destination));
    const parsed=skill(bytes,item.name);
    assert.deepEqual(parsed.bytes,bytes);
    assert.equal(parsed.transformations.length,0);
    assert.match(parsed.description,/USE FOR:/);
    assert.match(parsed.description,/DO NOT USE FOR:/);
    assert.ok(!Object.hasOwn(lock.skills,item.name) && !Object.hasOwn(lock.files,destination));
    const text=bytes.toString('utf8').replace(/^```[^\n]*\n[\s\S]*?^```[^\n]*$/gm,'');
    for(const match of text.matchAll(/\]\(([^\s()#]+)(?:#[^\s()]*)?\)/g)) {
      if(/^[\w+.-]+:|^\/\/|[<>{}]/.test(match[1])) continue;
      const target=path.resolve(root,path.dirname(destination),decodeURIComponent(match[1]));
      assert.ok(fs.existsSync(target),`${destination}: unresolved link ${match[1]}`);
    }
    for(const indexRoot of [stage,root]) {
      const rows=read(path.join(indexRoot,'SKILL-INDEX.md')).split('\n').filter(line=>line.includes(`](${destination})`));
      assert.equal(rows.length,1);
    }
  }
  const csharp15=read(path.join(root,'local-skills/dotnet-csharp15-enterprise-governance/SKILL.md'));
  for(const required of ['Pre-Edit Verification Checklist','AgentGovernance/tools/Setup-DotNetEnvironment.ps1','BEFORE (.NET 10 / C# 14)','AFTER (.NET 11 / C# 15)','public union CommandResult','public closed record OrderStatus','[with(capacity:','extension(ClaimsPrincipal principal)','continue batchLoop;','break batchLoop;','Enumerable.FullJoin','ReadOnlyMemoryStream','WritableMemoryStream','ZstandardStream','IAsyncStartupValidator','AsyncValidationAttribute','Robustness & Safety Guardrails','Performance & Allocation Guardrails']) {
    assert.ok(csharp15.includes(required),`Missing in csharp15 skill: ${required}`);
  }
  const modernIdioms=read(path.join(root,'local-skills/csharp-15-modern-idioms/SKILL.md'));
  for(const required of ['Positive Triggers','Negative Triggers','Enforceable Rules','BEFORE (.NET 10 / C# 14)','AFTER (.NET 11 / C# 15)','public union LookupResult<T>','public closed record PolicyLifecycleState','[with(capacity:','extension(HttpRequestHeaders headers)','break batchLoop;','continue batchLoop;','params ReadOnlySpan<string>','Verification Checklist']) {
    assert.ok(modernIdioms.includes(required),`Missing in csharp-15-modern-idioms skill: ${required}`);
  }
  const safetyPerf=read(path.join(root,'local-skills/csharp-15-safety-performance/SKILL.md'));
  for(const required of ['Positive Triggers','Negative Triggers','Enforceable Rules','BEFORE (.NET 10 / C# 14)','AFTER (.NET 11 / C# 15)','unsafe','SearchValues<char>','[LoggerMessage','[JsonSerializable','[GeneratedRegex','CancellationToken','async void','Verification Checklist']) {
    assert.ok(safetyPerf.includes(required),`Missing in csharp-15-safety-performance skill: ${required}`);
  }
  const engPrinciples=read(path.join(root,'local-skills/engineering-principles-guardrails/SKILL.md'));
  for(const required of ['Positive Triggers','Negative Triggers','Enforceable Rules','BEFORE (.NET 10 / C# 14)','AFTER (.NET 11 / C# 15)','> 4','> 5','> 7','Rule of Three','<= 2','35–40','Law of Demeter','NotSupportedException','Verification Checklist']) {
    assert.ok(engPrinciples.includes(required),`Missing in engineering-principles-guardrails skill: ${required}`);
  }
  const archPatterns=read(path.join(root,'local-skills/design-and-architecture-patterns/SKILL.md'));
  for(const required of ['Positive Triggers','Negative Triggers','Tactical GoF Pattern Selection Matrix','BEFORE (.NET 10 / C# 14)','AFTER (.NET 11 / C# 15)','AsNoTracking()','IIdempotentCommand','Transactional Outbox','AddStandardResilienceHandler','Verification Checklist']) {
    assert.ok(archPatterns.includes(required),`Missing in design-and-architecture-patterns skill: ${required}`);
  }
  const sharedFoundation=read(path.join(root,'local-skills/shared-foundation-governance/SKILL.md'));
  for(const required of [
    'alwaysApply: true',
    'SharedFoundation',
    'Shared.Foundation',
    '4.0.1',
    'net11.0',
    'IGenericRepository<T>',
    'IUnitOfWork',
    'IUnitOfWorkFactory',
    'IBulkInsertService',
    'AddNoOpUnitOfWork',
    'IRawSqlExecutor',
    'IQueryProvider',
    'AddSharedFoundation',
    'LUCKYPENNY_LICENSE_KEY',
    'Aspose.Cells',
    '23.5.0',
    'MassTransit',
    '8.5.12',
    'AddBuildingBlocksSpatial',
    'LoggingBehavior',
    'CachingBehavior',
    'ValidationBehavior',
    'IdempotencyBehavior',
    'TransactionBehavior',
    'ISkipTransaction',
    'GlobalExceptionMiddleware',
    'IMessageBus',
    'DependencyNodeChangedV1',
    'SharedFoundation.ContractGate',
    'public union ApplyRateOutcome',
    'public closed record SubmissionLifecycleState',
    '[with(capacity:',
    'extension(ClaimsPrincipal principal)',
    'continue sheetLoop;',
    'break sheetLoop;',
    'FullJoin',
    'ReadOnlyMemoryStream',
    'WritableMemoryStream',
    'ZstandardStream',
    'AsyncValidationAttribute',
    'IAsyncValidateOptions<MessageBusOptions>',
    'Authoritative Conflict-Resolution Precedence Table',
    'Pre-Work & Code Review Verification Checklist'
  ]) {
    assert.ok(sharedFoundation.includes(required),`Missing in shared-foundation-governance skill: ${required}`);
  }
  const migrate11=read(path.join(root,'plugins/dotnet-upgrade/skills/migrate-dotnet10-to-dotnet11/SKILL.md'));
  assert.ok(migrate11.includes('AgentGovernance/tools/Setup-DotNetEnvironment.ps1'));
  const rawMigrateSample=Buffer.from('---\nname: migrate-dotnet10-to-dotnet11\ndescription: Migrate a .NET 10 project to .NET 11.\n---\n1. Check project.\n2. Run `dotnet --version` to confirm the .NET 11 SDK is installed. If it is not, stop and inform the user.\n');
  const transformedMigrate=skill(rawMigrateSample,'migrate-dotnet10-to-dotnet11');
  assert.deepEqual(transformedMigrate.transformations,['description-discriminators-v1','display-title-v1','dotnet11-sdk-setup-hook-v1']);
  assert.ok(transformedMigrate.bytes.toString('utf8').includes('AgentGovernance/tools/Setup-DotNetEnvironment.ps1'));
  const secondPassMigrate=skill(transformedMigrate.bytes,'migrate-dotnet10-to-dotnet11');
  assert.deepEqual(secondPassMigrate.bytes,transformedMigrate.bytes);
  assert.deepEqual(secondPassMigrate.transformations,[]);
  const setupScript=read(path.join(root,'tools/Setup-DotNetEnvironment.ps1'));
  const toolsReadme=read(path.join(root,'tools/README.md'));
  assert.ok(setupScript.includes("[string]$Channel = '11.0'"));
  assert.ok(setupScript.includes('& $psHost @psArgs | Out-Host'));
  assert.ok(setupScript.includes('Update-RegistryScopePath') && setupScript.includes('Sync-ShellStartupProfiles'));
  assert.ok(setupScript.includes("Invoke-CheckedCommand -FilePath 'dotnet' -Arguments @('--list-sdks')"));
  assert.ok(setupScript.includes("Invoke-CheckedCommand -FilePath 'dotnet' -Arguments @('--info')"));
  assert.ok(toolsReadme.includes('Setup-DotNetEnvironment.ps1'));
  const collision=localSkills[0].name;
  write(source,`plugins/dotnet/skills/${collision}/SKILL.md`,`---\nname: ${collision}\ndescription: Fixture collision.\n---\nBody.\n`);
  assert.throws(build,/Upstream skill conflicts with local skill/);
});

test('static consent contract, interactive skill checklist gate, cloud bootstrap and host adapters',context=>{
  const policy=read(path.join(root,'AGENTS.md'));
  for(const signal of [
    '*.slnx','*.sln','*.csproj','Directory.Packages.props','Directory.Build.props','global.json',
    'Disable XML external entities','No other reads','fail closed','new session','material skill/scope change',
    'shared-foundation-governance','*(Mandatory — Required)*','Conflict Resolution Rule',
    '📋 AgentGovernance — Available Skills Checklist',
    'Based on your request, I scanned the **`AgentGovernance`** repository and found the following skills:',
    'Reply **`Yes`** or **`Recommended`** to apply the mandatory (`[x]` Required) and pre-selected (`[x]` Recommended) skills.',
    'Reply **`Update`** or **`Update and proceed`** (or **`Update: 2, 3`**) to update Microsoft skills and continue in Standard mode. Enterprise previews only and requires separate approvals.',
    'Reply with **specific numbers, titles or slugs** (e.g., `2, 4`) to customize optional skills (mandatory skills remain locked and enforced).',
    'Reply **`All`** to apply every listed skill, **`None`** to skip optional skills only (mandatory `shared-foundation-governance` remains enforced), or **`Cancel`** to abort.',
    'Applied Governance Skills'
  ]) assert.ok(policy.includes(signal),signal);
  for(const legacyEmpty of ['.agents/skills','.agents/.claude-plugin','.agents/.codex-plugin']) {
    assert.ok(!fs.existsSync(path.join(root,legacyEmpty)),`Legacy empty directory should not exist: ${legacyEmpty}`);
  }
  const adapters=['CLAUDE.md','.github/copilot-instructions.md'].map(file=>read(path.join(root,file)));
  assert.ok(adapters.every(text=>text.includes('AGENTS.md') && text.includes('shared-foundation-governance') && text.includes('*(Mandatory — Required)*') && text.includes('📋 AgentGovernance — Available Skills Checklist') && text.includes('Applied Governance Skills') && text.includes('`title`') && text.includes('numbers/titles/slugs')));
  const combined=[policy,...adapters].join('\n');
  assert.ok(combined.split('\n').length<120); assert.ok(combined.length/4<2000);
  for(const hostFile of ['.cursorrules','.continue/rules/dotnet-governance.md','.junie/guidelines.md','README.md','examples/bootstrap.md']) {
    const content=read(path.join(root,hostFile));
    assert.ok(content.includes('shared-foundation-governance'),`Missing shared-foundation-governance in ${hostFile}`);
    assert.ok(content.includes('📋 AgentGovernance — Available Skills Checklist'),`Missing checklist in ${hostFile}`);
    assert.ok(content.includes('Applied Governance Skills'),`Missing completion summary in ${hostFile}`);
  }
  const vscodeSettings=JSON.parse(read(path.join(root,'.vscode/settings.json')));
  assert.equal(vscodeSettings['github.copilot.chat.codeGeneration.useInstructionFiles'],true);
  assert.equal(vscodeSettings['chat.useAgentSkills'],true);
  const cloud=YAML.parse(read(path.join(root,'examples/copilot-setup-steps.yml')));
  assert.equal(cloud.permissions.contents,'read'); assert.ok(cloud.jobs['copilot-setup-steps']);
  assert.deepEqual(JSON.parse(read(path.join(root,'dotnet-workspace.code-workspace'))).folders.map(folder=>folder.path),['../TargetApplication','.']);

  const catalog=discoverSkills(root);
  assert.equal(catalog.length,115);
  assert.ok(catalog.every(entry=>!entry.description.includes('\n') && entry.summary.length>0 && !('body' in entry)));
  const sfEntry=catalog.find(entry=>entry.name==='shared-foundation-governance');
  assert.ok(sfEntry && sfEntry.alwaysApply===true && sfEntry.mandatory===true);
  const ranked=rankSkillsForPrompt(catalog,'Migrate this ASP.NET Core Web API to .NET 11 and C# 15 and audit for SQL injection');
  assert.ok(ranked.length>=4);
  assert.equal(ranked[0].name,'shared-foundation-governance');
  assert.equal(ranked[0].index,1);
  assert.equal(ranked[0].mandatory,true);
  assert.ok(ranked.some(item=>item.recommended && item.name==='dotnet-csharp15-enterprise-governance'));
  assert.ok(ranked.some(item=>item.recommended && item.name==='dotnet-security-code-audit'));
  assert.ok(ranked.some(item=>!item.recommended));
  const rankedPrinciples=rankSkillsForPrompt(catalog,'Review OrderService for SOLID SRP violations, cognitive complexity, and add a transactional outbox with StandardResilienceHandler');
  assert.ok(rankedPrinciples.some(item=>item.recommended && item.name==='engineering-principles-guardrails'));
  assert.ok(rankedPrinciples.some(item=>item.recommended && item.name==='design-and-architecture-patterns'));
  const rankedSafety=rankSkillsForPrompt(catalog,'Narrow unsafe pointer blocks, add SearchValues and LoggerMessage source generation, and remove .Result sync-over-async');
  assert.ok(rankedSafety.some(item=>item.recommended && item.name==='csharp-15-safety-performance'));
  const rankedIdioms=rankSkillsForPrompt(catalog,'Refactor to C# 15 modern idioms with primary constructors, required init DTOs, params ReadOnlySpan, and raw string literals');
  assert.ok(rankedIdioms.some(item=>item.recommended && item.name==='csharp-15-modern-idioms'));
  const rendered=renderChecklist(ranked);
  assert.ok(rendered.includes('📋 AgentGovernance — Available Skills Checklist'));
  assert.ok(rendered.includes('`[x]` **1. Shared Foundation Governance** *(Mandatory — Required)*'));
  assert.ok(!/\*\*\d+\. `/.test(rendered),'Checklist labels must be titles, not slugs');
  assert.ok(rendered.includes('`[ ]`'));

  const originalPrompt={prompt:'Migrate OrdersController to C# 15 unions and add rate limiting',targetFiles:['OrdersController.cs']};
  const recSel=resolveSelection(ranked,'Recommended',originalPrompt);
  assert.equal(recSel.updateUpstreamFirst,false);
  assert.deepEqual(recSel.preservedContext,originalPrompt);
  assert.deepEqual(recSel.selected.map(s=>s.name),ranked.filter(s=>s.mandatory || s.recommended).map(s=>s.name));
  for (const reply of ['Update', 'Update All', 'Update and proceed', 'Update: 2, 3']) {
    const preview = resolveSelection(ranked,reply,originalPrompt,'enterprise');
    assert.equal(preview.mode,'preview');
    assert.equal(preview.previewUpstream,true);
    assert.equal(preview.updateUpstreamFirst,false);
    assert.deepEqual(preview.selected,[]);
    assert.deepEqual(preview.preservedContext,originalPrompt);
  }
  const updateProceedSel=resolveSelection(ranked,'Update and proceed',originalPrompt,'standard');
  assert.equal(updateProceedSel.updateUpstreamFirst,true);
  assert.equal(updateProceedSel.mode,'recommended');
  assert.deepEqual(updateProceedSel.preservedContext,originalPrompt);
  assert.deepEqual(updateProceedSel.selected.map(s=>s.name),ranked.filter(s=>s.mandatory || s.recommended).map(s=>s.name));
  const updateCustomSel=resolveSelection(ranked,`Update: ${ranked.at(-1).name}`,originalPrompt,'standard');
  assert.equal(updateCustomSel.updateUpstreamFirst,true);
  assert.equal(updateCustomSel.mode,'custom');
  assert.deepEqual(updateCustomSel.preservedContext,originalPrompt);
  assert.deepEqual(updateCustomSel.selected.map(s=>s.index),[1,ranked.at(-1).index]);
  const customSel=resolveSelection(ranked,`${ranked.at(-1).name}`);
  assert.deepEqual(customSel.selected.map(s=>s.index),[1,ranked.at(-1).index]);
  const titleSel=resolveSelection(ranked,`**${ranked.at(-1).title.toUpperCase()}**`);
  assert.deepEqual(titleSel.selected.map(s=>s.index),[1,ranked.at(-1).index]);
  const mixedSel=resolveSelection(ranked,`2, ${ranked.at(-1).title}; ${ranked[2].name}`);
  assert.deepEqual(mixedSel.selected.map(s=>s.index),[1,2,3,ranked.at(-1).index]);
  const allSel=resolveSelection(ranked,'All');
  assert.equal(allSel.selected.length,ranked.length);
  const noneSel=resolveSelection(ranked,'None');
  assert.deepEqual(noneSel.selected.map(s=>s.name),['shared-foundation-governance']);
  const cancelSel=resolveSelection(ranked,'Cancel');
  assert.equal(cancelSel.cancelled,true);
  assert.equal(cancelSel.selected.length,0);
  assert.throws(()=>resolveSelection(ranked,'99'),/out of range/);
  assert.throws(()=>resolveSelection(ranked,'nonexistent-skill'),/Unknown or unlisted skill/);

  const loaded=loadSelectedSkillBodies(root,customSel.selected);
  assert.equal(loaded.length,2);
  assert.ok(loaded.every(item=>typeof item.body==='string' && item.body.length>100));
  assert.ok(renderAppliedSkillsSummary(loaded).includes('### Applied Governance Skills'));
  assert.ok(renderAppliedSkillsSummary(loaded).includes('- **Shared Foundation Governance** (`shared-foundation-governance`) *(Mandatory)*'));
  assert.ok(renderAppliedSkillsSummary([]).includes('**None**'));

  const {live}=fixture(context);
  write(live,'skills/live-added-skill/SKILL.md','---\nname: live-added-skill\ndescription: "Live discovered skill. USE FOR: custom live checks. DO NOT USE FOR: unrelated work."\n---\n# Live Skill Body\n');
  const liveCatalog=discoverSkills(live);
  assert.equal(liveCatalog.length,1);
  assert.equal(liveCatalog[0].name,'live-added-skill');
  assert.equal(liveCatalog[0].title,'Live Added Skill');
  write(live,'local-skills/live-added-skill/SKILL.md','---\nname: live-added-skill\ndescription: "Duplicate skill. USE FOR: duplicate test. DO NOT USE FOR: none."\n---\n# Duplicate\n');
  assert.throws(()=>discoverSkills(live),/Duplicate skill name/);
});

test('every skill declares a valid human-readable title alongside its slug',()=>{
  const lock=JSON.parse(read(path.join(root,'upstream-skills.lock.json')));
  const entries=[...localSkills.map(item=>({name:item.name,file:item.path})),...Object.entries(lock.skills).map(([name,item])=>({name,file:item.destination,item}))];
  assert.equal(entries.length,115);
  const seen=new Set();
  for(const {name,file,item} of entries) {
    const header=/^---\r?\n([\s\S]*?)^---[ \t]*\r?\n/m.exec(read(path.join(root,file)));
    assert.ok(header,`${file}: missing frontmatter`);
    const doc=YAML.parseDocument(header[1]);
    assert.equal(doc.errors.length,0,`${file}: ${doc.errors.join('; ')}`);
    const data=doc.toJS();
    assert.equal(data.name,name);
    assert.ok(Object.hasOwn(data,'title'),`${file}: missing title`);
    assert.equal(validateSkillTitle(data.title,file),data.title);
    assert.notEqual(data.title.toLowerCase(),name);
    assert.match(header[1],new RegExp(`^name: ${name}\\r?\\ntitle: `,'m'),`${file}: title must follow name`);
    assert.ok(!seen.has(data.title.toLowerCase()),`Duplicate title: ${data.title}`);
    seen.add(data.title.toLowerCase());
    if(item) {
      assert.equal(data.title,displayTitles[name]);
      assert.ok(item.transformations.includes('display-title-v1'),`${name}: missing display-title-v1`);
    }
  }
  assert.deepEqual(Object.keys(displayTitles).sort(),Object.keys(lock.skills).sort());
  assert.ok(discoverSkills(root).every(entry=>!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(entry.title)));
  for(const [slug,expected] of [['migrate-dotnet10-to-dotnet11','Migrate .NET 10 to .NET 11'],['convert-to-cpm','Convert to CPM'],['dotnet-pinvoke','.NET P/Invoke'],['dotnet-csharp15-enterprise-governance','.NET C# 15 Enterprise Governance'],['migrate-mstest-v1v2-to-v3','Migrate MSTest v1v2 to v3'],['example','Example']]) {
    assert.equal(humanizeSkillName(slug),expected);
  }
  assert.throws(()=>validateSkillTitle('dotnet-webapi','x'),/kebab-case/);
  assert.throws(()=>validateSkillTitle('A, B','x'),/commas/);
  assert.throws(()=>validateSkillTitle('None','x'),/reply keyword/);
  assert.throws(()=>validateSkillTitle('Update Skills','x'),/reply keyword/);
  const once=skill(Buffer.from('---\nname: example\ndescription: "Fixture. USE FOR: x. DO NOT USE FOR: y."\n---\nBody.\n'),'example');
  assert.deepEqual(once.transformations,['display-title-v1']);
  assert.ok(once.bytes.toString('utf8').startsWith('---\nname: example\ntitle: "Example"\ndescription:'));
  assert.deepEqual(skill(once.bytes,'example').bytes,once.bytes);
});

test('only required published categories can supply skills and references',context=>{
  const {source,upstream,build}=fixture(context);
  for(const name of ['extra','unpublished']) write(source,`plugins/${name}/skills/ignored/SKILL.md`,'invalid and never parsed');
  const lock=build(); assert.deepEqual(lock.additional,['extra','unpublished']); assert.ok(!lock.skills.ignored);
  const original=read(path.join(source,upstream,'SKILL.md'));
  write(source,upstream+'/SKILL.md',original+'[excluded](../ignored/SKILL.md)'); assert.throws(build,/unresolved local link/);
  write(source,upstream+'/SKILL.md',original); fs.rmSync(path.join(source,'plugins/dotnet-data'),{recursive:true}); assert.throws(build,/Empty required category: dotnet-data/);
  write(source,'.github/plugin/marketplace.json',json({plugins:[]})); assert.throws(build,/Required category not published/);
});

test('read-only modes, idempotence, foreign files and stale resources',context=>{
  const {sync,source,upstream,live}=fixture(context);
  assert.equal(sync('check'),2); assert.equal(sync('dry'),0); assert.deepEqual(fs.readdirSync(live),[]);
  write(source,upstream+'/obsolete.txt','old'); sync(); const file=path.join(live,'upstream-skills.lock.json'); const time=fs.statSync(file).mtimeMs;
  assert.equal(sync('check'),0); sync(); assert.equal(fs.statSync(file).mtimeMs,time);
  write(live,upstream+'/local.txt','mine'); fs.unlinkSync(path.join(source,upstream,'obsolete.txt')); sync();
  assert.equal(read(path.join(live,upstream,'local.txt')),'mine'); assert.ok(!fs.existsSync(path.join(live,upstream,'obsolete.txt')));
});

test('flat migration preserves unowned files and catalog entries; local edits block all moves',context=>{
  const {sync,live,upstream}=fixture(context);
  const legacy='.agents/skills/example/references/example.md';
  const catalog='.claude-plugin/marketplace.json';
  const custom={name:'organization',source:'./local-skills',description:'Local only'};
  write(live,catalog,json({name:'dotnet-governance',plugins:[custom,{name:'governed-dotnet',source:'./.agents'}]}));
  const old={schemaVersion:1,files:{[legacy]:{sha256:hash('reference'),mode:'100644'}}};
  write(live,'upstream-skills.lock.json',json({...old,integrity:hash(json(old))}));
  write(live,legacy,'edited');
  write(live,'.agents/skills/local/SKILL.md','local'); write(live,'.github/workflows/local.yml','custom workflow');
  assert.throws(()=>sync(),/Local modification/); assert.equal(read(path.join(live,legacy)),'edited');
  write(live,legacy,'reference'); sync();
  assert.ok(!fs.existsSync(path.join(live,legacy))); assert.equal(read(path.join(live,upstream,'references/example.md')),'reference');
  assert.deepEqual(JSON.parse(read(path.join(live,catalog))).plugins[0],custom);
  assert.equal(read(path.join(live,'.agents/skills/local/SKILL.md')),'local'); assert.equal(read(path.join(live,'.github/workflows/local.yml')),'custom workflow');
  assert.equal(sync('check'),0);
});

test('replacement failure after first move restores the previous usable collection',context=>{
  const {sync,live,source,upstream}=fixture(context); sync(); const before=read(path.join(live,'upstream-skills.lock.json'));
  write(source,upstream+'/references/example.md','new content'); write(source,upstream+'/added','new file');
  assert.throws(()=>sync('apply',index=>{if(index===2) throw Error('injected publish failure');}),/injected/);
  assert.equal(read(path.join(live,'upstream-skills.lock.json')),before); assert.equal(read(path.join(live,upstream,'references/example.md')),'reference');
  assert.ok(!fs.existsSync(path.join(live,upstream,'added'))); assert.ok(!fs.existsSync(path.join(live,'.sync-transaction')));
});

test('local edits, deletions, untracked collisions and edited ledger fail closed',context=>{
  const {sync,live,upstream}=fixture(context); const file=upstream+'/references/example.md';
  write(live,file,'untracked'); assert.throws(()=>sync(),/Unmanaged collision/); fs.unlinkSync(path.join(live,file)); sync();
  write(live,file,'user change'); assert.throws(()=>sync(),/Local modification/); assert.equal(read(path.join(live,file)),'user change');
  fs.unlinkSync(path.join(live,file)); assert.throws(()=>sync(),/Local modification/); write(live,file,'reference');
  const lock=JSON.parse(read(path.join(live,'upstream-skills.lock.json'))); lock.commit='changed'; write(live,'upstream-skills.lock.json',json(lock));
  assert.throws(()=>sync(),/Edited or unsupported lockfile/);
});

test('malformed YAML, missing resources and duplicate names never publish',context=>{
  const {sync,source,upstream,live}=fixture(context); sync(); const original=read(path.join(source,upstream,'SKILL.md'));
  write(source,upstream+'/SKILL.md',original.replace('name: example','name: [broken')); assert.throws(()=>sync(),/example/);
  write(source,upstream+'/SKILL.md',original.replace('references/example.md','references/missing.md')); assert.throws(()=>sync(),/unresolved local link/);
  write(source,upstream+'/SKILL.md',original); write(source,'plugins/dotnet-upgrade/skills/example/SKILL.md',original); assert.throws(()=>sync(),/Conflicting skill/);
  assert.ok(read(path.join(live,upstream,'SKILL.md')).includes('references/example.md'));
});

test('a concurrent sync fails before entering its action',async context=>{
  const {live}=fixture(context); await locked(live,async()=>assert.rejects(locked(live,()=>assert.fail()),/Sync lock unavailable/));
  await locked(live,()=>true);
});

test('feature QA is required for feature edits, with a separate work item choice',()=>{
  const catalog = discoverSkills(root);
  for (const prompt of ['Add a new invoice export feature','Update the existing checkout feature','Implement CSV downloads']) {
    const ranked = rankSkillsForPrompt(catalog,prompt);
    assert.equal(ranked[0].name,'shared-foundation-governance');
    const qa = ranked.find(item=>item.name==='feature-qa');
    assert.ok(qa?.mandatory && qa.recommended);
    assert.ok(!('body' in qa));
    assert.deepEqual(resolveSelection(ranked,'None').selected.map(item=>item.name),
      ['shared-foundation-governance','feature-qa']);
    assert.deepEqual(resolveSelection(ranked,'Cancel').selected,[]);
    const checklist=renderChecklist(ranked);
    assert.match(checklist,/Document only/);
    assert.match(checklist,/After delivering the QA document.*Yes or All.*verified QA document link/);
    assert.match(checklist,/Document \+ Ticket\/User Story/);
    const [skill]=loadSelectedSkillBodies(root,[qa]);
    for(const phrase of ['Not run','AC-01','QA-01','Document only','Document + Ticket/User Story',
      'required fields','before retrying','creation unconfirmed','never authorize tracker activity','in direct response to this question','exact QA document link']) {
      assert.ok(skill.body.includes(phrase),phrase);
    }
  }
  for (const prompt of ['Review the existing feature','Update the README','Format the controller','Update dependencies','Review the new feature','Explain how to add a feature']) {
    assert.ok(!rankSkillsForPrompt(catalog,prompt).some(item=>item.name==='feature-qa'),prompt);
  }
  const confirmed=rankSkillsForPrompt(catalog,'Allow bulk CSV download',{featureChange:true,maxItems:1});
  assert.deepEqual(confirmed.map(item=>item.name),['shared-foundation-governance','feature-qa']);
  assert.ok(!rankSkillsForPrompt(catalog,'Build the project',{featureChange:false}).some(item=>item.name==='feature-qa'));
  assert.ok(!catalog.find(item=>item.name==='feature-qa').mandatory);
});
