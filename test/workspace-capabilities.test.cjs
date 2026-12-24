const { test } = require('node:test');
const assert = require('node:assert/strict');
const load = require('../workspace-capabilities');

const response = data => async url => {
  assert.equal(url, 'https://fixture.invalid/api/workspace/capabilities');
  return {ok: true, json: async () => data};
};
const base = 'https://fixture.invalid';
const payload = {
  version: 1, mode: 'test', analysis: true, reports: true, texter: true, credits: 'simulated',
  processing: {analysis: true, reports: true, texter: true}
};

test('test buttons require an explicit test client and simulated-credit capability', async () => {
  assert.equal((await load(base, undefined, response(payload))).texter, false);
  const result = await load(base, 'test', response(payload));
  assert.equal(result.mode, "test");
  assert.equal(result.processing.texter, true);
  const withoutCredits = await load(base, 'test', response({...payload, credits: 'unavailable'}));
  assert.equal(withoutCredits.texter, true);
  assert.equal(withoutCredits.processing.texter, false);
});

test('production mounts advertised saved-work interfaces with processing blocked', async () => {
  const result = await load(base, undefined, response({...payload, mode: 'production'}));
  assert.equal(result.mode, "production");
  assert.equal(result.texter, true);
  assert.deepEqual(result.processing, {analysis: false, reports: false, texter: false});
});

test('a downlevel or offline backend leaves the existing workspace available', async () => {
  assert.equal((await load(base, undefined, async () => { throw Error('offline'); })).reports, false);
  assert.equal((await load(base, undefined, response({...payload, mode: 'production', version: 2}))).analysis, false);
  assert.equal((await load(base,undefined,response(payload))).mode,null);
});
