import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { Readable } from 'node:stream';

await import('./scripts/build.mjs');
const {default:worker} = await import('./dist/server/index.js');
const env = {TRAVENTIX_QUOTE_SECRET:process.env.TRAVENTIX_QUOTE_SECRET || randomBytes(32).toString('hex')};
const origin = 'http://127.0.0.1:4173';

createServer(async (incoming, outgoing) => {
  try {
    const hasBody = !['GET','HEAD'].includes(incoming.method);
    const request = new Request(origin + incoming.url, {
      method:incoming.method,
      headers:incoming.headers,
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
