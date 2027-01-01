import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import { pathToFileURL } from 'node:url';

// Exercise the optimizer that Astro resolves, including its selector adapter.
const fromAstro = createRequire(createRequire(import.meta.url).resolve('astro'));
const { optimize } = await import(pathToFileURL(fromAstro.resolve('svgo')));

const fixture = '<svg><g id="icon"><path class="keep" fill="red"/><path class="accent" fill="blue"/></g><path class="accent" fill="green"/></svg>';
for (const selector of ['#icon > path.accent', 'g path[fill="blue"]', '.keep + path', 'g > path:nth-child(2)', 'g path:not(.keep)']) {
  test(`only the intended path changes for ${selector}`, () => {
    const { data } = optimize(fixture, {
      plugins: [{ name: 'removeAttributesBySelector', params: { selector, attributes: 'fill' } }],
    });
    assert.equal(data, fixture.replace(' fill="blue"', ''));
  });
}

test('a selector with no matches leaves the SVG unchanged', () => {
  const { data } = optimize(fixture, {
    plugins: [{ name: 'removeAttributesBySelector', params: { selector: '.missing', attributes: 'fill' } }],
  });
  assert.equal(data, fixture);
});

for (const file of ['favicon.svg', 'logo.svg']) {
  test(`${file} retains its viewBox and drawable content`, () => {
    const input = readFileSync(new URL(`./public/${file}`, import.meta.url), 'utf8');
    const { data } = optimize(input);
    const viewBox = /viewBox="([^"]+)"/.exec(input)?.[1];
    assert.ok(viewBox);
    assert.equal(/viewBox="([^"]+)"/.exec(data)?.[1], viewBox);
    assert.match(data, /<(?:path|rect|circle|polygon|use)\b/);
  });
}
