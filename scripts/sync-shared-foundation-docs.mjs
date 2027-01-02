import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const defaultGovernanceRoot = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const semverPattern = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/;

// Scan the original input once. A comment may split text, but must never
// join fragments of a tag or hide a second comment opener.
function removeProjectComments(xml, fileLabel) {
  const parts = [];
  let cursor = 0;
  for (;;) {
    const start = xml.indexOf('<!--', cursor);
    if (start === -1) {
      parts.push(xml.slice(cursor));
      return parts.join('');
    }
    const before = xml.slice(cursor, start);
    const end = xml.indexOf('--', start + 4);
    if (before.lastIndexOf('<') > before.lastIndexOf('>') || end === -1 || xml[end + 2] !== '>') {
      throw new Error(`Invalid XML comment in ${fileLabel}.`);
    }
    parts.push(before);
    cursor = end + 3;
  }
}

function extractUnconditionalVersions(xmlText, fileLabel) {
  if (/<!DOCTYPE|<!ENTITY/i.test(xmlText)) {
    throw new Error(`XML DTD/entity declarations are prohibited in ${fileLabel}.`);
  }
  const withoutComments = removeProjectComments(xmlText, fileLabel);
  const projectMatch = /^\s*<Project\b[^>]*>([\s\S]*)<\/Project>\s*$/i.exec(withoutComments);
  if (!projectMatch) {
    throw new Error(`Invalid MSBuild Project root in ${fileLabel}.`);
  }
  const packageVersions = [];
  const plainVersions = [];
  const propGroupRegex = /<PropertyGroup(\b[^>]*)>([\s\S]*?)<\/PropertyGroup>/gi;
  let groupMatch;
  while ((groupMatch = propGroupRegex.exec(projectMatch[1])) !== null) {
    const groupAttrs = groupMatch[1] ?? '';
    const groupHasCondition = /\bCondition\s*=/i.test(groupAttrs);
    const body = groupMatch[2] ?? '';
    for (const [tag, target] of [['PackageVersion', packageVersions], ['Version', plainVersions]]) {
      const tagRegex = new RegExp(`<${tag}(\\b[^>]*)>([\\s\\S]*?)<\\/${tag}>`, 'gi');
      let tagMatch;
      while ((tagMatch = tagRegex.exec(body)) !== null) {
        const tagAttrs = tagMatch[1] ?? '';
        target.push({
          value: tagMatch[2].trim(),
          conditional: groupHasCondition || /\bCondition\s*=/i.test(tagAttrs)
        });
      }
    }
  }
  return packageVersions.length > 0 ? packageVersions : plainVersions;
}

export function syncSharedFoundationDocs({
  sourceRoot,
  governanceRoot = defaultGovernanceRoot,
  userGuide,
  overview,
  projectFile = 'Shared.Foundation/Shared.Foundation.csproj',
  releaseTag = '',
  check = false
}) {
  if (!sourceRoot) throw new Error('SourceRoot is required.');
  const source = fs.realpathSync(sourceRoot);
  const root = fs.realpathSync(governanceRoot);
  const skill = path.join(root, 'local-skills/shared-foundation-governance');
  const references = path.join(skill, 'references');

  const projectPath = path.join(source, projectFile);
  let versions = extractUnconditionalVersions(fs.readFileSync(projectPath, 'utf8'), projectFile);
  if (versions.length === 0) {
    const propsPath = path.join(source, 'Directory.Build.props');
    if (fs.existsSync(propsPath)) {
      versions = extractUnconditionalVersions(fs.readFileSync(propsPath, 'utf8'), 'Directory.Build.props');
    }
  }
  if (versions.length !== 1 || versions[0].conditional) {
    throw new Error('Expected one unconditional, literal package version.');
  }
  const version = versions[0].value;
  if (!semverPattern.test(version)) {
    throw new Error(`Invalid package version: ${version}`);
  }
  if (releaseTag && releaseTag.replace(/^refs\/tags\//, '') !== `v${version}`) {
    throw new Error(`Tag ${releaseTag} does not match package ${version}`);
  }

  const skillText = fs.readFileSync(path.join(skill, 'SKILL.md'), 'utf8');
  const headerParts = skillText.split(/^---\r?$/m);
  const reviewedMatch = headerParts.length >= 3 ? /^  foundation_version: "([^"]+)"\s*$/m.exec(headerParts[1]) : null;
  if (!reviewedMatch) {
    throw new Error('Missing reviewed foundation_version in the skill header.');
  }
  const reviewed = reviewedMatch[1];
  if (version !== reviewed) {
    process.stderr.write(`WARNING: Docs: ${version}; reviewed architecture rules: ${reviewed}. Review this difference before merging.\n`);
  }

  const resolvedUserGuide = userGuide ?? (
    !fs.existsSync(path.join(source, 'Shared.Foundation/USAGE_GUIDE.md')) && fs.existsSync(path.join(source, 'docs/UserGuide.md'))
      ? 'docs/UserGuide.md'
      : 'Shared.Foundation/USAGE_GUIDE.md'
  );
  const resolvedOverview = overview ?? (
    !fs.existsSync(path.join(source, 'Shared.Foundation/PROJECT_OVERVIEW.md')) && fs.existsSync(path.join(source, 'docs/ProjectOverview.md'))
      ? 'docs/ProjectOverview.md'
      : 'Shared.Foundation/PROJECT_OVERVIEW.md'
  );

  const files = new Map();
  for (const [destName, relSource] of [['USAGE_GUIDE.md', resolvedUserGuide], ['PROJECT_OVERVIEW.md', resolvedOverview]]) {
    const raw = fs.readFileSync(path.join(source, relSource), 'utf8');
    if (!raw.trim()) {
      throw new Error(`Empty source: ${relSource}`);
    }
    files.set(destName, raw.replaceAll('\r\n', '\n'));
  }
  files.set('version.yml', `shared-foundation-version: ${version}\n`);

  const changed = [];
  for (const [name, content] of files.entries()) {
    const destination = path.join(references, name);
    if (!fs.existsSync(destination) || fs.readFileSync(destination, 'utf8') !== content) {
      changed.push(name);
    }
  }

  if (!check && changed.length > 0) {
    fs.mkdirSync(references, { recursive: true });
    for (const name of changed) {
      fs.writeFileSync(path.join(references, name), files.get(name), 'utf8');
    }
  }

  return { Version: version, ReviewedVersion: reviewed, Changed: changed };
}

if (path.resolve(process.argv[1] || '') === fileURLToPath(import.meta.url)) {
  const { values } = parseArgs({
    options: {
      'source-root': { type: 'string' },
      'governance-root': { type: 'string' },
      'user-guide': { type: 'string' },
      overview: { type: 'string' },
      'project-file': { type: 'string' },
      'release-tag': { type: 'string' },
      check: { type: 'boolean', default: false }
    }
  });
  const result = syncSharedFoundationDocs({
    sourceRoot: values['source-root'],
    governanceRoot: values['governance-root'] ?? defaultGovernanceRoot,
    userGuide: values['user-guide'],
    overview: values.overview,
    projectFile: values['project-file'] ?? 'Shared.Foundation/Shared.Foundation.csproj',
    releaseTag: values['release-tag'] ?? '',
    check: values.check
  });
  process.stdout.write(JSON.stringify(result, null, 2) + '\n');
}
