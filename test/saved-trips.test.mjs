import assert from 'node:assert/strict';
import test from 'node:test';
import { createWorker } from '../server/worker.mjs';
import { openLocalTripStore } from '../server/local-d1.mjs';

const origin = 'https://traventix.example';
const query = {service:'flights',mode:'One-way',from:'Delhi',to:'Goa',start:'2027-02-08',people:'2',cabin:'Economy'};
const path = '/api/v1/trips';

function harness(t) {
  let now = Date.parse('2027-02-01T00:00Z');
  const db = openLocalTripStore();
  t.after(() => db.close());
  const env = {DB:db, TRAVENTIX_QUOTE_SECRET:'local-test-secret-not-a-deployment-key'};
  const worker = createWorker({}, {clock:() => now});
  const request = (url, method, owner, body, requestOrigin=origin) => worker.fetch(new Request(origin + url,{
    method,
    headers:{origin:requestOrigin,...(owner ? {'oai-authenticated-user-id':owner} : {}),...(body ? {'Content-Type':'application/json'} : {})},
    ...(body ? {body:JSON.stringify(body)} : {})
  }),env);
  async function quote() {
    const result = await request('/api/v1/flights/search','POST',null,query);
    assert.equal(result.status,200);
    return (await result.json()).offers[0].quote;
  }
  return {request, quote, advance:delta => {now += delta;}};
}

test('saves a verified sample flight once and isolates owners on read and delete',async t => {
  const {request,quote} = harness(t);
  const body = {quote:await quote()};
  const [first, second] = await Promise.all([
    request(path,'POST','owner-a',body),request(path,'POST','owner-a',body)
  ]);
  assert.equal(first.status,200);
  assert.equal(second.status,200);
  const {trip} = await first.json();
  assert.equal((await second.json()).trip.id,trip.id);
  assert.equal(trip.amountMinor,459_000);
  assert.equal(trip.origin,'Delhi');
  assert.ok(!('ownerId' in trip));
  assert.deepEqual((await (await request(path,'GET','owner-b')).json()).trips,[]);
  assert.equal((await request(path+'/'+trip.id,'DELETE','owner-b')).status,204);
  assert.equal((await (await request(path,'GET','owner-a')).json()).trips.length,1);
  assert.equal((await request(path+'/'+trip.id,'DELETE','owner-a')).status,204);
  assert.deepEqual((await (await request(path,'GET','owner-a')).json()).trips,[]);
});

test('requires identity and rejects expired quotes, invented offers and cross-origin writes',async t => {
  const {request,quote,advance} = harness(t);
  const signed = await quote();
  assert.equal((await request(path,'GET',null)).status,401);
  assert.equal((await request(path,'POST',null,{quote:signed})).status,401);
  assert.equal((await request(path,'POST','owner-a',{quote:signed},'https://unrelated.example')).status,403);
  assert.equal((await request(path,'POST','owner-a',{quote:'not-a-real.quote'})).status,400);
  advance(300_000);
  assert.equal((await request(path,'POST','owner-a',{quote:signed})).status,409);
  assert.deepEqual((await (await request(path,'GET','owner-a')).json()).trips,[]);
});
