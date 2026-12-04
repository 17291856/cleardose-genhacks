import test from 'node:test';
import assert from 'node:assert/strict';

import { createStaticServer } from '../server.mjs';

test('static server serves index.html, JS modules, and blocks traversal', async () => {
  const server = createStaticServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    const htmlRes = await fetch(`${base}/`);
    assert.equal(htmlRes.status, 200);
    const html = await htmlRes.text();
    assert.ok(html.includes('ClearDose'));

    const jsRes = await fetch(`${base}/js/pharmacology.mjs`);
    assert.equal(jsRes.status, 200);
    assert.ok(jsRes.headers.get('content-type').includes('application/javascript'));

    const travRes = await fetch(`${base}/../package.json`);
    assert.ok(travRes.status === 403 || travRes.status === 404);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
