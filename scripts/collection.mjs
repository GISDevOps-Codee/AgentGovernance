import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import YAML from 'yaml';
import { discoverLocalSkills, humanizeSkillName, validateSkillTitle } from './catalog.mjs';

const defaultRoot = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
export const url = 'https://github.com/dotnet/skills.git';
export const baseline = 'dotnet dotnet-aspnetcore dotnet-data dotnet-diag dotnet-msbuild dotnet-nuget dotnet-upgrade dotnet-test dotnet-test-migration dotnet-ai dotnet-blazor dotnet-maui dotnet-winforms dotnet-template-engine dotnet-advanced'.split(' ');
export const markets = ['.github/plugin', '.claude-plugin', '.agents/plugins', '.cursor-plugin'];
export const hash = bytes => createHash('sha256').update(bytes).digest('hex');
export const json = value => JSON.stringify(value, null, 2) + '\n';
export const git = (cwd, ...args) => execFileSync('git', ['-C', cwd, ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, windowsHide: true });
export function requireThat(condition, message) { if (!condition) throw new Error(message); }

const signals = {
  dotnet: '*.csproj or SDK pin in global.json', 'dotnet-advanced': '*.csproj + explicitly requested specialist task',
  'dotnet-aspnetcore': 'Sdk=Microsoft.NET.Sdk.Web or FrameworkReference=Microsoft.AspNetCore.App',
  'dotnet-blazor': 'Sdk=Microsoft.NET.Sdk.BlazorWebAssembly; Web SDK alone is inconclusive',
  'dotnet-ai': 'AI package reference or explicit .NET AI integration task',
  'dotnet-data': 'PackageReference=Microsoft.EntityFrameworkCore* or explicitly requested data access',
  'dotnet-diag': '*.csproj + requested profiling, dumps or diagnostic task', 'dotnet-maui': 'UseMaui=true',
  'dotnet-msbuild': '*.csproj or Directory.Build.props + requested build work',
  'dotnet-nuget': 'PackageReference or ManagePackageVersionsCentrally=true + package task',
  'dotnet-template-engine': 'Explicit template task; existing project not required',
  'dotnet-test': 'IsTestProject=true, test SDK or test framework PackageReference',
  'dotnet-test-migration': 'Test SDK/framework PackageReference + explicit matching migration',
  'dotnet-upgrade': 'TargetFramework(s) + requested compatibility or migration task',
  'dotnet-winforms': 'UseWindowsForms=true', dotnet11: 'TargetFramework(s) includes net11.0 or requested .NET 11 API'
};

export const localSkills = discoverLocalSkills(defaultRoot);

const specificSignals = {
  'writing-mstest-tests': 'Sdk=MSTest.Sdk or PackageReference=MSTest.TestFramework/MSTest',
  'migrate-mstest-v1v2-to-v3': 'MSTest.TestFramework reference + resolved version <3 + requested migration',
  'migrate-mstest-v3-to-v4': 'MSTest.TestFramework or MSTest.Sdk version 3.x + requested migration',
  'migrate-xunit-to-mstest': 'PackageReference=xunit or xunit.v3 + explicit MSTest destination',
  'migrate-xunit-to-xunit-v3': 'PackageReference=xunit + requested v3 migration',
  'migrate-nunit-to-mstest': 'PackageReference=NUnit + explicit MSTest destination',
  'migrate-vstest-to-mtp': 'VSTest configuration + explicit MTP migration; test SDK reference alone inconclusive',
  'mtp-hot-reload': 'global.json test.runner=Microsoft.Testing.Platform or MTP configuration + watch task',
  'platform-detection': 'global.json test.runner, project SDK, Microsoft.NET.Test.Sdk and MTP references',
  'optimizing-ef-core-queries': 'PackageReference=Microsoft.EntityFrameworkCore or provider + query optimization',
  'convert-to-cpm': 'Project PackageReference Version + requested centralization; central versions alone insufficient',
  'migrate-dotnet8-to-dotnet9': 'TargetFramework(s)=net8.0* + requested .NET 9 migration',
  'migrate-dotnet9-to-dotnet10': 'TargetFramework(s)=net9.0* + requested .NET 10 migration',
  'migrate-dotnet10-to-dotnet11': 'TargetFramework(s)=net10.0* + requested .NET 11 migration',
  'winforms-expert': 'UseWindowsForms=true; UseWPF alone is not WinForms',
  'migrate-nullable-references': 'Nullable property + requested nullable migration',
  'dotnet-aot-compat': 'PublishAot=true or IsAotCompatible=true + AOT compatibility task',
  'nuget-trusted-publishing': 'Explicit NuGet trusted publishing task; PackageReference alone insufficient'
};

