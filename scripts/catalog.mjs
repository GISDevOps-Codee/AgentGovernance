import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import YAML from 'yaml';
import { governanceMode } from './governance-mode.mjs';

const defaultRoot = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const allowedFields = new Set([
  'name',
  'title',
  'description',
  'license',
  'allowed-tools',
  'compatibility',
  'metadata',
  'alwaysApply',
  'disable-model-invocation',
  'user-invocable'
]);

function check(condition, message) {
  if (!condition) throw new Error(message);
}

const titleTerms = {
  ai: 'AI', antipatterns: 'Anti-Patterns', aot: 'AOT', api: 'API', aspnet: 'ASP.NET', aspnetcore: 'ASP.NET Core',
  binlog: 'Binlog', cicd: 'CI/CD', clr: 'CLR', collectionview: 'CollectionView', cpm: 'CPM', crap: 'CRAP',
  csharp: 'C#', datadriven: 'Data-Driven', dotnet: '.NET', ef: 'EF', efcore: 'EF Core', grpc: 'gRPC',
  igniteui: 'Ignite UI', js: 'JS', json: 'JSON', maui: 'MAUI', mcp: 'MCP', ml: 'ML', msbuild: 'MSBuild',
  mstest: 'MSTest', mtp: 'MTP', nuget: 'NuGet', nunit: 'NUnit', oidc: 'OIDC', openapi: 'OpenAPI', owasp: 'OWASP',
  pinvoke: 'P/Invoke', sdk: 'SDK', signalr: 'SignalR', simd: 'SIMD', sql: 'SQL', ui: 'UI', vstest: 'VSTest',
  webapi: 'Web API', webapp: 'Web App', winforms: 'Windows Forms', xunit: 'xUnit'
};
const minorTitleWords = new Set(['a', 'an', 'and', 'as', 'at', 'by', 'for', 'from', 'in', 'into', 'of', 'on', 'or', 'the', 'to', 'via', 'with', 'within']);
const reservedReplies = new Set(['yes', 'recommended', 'proceed', 'all', 'none', 'no', 'cancel', 'stop', 'abort', 'update']);
const labelKey = value => String(value ?? '').replace(/\s+/g, ' ').trim().toLowerCase();

