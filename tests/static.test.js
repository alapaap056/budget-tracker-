import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';

test('static pages are served', async () => {
  const server = createApp({}).listen(0);
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    const dashboard = await fetch(`${base}/`);
    assert.equal(dashboard.status, 200);
    assert.match(dashboard.headers.get('content-type'), /text\/html/);
    assert.match(await dashboard.text(), /Dashboard/);

    for (const page of ['/transactions.html', '/categories.html', '/css/styles.css', '/js/theme.js', '/js/dashboard.js']) {
      const response = await fetch(base + page);
      assert.equal(response.status, 200, `${page} should be served`);
    }
  } finally {
    server.close();
  }
});
