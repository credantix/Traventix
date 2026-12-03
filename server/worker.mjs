import { listSavedTrips, removeSavedTrip, saveTrip } from './trip-store.mjs';

const quoteLifetime = 5 * 60 * 1000;
const encoder = new TextEncoder();
const decoder = new TextDecoder();
const modes = new Set(['One-way', 'Round trip']);
const cabins = ['Economy', 'Premium economy', 'Business', 'First'];
const indianDay = new Intl.DateTimeFormat('en-CA', {year:'numeric', month:'2-digit', day:'2-digit', timeZone:'Asia/Kolkata'});
const sampleFlights = [
  {id:'demo-fare-1', title:'Early departure', summary:'Nonstop · Cabin baggage included', base:4590},
  {id:'demo-fare-2', title:'Afternoon departure', summary:'One stop · Cabin baggage included', base:5390},
  {id:'demo-fare-3', title:'Evening departure', summary:'Nonstop · Checked baggage included', base:6190}
];

export const demoFlightAdapter = {
  async search(query) {
    const factor = (query.end ? 2 : 1) * [1, 1.4, 2.5, 4][cabins.indexOf(query.cabin)];
    return sampleFlights.map(({base, ...offer}) => ({...offer, amount:Math.round(base * factor), currency:'INR', unit:'per traveller'}));
  }
};

class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    Object.assign(this, {status, code});
  }
}

function isDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value);
  return Number.isFinite(+date) && date.toISOString().slice(0, 10) === value;
}

function normaliseQuery(value, now) {
  const {service, mode, start, end, people, cabin} = value ?? {};
  const location = input => typeof input === 'string' ? input.trim().normalize('NFC') : '';
  const from = location(value?.from);
  const to = location(value?.to);
  if (service !== 'flights' || !modes.has(mode) || !cabins.includes(cabin) ||
      !(typeof people === 'string' || typeof people === 'number') || !/^[1-6]$/.test(String(people)) || !from || !to || from.length > 90 || to.length > 90) {
    throw new ApiError(400, 'INVALID_SEARCH', 'Enter a route, trip type, cabin and 1 to 6 travellers.');
  }
  const dateParts = Object.fromEntries(indianDay.formatToParts(now).map(({type, value}) => [type, value]));
  const today = [dateParts.year.padStart(4,'0'),dateParts.month.padStart(2,'0'),dateParts.day.padStart(2,'0')].join('-');
  if (from.toLowerCase() === to.toLowerCase() || !isDate(start) || start < today ||
      (mode === 'Round trip' ? !isDate(end) || end < start : end !== undefined)) {
    throw new ApiError(400, 'INVALID_SEARCH', 'Choose distinct locations and valid travel dates.');
  }
  return {service, from, to, mode, start, ...(end === undefined ? {} : {end}), people:String(people), cabin};
}

function base64url(bytes) {
  return btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
}

function decode64(value) {
  return Uint8Array.from(atob(value.replaceAll('-','+').replaceAll('_','/')), char => char.charCodeAt(0));
}

async function signingKey(secret) {
  if (typeof secret !== 'string' || secret.length < 32) {
    throw new ApiError(503, 'SEARCH_UNAVAILABLE', 'Flight search is temporarily unavailable.');
  }
  return crypto.subtle.importKey('raw', encoder.encode(secret), {name:'HMAC',hash:'SHA-256'}, false, ['sign','verify']);
}

async function issueQuote(key, query, offer, now) {
  const expiresAt = now + quoteLifetime;
  const data = base64url(encoder.encode(JSON.stringify({v:1, query, id:offer.id, amount:offer.amount, expiresAt})));
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(data));
  return {...offer, demo:true, expiresAt:new Date(expiresAt).toISOString(), quote:data + '.' + base64url(new Uint8Array(signature))};
}