export const displayTitles = {
  'csharp-expert': 'C# Expert',
  'csharp-refactoring': 'C# Refactoring',
  'dotnet-breaking-changes': '.NET Breaking Changes Verification',
  msbuild: 'MSBuild Build & Diagnostics',
  'setup-local-sdk': 'Set Up Local .NET SDK',
  'csharp-scripts': 'C# File-Based Scripts',
  'dotnet-pinvoke': '.NET Native Interop (P/Invoke)',
  'nuget-trusted-publishing': 'NuGet Trusted Publishing (OIDC)',
  vectorization: 'SIMD Vectorization',
  'technology-selection': '.NET AI & ML Technology Selection',
  'convert-blazor-server-to-webapp': 'Convert Blazor Server to Blazor Web App',
  'dotnet-webapi': 'ASP.NET Core Web API Endpoints',
  'add-aspire-to-blazor': 'Add Aspire to Blazor',
  'author-component': 'Author Blazor Components',
  'collect-user-input': 'Blazor Forms & User Input',
  'configure-auth': 'Configure Blazor Authentication & Authorization',
  'coordinate-components': 'Coordinate Blazor Component State',
  'create-blazor-project': 'Create Blazor Project',
  'fetch-and-send-data': 'Blazor Data Fetching & Submission',
  'plan-ui-change': 'Plan Blazor UI Changes',
  'support-prerendering': 'Blazor Prerendering Support',
  'use-igniteui-blazor': 'Ignite UI for Blazor',
  'use-js-interop': 'Blazor JavaScript Interop',
  'create-datadriven-aspnetcore': 'Scaffold Data-Driven ASP.NET Core Apps',
  'optimizing-ef-core-queries': 'Optimize EF Core Queries',
  'analyzing-dotnet-performance': 'Analyze .NET Performance Anti-Patterns',
  'android-tombstone-symbolication': 'Android Tombstone Symbolication',
  'apple-crash-symbolication': 'Apple Crash Log Symbolication',
  'clr-activation-debugging': '.NET Framework CLR Activation Debugging',
  'dotnet-trace-collect': '.NET Trace & Diagnostics Collection',
  'dump-collect': '.NET Crash Dump Collection',
  microbenchmarking: 'Microbenchmarking with BenchmarkDotNet',
  'dotnet-maui-doctor': '.NET MAUI Environment Doctor',
  'maui-app-lifecycle': '.NET MAUI App Lifecycle',
  'maui-collectionview': '.NET MAUI CollectionView',
  'maui-data-binding': '.NET MAUI Data Binding',
  'maui-dependency-injection': '.NET MAUI Dependency Injection',
  'maui-safe-area': '.NET MAUI Safe Area & Edge-to-Edge Layout',
  'maui-shell-navigation': '.NET MAUI Shell Navigation',
  'maui-theming': '.NET MAUI Theming',
  'binlog-failure-analysis': 'MSBuild Binlog Failure Analysis',
  'binlog-generation': 'MSBuild Binlog Generation',
  'build-parallelism': 'MSBuild Build Parallelism',
  'build-perf-baseline': 'MSBuild Build Performance Baseline',
  'build-perf-diagnostics': 'MSBuild Build Performance Diagnostics',
  'check-bin-obj-clash': 'MSBuild bin/obj Output Path Clash Check',
  'copy-to-output-directory': 'MSBuild CopyToOutputDirectory Modes',
  'directory-build-organization': 'Directory.Build Props & Targets Organization',
  'eliminate-redundant-restores': 'Eliminate Redundant NuGet Restores',
  'eval-performance': 'MSBuild Evaluation Performance',
  'extension-points': 'MSBuild Extension Points & Import Hooks',
  'find-repeated-work-within-one-build': 'Find Repeated Work Within One MSBuild Build',
  'including-generated-files': 'Include Generated Files in MSBuild',
  'incremental-build': 'MSBuild Incremental Build Fixes',
  'item-management': 'MSBuild Item Management',
  'msbuild-antipatterns': 'MSBuild Anti-Patterns',
  'msbuild-modernization': 'MSBuild SDK-Style Modernization',
  'property-patterns': 'MSBuild Property Patterns',
  'resolve-project-references': 'MSBuild ResolveProjectReferences Timing',
  'target-authoring': 'MSBuild Target Authoring',
  'troubleshoot-binlog-mcp': 'Troubleshoot MSBuild Binlog MCP Server',
  'convert-to-cpm': 'Convert to Central Package Management (CPM)',
  'template-authoring': '.NET Template Authoring',
  'template-comparison': '.NET Template Comparison',
  'template-discovery': '.NET Template Discovery',
  'template-instantiation': '.NET Template Instantiation',
  'template-smart-defaults': '.NET Template Smart Defaults',
  'template-validation': '.NET Template Validation',
  'assertion-quality': 'Test Assertion Quality Analysis',
  'code-testing': 'Code Testing (Write & Repair Tests)',
  'code-testing-agent': 'Code Testing Agent (Legacy Alias)',
  'code-testing-extensions': 'Code Testing Language Extensions',
  'coverage-analysis': '.NET Code Coverage Analysis',
  'crap-score': 'CRAP Score Analysis',
  'detect-static-dependencies': 'Detect Static Dependencies in C#',
  'filter-syntax': 'Test Filter Syntax (VSTest & MTP)',
  'find-untested-sources': 'Find Untested Source Files',
  'generate-testability-wrappers': 'Generate Testability Wrappers',
  'grade-tests': 'Grade Individual Tests (A-F)',
  'migrate-static-to-wrapper': 'Migrate C# Static Calls to Wrappers',
  'mtp-hot-reload': 'MTP Test Hot Reload',
  'platform-detection': '.NET Test Platform Detection',
  'run-tests': 'Run .NET Tests',
  'scaffold-dotnet-test-project': 'Scaffold .NET Test Project',
  'test-analysis-extensions': 'Test Analysis Language Extensions',
  'test-anti-patterns': 'Test Anti-Patterns Audit',
  'test-gap-analysis': 'Test Gap Analysis (Pseudo-Mutation)',
  'test-smell-detection': 'Test Smell Detection',
  'test-tagging': 'Test Tagging & Classification',
  'test-value-evidence': 'Test Value Evidence for Changes',
  'testability-obstacle': 'Resolve Testability Obstacles',
  'writing-mstest-tests': 'Write MSTest Tests',
  'migrate-mstest-v1v2-to-v3': 'Migrate MSTest v1/v2 to v3',
  'migrate-mstest-v3-to-v4': 'Migrate MSTest v3 to v4',
  'migrate-nunit-to-mstest': 'Migrate NUnit to MSTest',
  'migrate-vstest-to-mtp': 'Migrate VSTest to Microsoft Testing Platform (MTP)',
  'migrate-xunit-to-mstest': 'Migrate xUnit to MSTest',
  'migrate-xunit-to-xunit-v3': 'Migrate xUnit v2 to xUnit v3',
  'dotnet-aot-compat': '.NET Native AOT & Trimming Compatibility',
  'migrate-dotnet8-to-dotnet9': 'Migrate .NET 8 to .NET 9',
  'migrate-dotnet9-to-dotnet10': 'Migrate .NET 9 to .NET 10',
  'migrate-dotnet10-to-dotnet11': 'Migrate .NET 10 to .NET 11',
  'migrate-nullable-references': 'Migrate to Nullable Reference Types',
  'thread-abort-migration': 'Migrate Thread.Abort to Cooperative Cancellation',
  'winforms-expert': 'Windows Forms Expert'
};

