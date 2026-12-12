// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { create } from 'fontkit';
import { createDiagram } from '../dist/index.mjs';

const network = JSON.parse(await readFile(
  new URL('../../../examples/first-use/01-tiny/network.json', import.meta.url), 'utf8'
));
const data = await readFile(new URL('../assets/SourceSans3-Semibold.ttf', import.meta.url));
const bundledAlias = 'OTI Source Sans 3';
const cases = [
  ['default', {}, bundledAlias, false],
  ['name only', { style: { fontFamily: 'Traveller Screen' } }, bundledAlias, true],
  ['matching bytes', { font: { data, family: 'Source Sans 3' } }, 'Source Sans 3', false],
  ['mismatched bytes', { font: { data, family: 'Traveller Screen' } }, bundledAlias, true]
];

for (const [label, options, alias, mismatch] of cases) {
  test('embedded font identity - ' + label, async () => {
    const { svg, style, qa } = await createDiagram(network, options);
    const embedded = Buffer.from(svg.match(/data:font\/ttf;base64,([A-Za-z0-9+/=]+)/)[1], 'base64');
    const face = create(embedded);
    assert.deepEqual(embedded, data);
    assert.deepEqual(qa.embeddedFont, {
      family: face.getName('preferredFamily'),
      fullName: face.fullName,
      postscriptName: face.postscriptName,
      sha256: createHash('sha256').update(embedded).digest('hex'),
      cssFamily: alias
    });
    assert.equal(style.fontFamily, alias);
    assert.ok(svg.includes('font-family="\'' + alias + ' '));
    assert.ok(svg.includes("@font-face{font-family:'" + alias + ' '));
    assert.equal(qa.passed, true);
    assert.deepEqual(qa.issues, mismatch ? [{
      code: 'FONT_FAMILY_MISMATCH', severity: 'warning',
      targetId: network.id, requestedFamily: 'Traveller Screen'
    }] : []);
  });
}
