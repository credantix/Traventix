import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { Readable } from 'node:stream';
import { openLocalTripStore } from './server/local-d1.mjs';

await import('./scripts/build.mjs');
const {default:worker} = await import('./dist/server/index.js');
const env = {TRAVENTIX_QUOTE_SECRET:process.env.TRAVENTIX_QUOTE_SECRET || randomBytes(32).toString('hex')};
const localAccount = process.env.TRAVENTIX_PREVIEW_ACCOUNT === '1';
if (localAccount) env.DB = openLocalTripStore('.traventix-preview.sqlite');
const origin = 'http://127.0.0.1:4173';

createServer(async (incoming, outgoing) => {
  try {
    const hasBody = !['GET','HEAD'].includes(incoming.method);
    const headers = new Headers(incoming.headers);
    headers.delete('oai-authenticated-user-id');
    if (localAccount) headers.set('oai-authenticated-user-id','local-preview');
    const request = new Request(origin + incoming.url, {
      method:incoming.method,
      headers,
      ...(hasBody ? {body:Readable.toWeb(incoming),duplex:'half'} : {})
    });
    const response = await worker.fetch(request, env);
    outgoing.writeHead(response.status,Object.fromEntries(response.headers));
    if (response.body) Readable.fromWeb(response.body).pipe(outgoing);
    else outgoing.end();
  } catch {
    if (!outgoing.headersSent) outgoing.writeHead(500);
    outgoing.end();
  }
}).listen(4173,'127.0.0.1',() => console.log(origin));