export function humanizeSkillName(name) {
  return String(name ?? '')
    .split('-')
    .filter(Boolean)
    .map((token, index) => {
      const lower = token.toLowerCase();
      const versioned = /^(dotnet|csharp)(\d+)$/.exec(lower);
      if (versioned) return `${titleTerms[versioned[1]]} ${versioned[2]}`;
      if (/^(?:v\d+)+$/.test(lower)) return lower;
      if (titleTerms[lower]) return titleTerms[lower];
      if (index > 0 && minorTitleWords.has(lower)) return lower;
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join(' ');
}

// Titles must survive resolveSelection tokenizing (`,`/`;` split, `#*` and trailing `.` stripping) unchanged.
export function validateSkillTitle(title, label) {
  check(typeof title === 'string' && title.length >= 2 && title.length <= 80 && title === title.trim(), `${label}: title must be a trimmed 2-80 character string`);
  check(!/[\r\n,;]/.test(title), `${label}: title must be single-line without commas or semicolons`);
  check(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(title), `${label}: title must be human-readable, not a kebab-case slug`);
  check(!/^\d+$/.test(title) && !/^[-#*`[]|[`*.]$/.test(title), `${label}: title must not be numeric or start/end with selection markup`);
  check(!reservedReplies.has(title.toLowerCase()) && !/^update\b/i.test(title), `${label}: title must not be a checklist reply keyword`);
  return title;
}

export function extractShortSummary(description) {
  const oneLine = String(description ?? '').replace(/\s+/g, ' ').trim();
  const withoutDoNot = oneLine.split(/\s*DO NOT USE FOR:/i)[0].replace(/^(?:ALWAYS\s+)?USE FOR:\s*/i, '').trim();
  const fallbackMatch = /Use only when\s+([^.]+)/i.exec(oneLine);
  const rawSource = withoutDoNot.length > 5
    ? withoutDoNot
    : fallbackMatch
      ? `Use when ${fallbackMatch[1].trim()}`
      : oneLine.replace(/^(?:ALWAYS\s+)?USE FOR:\s*/i, '').replace(/^DO NOT USE FOR:\s*/i, '').trim();
  const [rawLead, useForPart] = rawSource.split(/\s*(?:ALWAYS\s+)?USE FOR:\s*/i);
  const cleanedLead = (rawLead ?? '').trim().replace(/^[-—:\s]+/, '');
  const source = cleanedLead.length > 10 ? cleanedLead : (useForPart ?? rawSource).trim();
  const firstSentence = source.split(/\.\s+/)[0].trim().replace(/\.$/, '');
  return firstSentence.length > 140 ? `${firstSentence.slice(0, 137).trimEnd()}...` : firstSentence;
}

export function extractTriggers(description, metadata = {}) {
  const oneLine = String(description ?? '').replace(/\s+/g, ' ').trim();
  const useMatch = /USE FOR:\s*([\s\S]*?)(?:\s+DO NOT USE FOR:|$)/i.exec(oneLine);
  const doNotMatch = /DO NOT USE FOR:\s*([\s\S]*?)$/i.exec(oneLine);
  const useFor = [useMatch?.[1]?.trim(), metadata?.signal, metadata?.pillar].filter(Boolean).join('; ');
  const doNotUseFor = doNotMatch?.[1]?.trim() ?? '';
  return { useFor, doNotUseFor };
}

export function readFrontmatterOnly(filePath) {
  const fd = fs.openSync(filePath, 'r');
  try {
    const buffer = Buffer.alloc(8192);
    const bytesRead = fs.readSync(fd, buffer, 0, buffer.length, 0);
    const head = buffer.subarray(0, bytesRead).toString('utf8');
    const match = /^(\uFEFF?---\r?\n)([\s\S]*?)^---[ \t]*(?:\r?\n|$)/m.exec(head);
    check(match?.index === 0, `${filePath}: missing or unterminated YAML frontmatter`);
    return { rawHeader: match[2], headerByteLength: Buffer.byteLength(match[0], 'utf8') };
  } finally {
    fs.closeSync(fd);
  }
}

export function parseSkillHeader(filePath, expectedName, relativePath) {
  const { rawHeader } = readFrontmatterOnly(filePath);
  const doc = YAML.parseDocument(rawHeader);
  check(!doc.errors.length, `${relativePath}: ${doc.errors.join('; ')}`);
  const data = doc.toJS() ?? {};
  for (const key of Object.keys(data)) {
    check(allowedFields.has(key), `${relativePath}: unsupported frontmatter field ${key}`);
    if (key === 'disable-model-invocation' || key === 'user-invocable' || key === 'alwaysApply') {
      check(typeof data[key] === 'boolean', `${relativePath}: expected boolean ${key}`);
    }
  }
  check(
    typeof data.name === 'string' &&
      data.name === expectedName &&
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(data.name) &&
      data.name.length <= 64,
    `${relativePath}: invalid or mismatched skill name ${JSON.stringify(data.name)}`
  );
  if ('title' in data) validateSkillTitle(data.title, relativePath);
  check(typeof data.description === 'string' && data.description.trim(), `${relativePath}: missing description`);
  const descNode = doc.get('description', true);
  const rawDescriptionField = rawHeader.slice(descNode.range[0], descNode.range[1]).trimEnd();
  check(
    !rawDescriptionField.includes('\n') && !data.description.includes('\n'),
    `${relativePath}: description must be a single-line YAML scalar`
  );
  if ('metadata' in data) {
    check(
      data.metadata &&
        !Array.isArray(data.metadata) &&
        typeof data.metadata === 'object' &&
        Object.values(data.metadata).every(v => typeof v === 'string'),
      `${relativePath}: metadata must be a string map`
    );
  }
  const metadata = data.metadata ?? {};
  const { useFor, doNotUseFor } = extractTriggers(data.description, metadata);
  const selectable = data['disable-model-invocation'] !== true;
  const alwaysApply = Boolean(data.alwaysApply);
  const mandatory = selectable && (alwaysApply || String(metadata.mandatory ?? '').toLowerCase() === 'true');
  return {
    name: data.name,
    title: data.title ?? humanizeSkillName(data.name),
    description: data.description.trim(),
    summary: extractShortSummary(data.description),
    useFor,
    doNotUseFor,
    category: metadata.category ?? null,
    signal: metadata.signal ?? null,
    alwaysApply,
    mandatory,
    selectable,
    disableModelInvocation: Boolean(data['disable-model-invocation']),
    userInvocable: data['user-invocable'] ?? true,
    metadata,
    path: relativePath
  };
}

function walkSkillFiles(baseDir, currentRel, found) {
  const fullDir = path.join(baseDir, currentRel);
  if (!fs.existsSync(fullDir)) return;
  const stat = fs.lstatSync(fullDir);
  check(!stat.isSymbolicLink(), `Symlinked directory not permitted in catalog scan: ${currentRel}`);
  if (!stat.isDirectory()) return;
  for (const entry of fs.readdirSync(fullDir, { withFileTypes: true })) {
    if (entry.name === '.git' || entry.name === 'node_modules' || entry.name === '.sync-transaction') continue;
    const relPath = currentRel ? `${currentRel}/${entry.name}` : entry.name;
    const fullPath = path.join(baseDir, relPath);
    const entryStat = fs.lstatSync(fullPath);
    check(!entryStat.isSymbolicLink(), `Symlinked path not permitted in catalog scan: ${relPath}`);
    if (entryStat.isDirectory()) {
      walkSkillFiles(baseDir, relPath, found);
    } else if (entryStat.isFile() && entry.name === 'SKILL.md') {
      found.add(relPath);
    }
  }
}

function collectManifestSkillRoots(rootDir) {
  const roots = new Set();
  const candidates = [];
  for (const top of ['skills', 'local-skills', 'plugins']) {
    const topDir = path.join(rootDir, top);
    if (!fs.existsSync(topDir)) continue;
    for (const descriptor of ['plugin.json', '.claude-plugin/plugin.json', '.codex-plugin/plugin.json', '.cursor-plugin/plugin.json']) {
      const direct = path.join(topDir, descriptor);
      if (fs.existsSync(direct)) candidates.push(path.posix.join(top, descriptor));
    }
    if (top === 'plugins') {
      for (const entry of fs.readdirSync(topDir, { withFileTypes: true })) {
        if (!entry.isDirectory()) continue;
        for (const descriptor of ['plugin.json', '.claude-plugin/plugin.json', '.codex-plugin/plugin.json', '.cursor-plugin/plugin.json']) {
          const nested = path.join(topDir, entry.name, descriptor);
          if (fs.existsSync(nested)) candidates.push(path.posix.join('plugins', entry.name, descriptor));
        }
      }
    }
  }
  for (const relManifest of candidates) {
    const manifestPath = path.join(rootDir, relManifest);
    const manifestDir = relManifest.includes('/.claude-plugin/') || relManifest.includes('/.codex-plugin/') || relManifest.includes('/.cursor-plugin/')
      ? path.posix.dirname(path.posix.dirname(relManifest))
      : path.posix.dirname(relManifest);
    const parsed = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    check(typeof parsed.name === 'string' && parsed.name.trim(), `${relManifest}: missing plugin name`);
    check(Array.isArray(parsed.skills) && parsed.skills.length > 0, `${relManifest}: missing skills array`);
    for (const skillRel of parsed.skills) {
      check(typeof skillRel === 'string' && skillRel.startsWith('./') && !skillRel.includes('..'), `${relManifest}: invalid skill root ${skillRel}`);
      const resolvedRel = path.posix.normalize(path.posix.join(manifestDir, skillRel)).replace(/\/$/, '');
      const resolvedFull = path.join(rootDir, resolvedRel);
      check(fs.existsSync(resolvedFull) && fs.statSync(resolvedFull).isDirectory(), `${relManifest}: missing skill directory ${resolvedRel}`);
      roots.add(resolvedRel);
    }
  }
  return roots;
}

export function discoverLocalSkills(rootDir = defaultRoot) {
  const discoveredPaths = new Set();
  for (const folder of ['skills', 'local-skills']) {
    walkSkillFiles(rootDir, folder, discoveredPaths);
  }
  const byName = new Map();
  for (const relPath of [...discoveredPaths].sort()) {
    const parts = relPath.split('/');
    check(parts.length >= 3 && parts.at(-1) === 'SKILL.md', `Invalid local skill path: ${relPath}`);
    const folderName = parts.at(-2);
    const parsed = parseSkillHeader(path.join(rootDir, relPath), folderName, relPath);
    check(!byName.has(parsed.name.toLowerCase()), `Duplicate local skill name '${parsed.name}' at ${relPath}`);
    const category = parsed.category || 'dotnet';
    const signal = parsed.signal || parsed.summary;
    byName.set(parsed.name.toLowerCase(), {
      ...parsed,
      category,
      signal
    });
  }
  return [...byName.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export function discoverSkills(rootDir = defaultRoot) {
  const discoveredPaths = new Set();
  for (const folder of ['skills', 'local-skills', 'plugins']) {
    walkSkillFiles(rootDir, folder, discoveredPaths);
  }
  for (const manifestRoot of collectManifestSkillRoots(rootDir)) {
    walkSkillFiles(rootDir, manifestRoot, discoveredPaths);
  }
  const byName = new Map();
  for (const relPath of [...discoveredPaths].sort()) {
    const parts = relPath.split('/');
    const folderName = parts.at(-2);
    const parsed = parseSkillHeader(path.join(rootDir, relPath), folderName, relPath);
    const key = parsed.name.toLowerCase();
    check(
      !byName.has(key),
      `Duplicate skill name '${parsed.name}' at '${relPath}' and '${byName.get(key)?.path}'`
    );
    const inferredCategory = parts[0] === 'plugins' && parts.length >= 5 ? parts[1] : parsed.category || 'dotnet';
    byName.set(key, {
      ...parsed,
      category: inferredCategory,
      origin: parts[0] === 'plugins' ? 'plugin' : 'local'
    });
  }
  return [...byName.values()].sort((a, b) => a.name.localeCompare(b.name));
}

const intentProfiles = [
  {
    pattern: /\b(shared\.foundation|sharedfoundation|contractgate|irawsqlexecutor|iqueryprovider|igenericrepository|iunitofworkfactory|ibulkinsertservice|imessagebus|basenotificationhub|globalexceptionmiddleware|iexcelservice|iscriptexecutor|addsharedfoundation|addbuildingblocksspatial|ispatialservice|geopoint|geopolygon|boundingbox|luckypenny)\b/i,
    direct: ['shared-foundation-governance', 'dotnet-csharp15-enterprise-governance'],
    supporting: ['dotnet-aspnetcore-webapi-governance', 'dotnet-advanced-runtime-patterns', 'dotnet-security-code-audit']
  },
  {
    pattern: /\b(c#\s*15|csharp\s*15|\.net\s*11|net11\.0|union\b|closed\s+(?:class|record|hierarchy)|collection\s+expression|with\s*\(|extension\s+indexer|labeled\s+(?:break|continue)|fulljoin|memorystream|zstandard|iasyncstartupvalidator|clean\s+architecture|unit\s+of\s+work|iuow|iunitofwork|cqrs|repository\s+pattern|automapper|mapperly)\b/i,
    direct: ['shared-foundation-governance', 'dotnet-csharp15-enterprise-governance'],
    supporting: ['csharp-15-modern-idioms', 'csharp-15-safety-performance', 'engineering-principles-guardrails', 'design-and-architecture-patterns', 'csharp-expert', 'csharp-refactoring', 'dotnet-advanced-runtime-patterns', 'dotnet-aspnetcore-webapi-governance', 'dotnet-security-code-audit']
  },
  {
    pattern: /\b(modern\s+idiom(?:s)?|primary\s+constructor(?:s)?|required\s+init|init\s+accessor|params\s+readonlyspan|raw\s+string\s+literal(?:s)?|extension\s+block(?:s)?|oneof|exhaustive\s+switch|cs8509|ide0410|file[- ]scoped\s+namespace)\b/i,
    direct: ['csharp-15-modern-idioms', 'dotnet-csharp15-enterprise-governance'],
    supporting: ['csharp-expert', 'csharp-refactoring', 'engineering-principles-guardrails']
  },
  {
    pattern: /\b(unsafe\b|pointer\b|fixed\s*\(|searchvalues|loggermessage|jsonserializable|jsonserializercontext|generatedregex|sync[- ]over[- ]async|\.result\b|\.wait\s*\(|getawaiter\(\)\.getresult|async\s+void|cancellationtoken\s+propagation|ca1848|ca1870|ca2016|vsthrd002|vsthrd100|syslib1045)\b/i,
    direct: ['csharp-15-safety-performance', 'dotnet-advanced-runtime-patterns'],
    supporting: ['dotnet-csharp15-enterprise-governance', 'analyzing-dotnet-performance', 'dotnet-aot-compat']
  },
  {
    pattern: /\b(solid\b|single\s+responsibility|\bsrp\b|open[- /]closed|\bocp\b|liskov|\blsp\b|interface\s+segregation|\bisp\b|dependency\s+inversion|\bdip\b|yagni\b|rule\s+of\s+three|dry\s+vs|\bkiss\b|cognitive\s+complexity|law\s+of\s+demeter|composition\s+over\s+inheritance|god\s+class|code\s+smell(?:s)?)\b/i,
    direct: ['engineering-principles-guardrails'],
    supporting: ['design-and-architecture-patterns', 'csharp-15-modern-idioms', 'csharp-refactoring', 'dotnet-csharp15-enterprise-governance']
  },
  {
    pattern: /\b(hexagonal|ports?\s+and\s+adapters?|vertical\s+slice(?:s)?|gang\s+of\s+four|\bgof\b|strategy\s+pattern|decorator\s+pattern|adapter\s+pattern|chain\s+of\s+responsibility|factory\s+pattern|builder\s+pattern|observer\s+pattern|domain\s+event(?:s)?|transactional\s+outbox|\boutbox\b|idempoten(?:t|cy)|iidempotentcommand|circuit\s+breaker|exponential\s+backoff|standardresiliencehandler|resilience\s+pipeline|polly)\b/i,
    direct: ['design-and-architecture-patterns'],
    supporting: ['engineering-principles-guardrails', 'dotnet-csharp15-enterprise-governance', 'dotnet-aspnetcore-webapi-governance']
  },
  {
    pattern: /\b(migrat(?:e|ion|ing)|upgrade|retarget|net10\.0\s*(?:to|->)\s*net11\.0|\.net\s*10\s*(?:to|->)\s*\.net\s*11|breaking\s+change)\b/i,
    direct: ['migrate-dotnet10-to-dotnet11', 'dotnet-csharp15-enterprise-governance'],
    supporting: ['csharp-15-modern-idioms', 'csharp-15-safety-performance', 'dotnet-breaking-changes', 'dotnet-aot-compat', 'migrate-nullable-references', 'dotnet-security-code-audit']
  },
  {
    pattern: /\b(span|memory<|stackalloc|arraypool|memorypool|simd|vector(?:ization|128|256|512)?|tensorprimitives|aot|native\s*aot|trim(?:ming)?|pinvoke|libraryimport|high[- ]throughput|zero[- ]allocation|performance|benchmark|allocat(?:e|ion))\b/i,
    direct: ['dotnet-advanced-runtime-patterns', 'vectorization', 'analyzing-dotnet-performance'],
    supporting: ['csharp-15-safety-performance', 'dotnet-aot-compat', 'microbenchmarking', 'dotnet-pinvoke', 'dotnet-csharp15-enterprise-governance']
  },
  {
    pattern: /\b(web\s*api|minimal\s*api|controller|endpoint|openapi|swagger|problemdetails|rate\s*limit(?:ing)?|signalr|hub|asyncvalidation|iasyncvalidatableobject|http\s*api|rest\s*api|dbcontext)\b/i,
    direct: ['dotnet-aspnetcore-webapi-governance', 'dotnet-webapi'],
    supporting: ['dotnet-csharp15-enterprise-governance', 'dotnet-security-code-audit', 'optimizing-ef-core-queries']
  },
  {
    pattern: /\b(security|vulnerab(?:le|ility|ilities)|cve|owasp|audit|sql\s*injection|deserializ(?:e|ation)|typenamehandling|secret|credential|ssrf|authorization|authz|ca\d{4}|s\d{4})\b/i,
    direct: ['dotnet-security-code-audit'],
    supporting: ['dotnet-csharp15-enterprise-governance', 'dotnet-aspnetcore-webapi-governance', 'nuget-trusted-publishing']
  },
  {
    pattern: /\b(ef\s*core|entity\s*framework|linq|query|database|sql|n\+1|asnotracking|migration)\b/i,
    direct: ['optimizing-ef-core-queries', 'dotnet-csharp15-enterprise-governance'],
    supporting: ['dotnet-aspnetcore-webapi-governance', 'dotnet-security-code-audit']
  },
  {
    pattern: /\b(test(?:s|ing)?|mstest|xunit|nunit|tunit|coverage|mtp)\b/i,
    direct: ['run-tests', 'code-testing'],
    supporting: ['writing-mstest-tests', 'coverage-analysis', 'test-gap-analysis', 'platform-detection']
  },
  {
    pattern: /\b(msbuild|binlog|directory\.build|directory\.packages|cpm|nuget\s+pack|trusted\s+publishing)\b/i,
    direct: ['msbuild', 'convert-to-cpm'],
    supporting: ['directory-build-organization', 'build-perf-diagnostics', 'nuget-trusted-publishing']
  }
];

function tokenize(text) {
  return (String(text ?? '').toLowerCase().match(/[a-z0-9#+.]{2,}/g) ?? []).filter(
    token => !new Set(['the', 'and', 'for', 'with', 'from', 'that', 'this', 'into', 'your', 'code', 'project', 'use', 'not', 'unrelated', 'tasks', 'alone']).has(token)
  );
}

export function rankSkillsForPrompt(catalog, prompt, options = {}) {
  const maxItems = options.maxItems ?? 8;
  const promptText = String(prompt ?? '').trim();
  const promptTokens = new Set(tokenize(promptText));
  const directBoost = new Set();
  const supportBoost = new Set();

  for (const profile of intentProfiles) {
    if (profile.pattern.test(promptText)) {
      for (const name of profile.direct) directBoost.add(name);
      for (const name of profile.supporting) supportBoost.add(name);
    }
  }

  // If the prompt is a general .NET edit/refactor/review without a narrower match, surface mandatory Shared.Foundation + the core governance pillars
  if (directBoost.size === 0 && /\b(edit|refactor|review|implement|add|update|fix|create|build|start|scaffold|\.cs\b|\.csproj\b|\.sln\b|\.slnx\b|\.net|c#)\b/i.test(promptText)) {
    directBoost.add('shared-foundation-governance');
    directBoost.add('dotnet-csharp15-enterprise-governance');
    supportBoost.add('csharp-15-modern-idioms');
    supportBoost.add('csharp-15-safety-performance');
    supportBoost.add('engineering-principles-guardrails');
    supportBoost.add('design-and-architecture-patterns');
    supportBoost.add('dotnet-advanced-runtime-patterns');
    supportBoost.add('dotnet-aspnetcore-webapi-governance');
    supportBoost.add('dotnet-security-code-audit');
  }

  // Keep the ordinary stack recommendations. QA applies only to feature work.
  const featureChange = options.featureChange ?? (
    /\b(?:add|build|create|implement|introduce|enable|extend|change|update|modify|enhance|support|new feature|feature (?:request|update))\b/i.test(promptText)
    && !/\b(?:docs? only|documentation only|read[ -]only|review only|formatting only|no (?:code )?changes?|do not (?:add|implement|change|update))\b/i.test(promptText)
    && !/^(?:please\s+)?(?:review|explain|describe|inspect|audit|analyze|what|why|how)\b/i.test(promptText)
    && !/\b(?:update|add|change|modify|create)\s+(?:the\s+)?(?:docs?|documentation|readme|dependencies|lockfile|comments?|tests?|a ticket|a user story)\b/i.test(promptText)
  );
  const qaPlan = /\b(?:qa (?:plan|handoff|document|test)|acceptance test plan|feature-qa)\b/i.test(promptText);
  if (featureChange || qaPlan) directBoost.add('feature-qa');

  const scored = [];
  for (const item of catalog) {
    if (!item.selectable) continue;
    let score = 0;
    const featureQA = item.name === 'feature-qa';
    if (featureQA && !featureChange && !qaPlan) continue;
    const isMandatory = Boolean(item.mandatory || (featureQA && featureChange));
    const nameTokens = tokenize(item.name.replaceAll('-', ' '));
    const positiveTokens = tokenize(`${item.summary} ${item.useFor} ${item.signal ?? ''}`);
    const negativeTokens = tokenize(item.doNotUseFor);

    if (isMandatory) score += 100;
    if (promptText.toLowerCase().includes(item.name.toLowerCase())) score += 12;
    if (directBoost.has(item.name)) score += 10;
    else if (supportBoost.has(item.name)) score += 4;

    for (const token of nameTokens) {
      if (promptTokens.has(token)) score += 3;
    }
    for (const token of positiveTokens) {
      if (promptTokens.has(token)) score += 1;
    }
    for (const token of negativeTokens) {
      if (promptTokens.has(token) && !directBoost.has(item.name) && !isMandatory) score -= 2;
    }

    if (score > 0 || isMandatory) {
      const explicitNameMatch = promptText.toLowerCase().includes(item.name.toLowerCase());
      const recommended = isMandatory || explicitNameMatch || directBoost.has(item.name);
      scored.push({
        ...item,
        mandatory: isMandatory,
        score,
        recommended
      });
    }
  }

  scored.sort((a, b) => {
    if (Boolean(a.mandatory) !== Boolean(b.mandatory)) return a.mandatory ? -1 : 1;
    if (a.mandatory && b.mandatory && a.name !== b.name) {
      if (a.name === 'shared-foundation-governance') return -1;
      if (b.name === 'shared-foundation-governance') return 1;
    }
    if (a.recommended !== b.recommended) return a.recommended ? -1 : 1;
    if (b.score !== a.score) return b.score - a.score;
    return a.name.localeCompare(b.name);
  });

  if (scored.length > 0 && !scored.some(item => item.recommended)) {
    scored[0].recommended = true;
  }

  // A display limit must never drop a required skill.
  const required = scored.filter(item => item.mandatory).length;
  return scored.slice(0, Math.max(maxItems, required)).map((entry, idx) => ({
    index: idx + 1,
    ...entry
  }));
}

export function renderChecklist(checklistItems) {
  const lines = [
    '> **📋 AgentGovernance — Available Skills Checklist**',
    '> Based on your request, I scanned the **`AgentGovernance`** repository and found the following skills:',
    '>'
  ];
  if (!checklistItems.length) {
    lines.push('> - `[ ]` *(No matching governance skills found for this request)*');
  } else {
    for (const item of checklistItems) {
      const box = item.mandatory || item.recommended ? '[x]' : '[ ]';
      const badge = item.mandatory
        ? ' *(Mandatory — Required)*'
        : item.recommended
          ? ' *(Recommended)*'
          : '';
      lines.push(`> - \`${box}\` **${item.index}. ${item.title || humanizeSkillName(item.name)}**${badge} — ${item.summary}`);
    }
  }
  lines.push(
    '>',
    '> **How would you like to proceed?**',
    '> - Reply **`Yes`** or **`Recommended`** to apply the mandatory (`[x]` Required) and pre-selected (`[x]` Recommended) skills.',
    '> - Reply **`Update`** or **`Update and proceed`** (or **`Update: 2, 3`**) to update Microsoft skills and continue in Standard mode. Enterprise previews only and requires separate approvals.',
    '> - Reply with **specific numbers, titles or slugs** (e.g., `2, 4`) to customize optional skills (mandatory skills remain locked and enforced).',
    '> - Reply **`All`** to apply every listed skill, **`None`** to skip optional skills only (mandatory `shared-foundation-governance` remains enforced), or **`Cancel`** to abort.'
  );
  if (checklistItems.some(item => item.name === 'feature-qa')) {
    lines.push('>', '> After delivering the QA document, ask separately about **Document + Ticket/User Story**. Default to **Document only**. Yes or All at that later prompt creates one item with a verified QA document link.');
  }
  return lines.join('\n');
}

export function resolveSelection(checklistItems, rawReply, originalContext = null, mode = governanceMode()) {
  const text = String(rawReply ?? '').trim();
  check(text.length > 0, 'Empty selection reply; please reply Yes, Recommended, Update, All, None, Cancel, or specific skill numbers, titles or slugs.');

  const lowerRaw = text.toLowerCase();
  if (lowerRaw === 'cancel' || lowerRaw === 'stop' || lowerRaw === 'abort') {
    return {
      mode: 'cancelled',
      cancelled: true,
      updateUpstreamFirst: false,
      preservedContext: originalContext,
      selected: []
    };
  }

  mode = governanceMode(mode);
  if (mode === 'enterprise' && /^update\b/i.test(text)) {
    // Even legacy "Update and proceed" replies grant preview only.
    return { mode: 'preview', cancelled: false, updateUpstreamFirst: false,
      previewUpstream: true, preservedContext: originalContext, selected: [] };
  }
  let updateUpstreamFirst = false;
  let selectionPart = text;
  const updateMatch = /^update\b(?:\s+and\s+proceed|\s+skills)?(?:\s*[:,-]\s*|\s+)?([\s\S]*)$/i.exec(text);
  if (updateMatch) {
    updateUpstreamFirst = true;
    selectionPart = (updateMatch[1] ?? '').trim() || 'Recommended';
  }
  const normalized = selectionPart.toLowerCase();
  const mandatoryItems = checklistItems.filter(item => item.mandatory);

  if (normalized === 'none' || normalized === 'no') {
    return {
      mode: 'none',
      cancelled: false,
      updateUpstreamFirst,
      preservedContext: originalContext,
      selected: mandatoryItems
    };
  }
  if (normalized === 'yes' || normalized === 'recommended' || normalized === 'proceed') {
    return {
      mode: 'recommended',
      cancelled: false,
      updateUpstreamFirst,
      preservedContext: originalContext,
      selected: checklistItems.filter(item => item.mandatory || item.recommended)
    };
  }
  if (normalized === 'all') {
    return {
      mode: 'all',
      cancelled: false,
      updateUpstreamFirst,
      preservedContext: originalContext,
      selected: [...checklistItems]
    };
  }

  const tokens = selectionPart
    .split(/[,;\n]+/)
    .map(part => part.replace(/^\s*[-*]?\s*`?\[[xX ]\]`?\s*/, '').trim())
    .filter(Boolean);
  check(tokens.length > 0, `Unrecognized selection reply: ${text}`);

  const chosenByIndex = new Map();
  for (const mandatoryItem of mandatoryItems) {
    chosenByIndex.set(mandatoryItem.index, mandatoryItem);
  }
  for (const token of tokens) {
    const clean = token.replace(/^[#*`]+|[`*.]+$/g, '').trim();
    if (/^\d+$/.test(clean)) {
      const num = Number.parseInt(clean, 10);
      const match = checklistItems.find(item => item.index === num);
      check(match, `Skill number ${num} is out of range (1..${checklistItems.length}).`);
      chosenByIndex.set(match.index, match);
    } else {
      const wanted = labelKey(clean);
      const match = checklistItems.find(item => labelKey(item.name) === wanted || labelKey(item.title) === wanted);
      check(match, `Unknown or unlisted skill '${clean}'.`);
      chosenByIndex.set(match.index, match);
    }
  }

  return {
    mode: 'custom',
    cancelled: false,
    updateUpstreamFirst,
    preservedContext: originalContext,
    selected: [...chosenByIndex.values()].sort((a, b) => a.index - b.index)
  };
}

export function loadSelectedSkillBodies(rootDir, selectedItems) {
  return selectedItems.map(item => {
    const fullPath = path.join(rootDir, item.path);
    const content = fs.readFileSync(fullPath, 'utf8');
    const split = /^(\uFEFF?---\r?\n)([\s\S]*?)^---[ \t]*\r?\n/m.exec(content);
    check(split?.index === 0, `${item.path}: missing YAML frontmatter`);
    return {
      ...item,
      body: content.slice(split[0].length)
    };
  });
}

export function renderAppliedSkillsSummary(appliedSkills) {
  const lines = ['### Applied Governance Skills'];
  if (!appliedSkills || appliedSkills.length === 0) {
    lines.push('- **None** — Proceeded without governance skills or cancelled before execution.');
    return lines.join('\n');
  }
  for (const item of appliedSkills) {
    const detail = item.appliedRules || item.summary;
    const badge = item.mandatory ? ' *(Mandatory)*' : '';
    lines.push(`- **${item.title || humanizeSkillName(item.name)}** (\`${item.name}\`)${badge} — ${detail}`);
  }
  return lines.join('\n');
}

if (path.resolve(process.argv[1] || '') === fileURLToPath(import.meta.url)) {
  const { values } = parseArgs({
    options: {
      prompt: { type: 'string', default: '' },
      root: { type: 'string', default: defaultRoot },
      json: { type: 'boolean', default: false }
    }
  });
  const catalog = discoverSkills(values.root);
  const ranked = values.prompt
    ? rankSkillsForPrompt(catalog, values.prompt)
    : catalog
        .filter(s => s.origin === 'local')
        .sort((a, b) => (Boolean(a.mandatory) !== Boolean(b.mandatory) ? (a.mandatory ? -1 : 1) : a.name.localeCompare(b.name)))
        .map((s, idx) => ({ index: idx + 1, ...s, recommended: true }));
  if (values.json) {
    process.stdout.write(JSON.stringify({ totalDiscovered: catalog.length, checklist: ranked }, null, 2) + '\n');
  } else {
    process.stdout.write(renderChecklist(ranked) + '\n');
  }
}
