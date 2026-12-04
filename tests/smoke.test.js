import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';

describe('Smoke', () => {
  test('GET /health returns ok', async () => {
    const server = createApp({}).listen(0);
    const { port } = server.address();
    const response = await fetch(`http://127.0.0.1:${port}/health`);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { status: 'ok' });
    server.close();
  });
});