function normalized(name, description) {
  const compact = description.replace(/\s+/g, ' ').trim();
  if (/(?:^|\s)USE FOR:/.test(compact.replaceAll('DO NOT USE FOR:', '')) && compact.includes('DO NOT USE FOR:')) return compact;
  if (name === 'msbuild') return 'USE FOR: MSBuild authoring, review of imports, hooks, incremental targets and inputs/outputs, binlog capture/replay, failed build/restore/pack/publish or measured build performance. Keep source inputs read-only during build experiments. DO NOT USE FOR: framework/API upgrades, project format migrations, test assertions, SDK installation alone, C# refactoring, runtime profiling or non-MSBuild builds.';
  let text = compact.replace(/\bdo not use(?: for)?\b:?/ig, 'DO NOT USE FOR:').replace(/(?<!NOT )\buse (?:when|for)\b:?/ig, 'USE FOR:');
  if (!/(?:^|\s)USE FOR:/.test(text.replaceAll('DO NOT USE FOR:', ''))) text = 'USE FOR: ' + text;
  if (!text.includes('DO NOT USE FOR:')) text += ' DO NOT USE FOR: unrelated tasks or stack detection alone.';
  return text.replace(/\s+/g, ' ').trim();
}

const migrateDotnet11UpstreamStep = 'Run `dotnet --version` to confirm the .NET 11 SDK is installed. If it is not, stop and inform the user.';
const migrateDotnet11HookStep = 'Run `dotnet --list-sdks` and `dotnet --version` to confirm the .NET 11 SDK (`11.0.*`) is installed. If the `.NET 11` SDK is missing on the local machine or VM, inform the user and offer to run `AgentGovernance/tools/Setup-DotNetEnvironment.ps1` (`powershell -NoProfile -File <AgentGovernance>/tools/Setup-DotNetEnvironment.ps1 -SdkInstallerSha256 <approved-script-sha256>`), then re-verify `dotnet --list-sdks` before proceeding.';