async function readQuote(key, value) {
  if (typeof value !== 'string' || value.length > 3500 || !/^[\w-]+\.[\w-]+$/.test(value)) {
    throw new ApiError(400, 'INVALID_QUOTE', 'The sample quote is invalid. Search again.');
  }
  try {
    const [data, signature] = value.split('.');
    if (await crypto.subtle.verify('HMAC', key, decode64(signature), encoder.encode(data))) {
      const quote = JSON.parse(decoder.decode(decode64(data)));
      if (quote.v === 1 && Number.isSafeInteger(quote.expiresAt) && typeof quote.id === 'string') return quote;
    }
  } catch {
    // Decode and verification failures use the same response.
  }
  throw new ApiError(400, 'INVALID_QUOTE', 'The sample quote is invalid. Search again.');
}

async function readJson(request) {
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    throw new ApiError(415, 'UNSUPPORTED_CONTENT', 'Send a JSON request.');
  }
  if (!request.body) throw new ApiError(400, 'INVALID_JSON', 'Send a JSON object.');
  let total = 0;
  let raw = '';
  const decoderForRequest = new TextDecoder('utf-8', {fatal:true});
  const reader = request.body.getReader();
  try {
    for (;;) {
      const {done, value} = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > 8192) {
        await reader.cancel();
        throw new ApiError(413, 'BODY_TOO_LARGE', 'The request is too large.');
      }
      raw += decoderForRequest.decode(value, {stream:true});
    }
    raw += decoderForRequest.decode();
    const result = JSON.parse(raw);
    if (!result || typeof result !== 'object' || Array.isArray(result)) throw new Error();
    return result;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(400, 'INVALID_JSON', 'Send a valid JSON object.');
  } finally {
    reader.releaseLock();
  }
}

function json(data, status = 200) {
  return Response.json(data, {status, headers:{'Cache-Control':'no-store', 'X-Content-Type-Options':'nosniff'}});
}

async function searchAdapter(adapter, query, timeoutMs) {
  const controller = new AbortController();
  let timer;
  try {
    const offers = await Promise.race([
      Promise.resolve().then(() => adapter.search(query, {signal:controller.signal})),
      new Promise((_, reject) => {
        timer = setTimeout(() => {
          reject(new ApiError(504, 'PROVIDER_TIMEOUT', 'Flight search timed out. Try again.'));
          controller.abort();
        }, timeoutMs);
      })
    ]);
    if (!Array.isArray(offers) || offers.length > 50 || offers.some(offer =>
      !offer || !['id','title','summary','unit'].every(key => typeof offer[key] === 'string' && offer[key]) ||
      !Number.isSafeInteger(offer.amount) || offer.amount < 0 || offer.amount > Math.floor(Number.MAX_SAFE_INTEGER / 100) || offer.currency !== 'INR'
    ) || new Set(offers.map(offer => offer.id)).size !== offers.length) {
      throw new ApiError(502, 'INVALID_PROVIDER_RESPONSE', 'The provider returned invalid results. Try again.');
    }
    return offers;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(502, 'PROVIDER_UNAVAILABLE', 'The flight provider is temporarily unavailable.');
  } finally {
    clearTimeout(timer);
  }
}

const searchPaths = new Set(['/api/v1/flights/search', '/api/travel/search']);
const revalidatePath = '/api/v1/flights/revalidate';
const tripsPath = '/api/v1/trips';
const tripItem = /^\/api\/v1\/trips\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})$/;

function tripOwner(request, env) {
  const owner = request.headers.get('oai-authenticated-user-id');
  if (!owner) throw new ApiError(401, 'SIGN_IN_REQUIRED', 'Sign in to save flights to your account.');
  if (!env.DB) throw new ApiError(503, 'TRIP_STORE_UNAVAILABLE', 'Saved flights are temporarily unavailable.');
  return owner;
}

