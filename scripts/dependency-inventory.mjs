// No package manager, subprocess, network access or package lifecycle execution.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const names = new Set(('package.json package-lock.json npm-shrinkwrap.json pnpm-lock.yaml yarn.lock ' +
  'bun.lock bun.lockb pyproject.toml poetry.lock uv.lock Pipfile Pipfile.lock Cargo.toml Cargo.lock ' +
  'go.mod go.sum composer.json composer.lock Gemfile Gemfile.lock packages.lock.json Directory.Packages.props').split(' '));
const records = [];
function walk(folder) {
  for (const item of fs.readdirSync(folder,{withFileTypes:true})) {
    if (item.isSymbolicLink() || ['.git','node_modules','.sync-transaction'].includes(item.name)) continue;
    const file = path.join(folder,item.name);
    if (item.isDirectory()) { walk(file); continue; }
    if (!item.isFile() || !(names.has(item.name) || /^requirements.*\.txt$|\.(csproj|fsproj)$/i.test(item.name))) continue;
    const data = fs.readFileSync(file);
    const record = {path:path.relative(root,file).split(path.sep).join('/'),
      sha256:createHash('sha256').update(data).digest('hex')};
    if (item.name === 'package.json') {
      const pkg = JSON.parse(data);
      record.lifecycle = ['preinstall','install','postinstall','prepare'].filter(k => Object.hasOwn(pkg.scripts ?? {}, k));
      record.declarations = Object.fromEntries(['dependencies','devDependencies','optionalDependencies','peerDependencies']
        .filter(k => pkg[k]).map(k => [k,pkg[k]]));
    }
    records.push(record);
  }
}
walk(root);
console.log(JSON.stringify(records.sort((a,b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0),null,2));