function normalizedBody(name, body) {
  if (name !== 'migrate-dotnet10-to-dotnet11') return { body, transformed: false };
  if (body.includes('AgentGovernance/tools/Setup-DotNetEnvironment.ps1')) return { body, transformed: false };
  if (!body.includes(migrateDotnet11UpstreamStep)) return { body, transformed: false };
  return { body: body.replace(migrateDotnet11UpstreamStep, migrateDotnet11HookStep), transformed: true };
}

export function skill(bytes, name) {
  const source = bytes.toString('utf8');
  const split = /^(\uFEFF?---\r?\n)([\s\S]*?)^---[ \t]*\r?\n/m.exec(source);
  requireThat(split?.index === 0, `${name}: missing YAML frontmatter`);
  const doc = YAML.parseDocument(split[2]);
  requireThat(!doc.errors.length, `${name}: ${doc.errors.join('; ')}`);
  const data = doc.toJS();
  for (const key of Object.keys(data ?? {})) {
    requireThat(['name','title','description','license','allowed-tools','compatibility','metadata','alwaysApply','disable-model-invocation','user-invocable'].includes(key), `${name}: review new metadata field ${key}`);
    if (['alwaysApply','disable-model-invocation','user-invocable'].includes(key)) requireThat(typeof data[key] === 'boolean', `${name}: expected boolean ${key}`);
  }
  requireThat(data?.name === name && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name) && name.length <= 64, `${name}: invalid or mismatched name`);
  requireThat(typeof data.description === 'string' && data.description.trim(), `${name}: missing description`);
  const titleTransformed = !('title' in data);
  const title = validateSkillTitle(data.title ?? displayTitles[name] ?? humanizeSkillName(name), name);
  for (const key of ['license', 'allowed-tools', 'compatibility']) if (key in data) requireThat(typeof data[key] === 'string' && data[key].trim() && (key !== 'compatibility' || data[key].length <= 500), `${name}: invalid ${key}`);
  if ('metadata' in data) requireThat(data.metadata && !Array.isArray(data.metadata) && typeof data.metadata === 'object' && Object.values(data.metadata).every(value => typeof value === 'string'), `${name}: invalid metadata`);
  const description = normalized(name, data.description);
  requireThat(description.length <= 1024, `${name}: add a reviewed description rule (${description.length} characters)`);
  const rawBody = source.slice(split[0].length);
  requireThat(rawBody.trim(), `${name}: empty body`);
  const { body, transformed: bodyTransformed } = normalizedBody(name, rawBody);
  const field = doc.get('description', true);
  const rawField = split[2].slice(field.range[0], field.range[1]).trimEnd();
  const descTransformed = description !== data.description || rawField.includes('\n');
  if (!descTransformed && !bodyTransformed && !titleTransformed) return { bytes, description, title, transformations: [], data };
  const transformations = [];
  let header = split[2];
  let closingFence = split[0].slice(split[1].length + split[2].length);
  if (descTransformed) {
    header = split[2].slice(0, field.range[0]) + JSON.stringify(description) + '\n' + split[2].slice(field.range[2]);
    closingFence = '---\n';
    requireThat(YAML.parse(header).description === description, `${name}: normalization failed`);
    transformations.push('description-discriminators-v1');
  }
  if (titleTransformed) {
    const nameLine = /^name:[^\n]*\n/m.exec(header);
    requireThat(nameLine, `${name}: missing top-level name line`);
    const at = nameLine.index + nameLine[0].length;
    header = header.slice(0, at) + `title: ${JSON.stringify(title)}${nameLine[0].endsWith('\r\n') ? '\r\n' : '\n'}` + header.slice(at);
    requireThat(YAML.parse(header).title === title, `${name}: title injection failed`);
    transformations.push('display-title-v1');
  }
  if (bodyTransformed) transformations.push('dotnet11-sdk-setup-hook-v1');
  const result = split[1] + header + closingFence + body;
  return { bytes: Buffer.from(result), description, title, transformations, data };
}