export function createWorker(assets = {}, {adapter = demoFlightAdapter, clock = Date.now, timeoutMs = 3000} = {}) {
  return {
    async fetch(request, env = {}) {
      const {pathname, origin} = new URL(request.url);
      if (!pathname.startsWith('/api/')) {
        const asset = Object.hasOwn(assets, pathname) && assets[pathname];
        if (!asset || !['GET','HEAD'].includes(request.method)) return new Response(null, {status:404});
        return new Response(request.method === 'HEAD' ? null : asset.body, {
          headers:{'Content-Type':asset.type, 'Cache-Control':'no-cache', 'X-Content-Type-Options':'nosniff'}
        });
      }
      const requestId = crypto.randomUUID();
      let allow = 'POST';
      try {
        const item = tripItem.exec(pathname);
        const collection = pathname === tripsPath;
        if (!collection && !item && !searchPaths.has(pathname) && pathname !== revalidatePath) {
          throw new ApiError(404, 'NOT_FOUND', 'API route not found.');
        }
        const requestOrigin = request.headers.get('origin');
        if (requestOrigin && requestOrigin !== origin) throw new ApiError(403, 'ORIGIN_NOT_ALLOWED', 'Use the Traventix site.');
        if (collection || item) {
          allow = collection ? 'GET, POST' : 'DELETE';
          if (!allow.split(', ').includes(request.method)) {
            throw new ApiError(405, 'METHOD_NOT_ALLOWED', 'This method is not supported for saved trips.');
          }
          const owner = tripOwner(request, env);
          if (request.method === 'GET') return json({trips:await listSavedTrips(env.DB, owner)});
          if (item) {
            await removeSavedTrip(env.DB, owner, item[1]);
            return new Response(null, {status:204, headers:{'Cache-Control':'no-store'}});
          }
          const {quote} = await readJson(request);
          const key = await signingKey(env.TRAVENTIX_QUOTE_SECRET);
          const current = await readQuote(key,quote);
          if (clock() >= current.expiresAt) throw new ApiError(409, 'QUOTE_EXPIRED', 'Recheck the sample quote before saving.');
          const query = normaliseQuery(current.query,clock());
          const offers = await searchAdapter(adapter,query,timeoutMs);
          const offer = offers.find(match => match.id === current.id);
          if (!offer || offer.amount !== current.amount || clock() >= current.expiresAt) {
            throw new ApiError(409, 'QUOTE_CHANGED', 'Recheck the sample quote before saving.');
          }
          const trip = await saveTrip(env.DB, owner, {query,offer,now:clock()});
          if (!trip) throw new ApiError(409, 'TRIP_LIMIT', 'Remove a saved flight before adding another.');
          return json({trip});
        }
        if (request.method !== 'POST') throw new ApiError(405, 'METHOD_NOT_ALLOWED', 'Use POST for this route.');

        const body = await readJson(request);
        const now = clock();
        if (pathname === revalidatePath) {
          const key = await signingKey(env.TRAVENTIX_QUOTE_SECRET);
          const current = await readQuote(key, body.quote);
          if (now >= current.expiresAt + 30 * 60 * 1000) {
            throw new ApiError(409, 'QUOTE_EXPIRED', 'This sample quote has expired. Search again.');
          }
          const query = normaliseQuery(current.query, now);
          const offers = await searchAdapter(adapter, query, timeoutMs);
          const match = offers.find(offer => offer.id === current.id);
          if (!match) throw new ApiError(409, 'QUOTE_UNAVAILABLE', 'This sample offer is no longer available.');
          return json({offer:await issueQuote(key, query, match, clock()), priceChanged:match.amount !== current.amount, wasExpired:now >= current.expiresAt});
        }
        const query = normaliseQuery(body, now);
        const key = await signingKey(env.TRAVENTIX_QUOTE_SECRET);
        const offers = await searchAdapter(adapter, query, timeoutMs);
        const quotedAt = clock();
        return json({mode:'demo', offers:await Promise.all(offers.map(offer => issueQuote(key, query, offer, quotedAt)))});
      } catch (error) {
        if (error instanceof ApiError) {
          const response = json({error:{code:error.code, message:error.message}, requestId}, error.status);
          if (error.status === 405) response.headers.set('Allow',allow);
          return response;
        }
        console.error('Unexpected travel API failure', requestId);
        return json({error:{code:'INTERNAL_ERROR',message:'Flight search is temporarily unavailable.'}, requestId}, 500);
      }
    }
  };
}
