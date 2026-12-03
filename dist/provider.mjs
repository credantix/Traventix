// UI-facing contract. A production implementation talks to a same-origin gateway.
const catalogue = {
  hotels:[['Boutique stay','Breakfast included · Standard room',3200],['City retreat','Flexible cancellation · Deluxe room',4690],['Premium resort','Pool access · Garden-view room',7550]],
  buses:[['AC Seater','Standard seating',790],['AC Sleeper','Single berth',1190],['Premium Coach','Reclining seat',1450]],
  cabs:[['Compact sedan','Up to 4 passengers',2450,4],['Comfort SUV','Up to 6 passengers',3650,6]],
  visa:[['Document review','Sample document review service',990],['Application assistance','Sample assisted application service',2490]],
  holidays:[['Essential escape','Accommodation and airport transfers',18900],['Signature escape','Accommodation, transfers and a guided tour',26400]]
};
const units = {hotels:'per room / night', buses:'per passenger', cabs:'per vehicle', visa:'sample service fee', holidays:'per traveller'};

export const demoProvider = {
  async search(query) {
    return catalogue[query.service].flatMap(([title, summary, amount, capacity], index) => {
      if (capacity && Number(query.people) > capacity) return [];
      return [{id:query.service + '-' + index, title, summary, amount, currency:'INR', unit:units[query.service], demo:true}];
    });
  }
};

// The gateway belongs to Traventix. Supplier endpoints stay on the server.
export function createGatewayProvider({request = fetch} = {}) {
  async function post(path, data, signal) {
    const response = await request(path, {
      method:'POST', headers:{'Content-Type':'application/json'}, credentials:'same-origin',
      body:JSON.stringify(data), signal
    });
    const payload = await response.json().catch(() => null);
    if (!response.ok) throw new Error(payload?.error?.message ?? 'Flight search is temporarily unavailable.');
    return payload;
  }

  function validOffer(offer) {
    return offer && ['id','title','summary','unit','quote'].every(key => typeof offer[key] === 'string' && offer[key]) &&
      offer.demo === true && Number.isSafeInteger(offer.amount) && offer.amount >= 0 && offer.currency === 'INR' &&
      Number.isFinite(Date.parse(offer.expiresAt));
  }

  return {
    async search(query, {signal} = {}) {
      const data = await post('/api/v1/flights/search',query,signal);
      if (data?.mode !== 'demo' || !Array.isArray(data.offers) || !data.offers.every(validOffer)) {
        throw new Error('The travel gateway returned invalid offers.');
      }
      return data.offers;
    },
    async revalidate(quote) {
      const data = await post('/api/v1/flights/revalidate',{quote});
      if (!validOffer(data?.offer) || typeof data.priceChanged !== 'boolean') {
        throw new Error('The travel gateway returned an invalid quote.');
      }
      return data;
    }
  };
}
