import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
const types = {'index.html':'text/html; charset=utf-8','style.css':'text/css','app.mjs':'text/javascript','services.mjs':'text/javascript','provider.mjs':'text/javascript'};
createServer(async (request,response) => {
  const path = request.url.split('?')[0].slice(1) || 'index.html';
  if (!Object.hasOwn(types,path)) { response.writeHead(404).end(); return; }
  try {
    const content = await readFile(new URL('./dist/' + path,import.meta.url));
    response.writeHead(200,{'Content-Type':types[path]}).end(content);
  } catch {
    response.writeHead(500).end();
  }
}).listen(4173,'127.0.0.1',() => console.log('http://127.0.0.1:4173'));