export function collect(checkout, stage, commit) {
  const files = {}, skills = {}, titles = {}, categories = {}, names = new Set(), destinations = new Set();
  const add = (dest, bytes, mode = '100644') => {
    requireThat(!destinations.has(dest.toLowerCase()), `Destination collision: ${dest}`);
    destinations.add(dest.toLowerCase());
    const target = path.join(stage, dest);
    fs.mkdirSync(path.dirname(target), { recursive: true }); fs.writeFileSync(target, bytes);
    fs.chmodSync(target, mode === '100755' ? 0o755 : 0o644);
    files[dest] = { sha256: hash(bytes), mode };
  };
  const manifestSources = {};
  for (const location of markets) {
    const file = `${location}/marketplace.json`;
    if (!fs.existsSync(path.join(checkout, file))) continue;
    const entries = JSON.parse(fs.readFileSync(path.join(checkout, file))).plugins;
    manifestSources[file] = entries.map(entry => {
      const source = typeof entry.source === 'string' ? entry.source : entry.source?.path;
      requireThat(/^\.\/plugins\/[\w-]+\/?$/.test(source), `Review new upstream marketplace source: ${JSON.stringify(entry.source)}`);
      const category = source.split('/')[2];
      requireThat(entry.name === category, `Marketplace name/source mismatch: ${category}`);
      return category;
    });
  }
  const published = manifestSources['.github/plugin/marketplace.json'] || [];
  const observed = new Set(Object.values(manifestSources).flat());
  for (const category of baseline) {
    requireThat(published.includes(category), `Required category not published: ${category}`);
    categories[category] = 0;
  }
  const rows = new Map(baseline.map(category => [category, []]));
  for (const entry of git(checkout, 'ls-files', '-s', '-z').split('\0').filter(Boolean)) {
    const [, mode, , src] = /^(\d+) (\w+) 0\t([\s\S]+)$/.exec(entry);
    const parts = src.split('/');
    if (parts[0] === 'plugins' && parts.length > 2) {
      observed.add(parts[1]);
      if (!baseline.includes(parts[1])) continue;
    }
    const managedSkill = parts[0] === 'plugins' && parts[2] === 'skills' && parts.length >= 5;
    const notice = /^(license|copying|notice|third[-_.]?party[-_.]?notices?)(\..*)?$/i.test(parts.at(-1));
    if (!managedSkill && !notice) continue;
    requireThat(['100644','100755'].includes(mode), `Review non-regular upstream file: ${src}`);
    const bytes = fs.readFileSync(path.join(checkout, src));
    if (!managedSkill) {
      add(`licenses/upstream/${src}`, bytes, mode);
      if (src === 'LICENSE') for (const category of baseline) add(`plugins/${category}/LICENSE`,bytes,mode);
      continue;
    }
    const [, category,, name, ...tail] = parts;
    const dest = src;
    if (tail.join('/') !== 'SKILL.md') { add(dest, bytes, mode); continue; }
    requireThat(!names.has(name.toLowerCase()), `Conflicting skill ${name} in ${category}; resolve upstream before updating`);
    names.add(name.toLowerCase());
    const parsed = skill(bytes, name);
    add(dest, parsed.bytes, mode); categories[category]++;
    skills[name] = { category, source: src, destination: dest, upstreamSha256: hash(bytes), transformations: parsed.transformations };
    titles[name] = parsed.title;
    rows.get(category).push(`| ${parsed.data['disable-model-invocation'] ? 'Reference only; never auto-select' : specificSignals[name] || name.replaceAll('-', ' ')} | [${name}](${dest}) |`);
  }
  for (const category of baseline) requireThat(categories[category] > 0, `Empty required category: ${category}`);
  for (const category of baseline) {
    const dir = `plugins/${category}`;
    const {name,version,description} = JSON.parse(fs.readFileSync(path.join(checkout,dir,'plugin.json')));
    requireThat(name === category && /^\d+\.\d+\.\d+(?:[-+][\w.-]+)?$/.test(version) && typeof description === 'string' && description.trim(), `Invalid upstream descriptor: ${category}`);
    const manifest = {name,version,description,skills:['./skills/']};
    for (const descriptor of ['plugin.json','.claude-plugin/plugin.json','.codex-plugin/plugin.json','.cursor-plugin/plugin.json']) add(`${dir}/${descriptor}`,json(manifest));
    const versionFile = fs.readFileSync(path.join(checkout,dir,'version.json'));
    requireThat(JSON.parse(versionFile).version, `Missing version base: ${category}`);
    add(`${dir}/version.json`,versionFile);
    add(`${dir}/README.md`, `# ${name}\n\n${description}\n\nInstall ${name} from the dotnet-governance marketplace. Installation does not grant consent to activate skills.\n\n${Object.keys(skills).filter(key => skills[key].category === category).sort().map(key => `- [${titles[key]}](skills/${key}/SKILL.md) (\`${key}\`)`).join('\n')}\n`);
  }
  requireThat(files['licenses/upstream/LICENSE'], 'Missing upstream license');
  for (const file of Object.keys(files).filter(key => /^plugins\/[^/]+\/skills\//.test(key))) {
    const [,category,,name] = file.split('/');
    const prefix = `plugins/${category}/skills/`;
    const owner = skills[name];
    requireThat(owner?.category === category, `Unowned resource: ${file}`);
    if (!file.endsWith('.md')) continue;
    let original = fs.readFileSync(path.join(stage,file),'utf8');
    const text = original.replace(/^```[^\n]*\n[\s\S]*?^```[^\n]*$/gm,'');
    for (const match of text.matchAll(/\]\(([^\s()#]+)(?:#[^\s()]*)?\)/g)) {
      if (/^[\w+.-]+:|^\/\/|[<>{}]/.test(match[1])) continue;
      const target = path.posix.normalize(path.posix.join(path.posix.dirname(file),decodeURIComponent(match[1])));
      if (target.startsWith(prefix) && fs.existsSync(path.join(stage,target))) continue;
      const resource = path.posix.join(path.posix.dirname(owner.destination),decodeURIComponent(match[1]));
      requireThat(resource.startsWith(prefix) && fs.existsSync(path.join(stage,resource)), `${file}: unresolved local link ${match[1]}`);
      const relative = path.posix.relative(path.posix.dirname(file),resource);
      original = original.replaceAll(match[0], match[0].replace(match[1],relative));
      owner.transformations.push(`skill-root-link: ${file}: ${match[1]} -> ${relative}`);
    }
    if (files[file].sha256 !== hash(original)) { fs.writeFileSync(path.join(stage,file),original); files[file].sha256 = hash(original); }
  }
  const discoveredLocals = discoverLocalSkills(defaultRoot);
  for (const local of discoveredLocals) {
    requireThat(!names.has(local.name), `Upstream skill conflicts with local skill: ${local.name}`);
    rows.get(local.category).push(`| ${local.signal} | [${local.name}](${local.path}) |`);
  }
  const headings = baseline.map(category => `| ${signals[category]} | [${category}](#${category}) |`);
  const sections = baseline.map(category => `## ${category}\n\n| Requested task or specific evidence | Skill |\n|---|---|\n${rows.get(category).sort().join('\n')}`);
  add('SKILL-INDEX.md', `# Skill routing\n\nAfter applicable local consent, match [external metadata](governance/external-skills-manifest.json) separately. Require explicit external approval before loading.\n\nMatch metadata AND task. PackageVersion alone is not a reference; conditional or imported values may be unknown. Follow only the relevant section. Read skill bodies only after approval.\n\n| Metadata or task | Section |\n|---|---|\n${headings.join('\n')}\n\n${sections.join('\n\n')}\n`);
  const lock = { schemaVersion: 2, packagingRevision: 2, repository: url, commit, categories, missingOrEmpty: [], additional: [...observed].filter(key => !baseline.includes(key)).sort(), manifestSources, skills, files };
  return lock;
}