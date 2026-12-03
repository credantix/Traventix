import assert from 'node:assert/strict';
import test from 'node:test';
import {createWorker, demoFlightAdapter} from '../server/worker.mjs';
import {createGatewayProvider} from '../dist/provider.mjs';

const origin = 'https://traventix.example';
const env = {TRAVENTIX_QUOTE_SECRET:'test-only-key-not-used-by-any-deployment'};
const start = Date.parse('2027-01-01T23:00:00Z');
const query = {service:'flights',mode:'One-way',from:'Delhi',to:'Goa',start:'2027-01-09',people:'2',cabin:'Economy'};
const searchPath = '/api/v1/flights/search';
const revalidatePath = '/api/v1/flights/revalidate';

function harness(options = {}) {
  let now = start;
  const worker = createWorker({}, {clock:() => now,...options});
  const request = (path, data) => worker.fetch(new Request(origin + path, {
    method:'POST',headers:{'Content-Type':'application/json',origin},body:JSON.stringify(data)
  }),env);
  return {request,advance:time => {now += time;},client:createGatewayProvider({
    request:(path, options) => worker.fetch(new Request(origin + path,options),env)
  })};
}

test('browser gateway searches and revalidates through the versioned API', async () => {
  const {client,advance} = harness();
  const offers = await client.search(query);
  assert.equal(offers.length,3);
  assert.equal(offers[0].demo,true);
  assert.equal(Date.parse(offers[0].expiresAt),start + 300_000);
  advance(300_001);
  const refreshed = await client.revalidate(offers[0].quote);
  assert.equal(refreshed.wasExpired,true);
  assert.equal(refreshed.priceChanged,false);
  assert.ok(Date.parse(refreshed.offer.expiresAt) > Date.parse(offers[0].expiresAt));
});

test('validates route, Indian departure date, cabin and round-trip combinations', async () => {
  const {request} = harness();
  for (const change of [{to:'Delhi'}, {from:' '.repeat(5)}, {start:'2027-01-01'}, {start:'2027-02-29'},
    {people:[]}, {people:'7'}, {cabin:'Other'}, {mode:'Round trip'}, {end:'2027-01-11'}]) {
    const response = await request(searchPath,{...query,...change});
    assert.equal(response.status,400);
    assert.equal((await response.json()).error.code,'INVALID_SEARCH');
  }
  const round = await request(searchPath,{...query,mode:'Round trip',end:'2027-01-11'});
  assert.equal(round.status,200);
  assert.equal((await round.json()).offers[0].amount,9180);
});

test('rejects tampered quotes and requires a fresh search past the revalidation window', async () => {
  const {request,advance} = harness();
  const {offers:[{quote}]} = await (await request(searchPath,query)).json();
  const replacement = quote.startsWith('e') ? 'f' : 'e';
  assert.equal((await request(revalidatePath,{quote:replacement + quote.slice(1)})).status,400);
  advance(35 * 60 * 1000);
  assert.equal((await request(revalidatePath,{quote})).status,409);
});

test('refresh reports a price change or a withdrawn offer', async () => {
  let offset = 0;
  const {request} = harness({adapter:{async search(q) {
    return offset < 0 ? [] : (await demoFlightAdapter.search(q)).map(o => ({...o,amount:o.amount + offset}));
  }}});
  const {offers:[{quote}]} = await (await request(searchPath,query)).json();
  offset = 100;
  const updated = await request(revalidatePath,{quote});
  assert.equal((await updated.json()).priceChanged,true);
  offset = -1;
  assert.equal((await request(revalidatePath,{quote})).status,409);
});

test('maps provider failures, invalid offers, and timeout into safe API errors', async () => {
  const cases = [
    [async () => {throw new Error('internal provider detail');},502,'PROVIDER_UNAVAILABLE'],
    [async () => [{amount:-1}],502,'INVALID_PROVIDER_RESPONSE'],
    [() => new Promise(() => {}),504,'PROVIDER_TIMEOUT']
  ];
  for (const [search, status, code] of cases) {
    const {request} = harness({adapter:{search},timeoutMs:20});
    const response = await request(searchPath,query);
    assert.equal(response.status,status);
    const body = await response.json();
    assert.equal(body.error.code,code);
    assert.doesNotMatch(body.error.message,/internal provider detail/);
    assert.ok(body.requestId);
  }
});

test('guards request format, size, cross-origin requests and missing signing key', async () => {
  const worker = createWorker({}, {clock:() => start});
  const request = (body, headers = {}, runtime = env) => worker.fetch(new Request(origin + searchPath,{
    method:'POST',body,headers
  }),runtime);
  assert.equal((await request('{')).status,415);
  const headers = {'Content-Type':'application/json'};
  assert.equal((await request('{',headers)).status,400);
  assert.equal((await request(JSON.stringify({data:'x'.repeat(9000)}),headers)).status,413);
  assert.equal((await request(JSON.stringify(query),{...headers,origin:'https://example.org'})).status,403);
  assert.equal((await request(JSON.stringify(query),headers,{})).status,503);
  const get = await worker.fetch(new Request(origin + searchPath),env);
  assert.equal(get.status,405);
  assert.equal(get.headers.get('allow'),'POST');
});
