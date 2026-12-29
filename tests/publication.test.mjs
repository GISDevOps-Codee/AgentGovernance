import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { inspect } from '../scripts/publication-guard.mjs';
import { governanceMode } from '../scripts/governance-mode.mjs';

const guard = fileURLToPath(new URL('../scripts/publication-guard.mjs',import.meta.url));
const fake = 'gh'+'p_'+'Z'.repeat(32);
test('both modes, private paths and synthetic credential classes',()=>{
  assert.equal(governanceMode('Standard'),'standard');
  assert.equal(governanceMode('ENTERPRISE'),'enterprise');
  assert.throws(()=>governanceMode('typo'));
  for (const [name,text] of [['.env.local',''],['dir/id_rsa',''],['cert.pfx',''],
    ['test',fake],['code','API'+'_KEY='+'samplevalue'],['config','pass'+'word: sample'],
    ['doc','CONFIDENTIAL'],['test','-----BEGIN '+'PRIVATE KEY-----'],['file','a\0b']]) {
    assert.ok(inspect(name,Buffer.from(text)).length);
  }
  assert.deepEqual(inspect('public.js',Buffer.from('console.log("ok")')),[]);
  assert.ok(inspect('internal/a.txt',Buffer.alloc(0),['internal']).length);
});

test('installed hook scans outgoing history, redacts, fails closed and scopes approval',t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'guard-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const env={...process.env,CI:'',GIT_TERMINAL_PROMPT:'0'};
  const run=(bin,args,opts={})=>spawnSync(bin,args,{cwd:dir,encoding:'utf8',env,...opts});
  const ok=r=>{assert.equal(r.status,0,r.stderr);return r.stdout.trim();};
  const git=(...args)=>ok(run('git',args));
  git('init','-q','-b','main');
  git('config','user.name','Test');git('config','user.email','test@example.invalid');
  git('init','--bare','-q','remote.git');
  git('remote','add','origin',path.join(dir,'remote.git'));
  const hook=path.join(dir,'.git/hooks/pre-push');
  fs.mkdirSync(path.dirname(hook),{recursive:true});
  fs.writeFileSync(hook,'existing');
  assert.notEqual(run(process.execPath,[guard,'install']).status,0);
  assert.equal(fs.readFileSync(hook,'utf8'),'existing');
  fs.unlinkSync(hook);
  ok(run(process.execPath,[guard,'install']));
  const f=path.join(dir,'sample.txt');
  const commit=text=>{fs.writeFileSync(f,text);git('add','sample.txt');git('commit','-qm','fixture');};
  commit('public');
  git('push','origin','main');
  const base=git('rev-parse','HEAD');
  fs.writeFileSync(f,fake);git('add','sample.txt');fs.writeFileSync(f,'clean worktree');
  const staged=run(process.execPath,[guard,'staged']);
  assert.notEqual(staged.status,0);
  assert.ok(!staged.stderr.includes(fake));
  git('commit','-qm','private fixture');commit('public again');
  const push=(ref='main')=>run('git',['push','origin','HEAD:refs/heads/'+ref]);
  const blocked=push();
  assert.notEqual(blocked.status,0);
  assert.ok(!blocked.stderr.includes(fake));
  const id=blocked.stderr.match(/approve ([a-f0-9]{64})/)?.[1];
  assert.ok(id,blocked.stderr);
  assert.equal(git('rev-parse','origin/main'),base);
  assert.notEqual(run(process.execPath,[guard,'approve',id],{input:'yes\n'}).status,0);
  // Simulate the trusted local reviewer in this disposable repository.
  const file=path.join(dir,'.git/publication-review',id);
  fs.renameSync(file+'.pending',file+'.approved');
  assert.notEqual(push('different').status,0);
  const range=run(process.execPath,[guard,'range',base,git('rev-parse','HEAD')]);
  assert.notEqual(range.status,0);
  commit('new content');
  assert.notEqual(push().status,0);
  const previous=git('rev-parse','HEAD~');
  const msg='refs/heads/main '+previous+' refs/heads/main '+base+'\n';
  const check=()=>run(process.execPath,[guard,'pre-push','origin',path.join(dir,'remote.git')],{input:msg});
  ok(check());assert.notEqual(check().status,0);
  const pending=JSON.parse(fs.readFileSync(file+'.pending'));
  fs.writeFileSync(file+'.approved',JSON.stringify({...pending,expires:0}));
  assert.notEqual(check().status,0);
});
