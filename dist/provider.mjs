// UI-facing contract. A production implementation talks to a same-origin gateway.
const catalogue = {
  flights:[['Early departure', 'Nonstop · Cabin baggage included', 4590],['Afternoon departure','One stop · Cabin baggage included',5390],['Evening departure','Nonstop · Checked baggage included',6190]],
  hotels:[['Boutique stay','Breakfast included · Standard room',3200],['City retreat','Flexible cancellation · Deluxe room',4690],['Premium resort','Pool access · Garden-view room',7550]],
  buses:[['AC Seater','Standard seating',790],['AC Sleeper','Single berth',1190],['Premium Coach','Reclining seat',1450]],
  cabs:[['Compact sedan','Up to 4 passengers',2450,4],['Comfort SUV','Up to 6 passengers',3650,6]],
  visa:[['Document review','Sample document review service',990],['Application assistance','Sample assisted application service',2490]],
  holidays:[['Essential escape','Accommodation and airport transfers',18900],['Signature escape','Accommodation, transfers and a guided tour',26400]]
};
const units = {flights:'per traveller', hotels:'per room / night', buses:'per passenger', cabs:'per vehicle', visa:'sample service fee', holidays:'per traveller'};

export const demoProvider = {
  async search(query) {
    return catalogue[query.service].flatMap(([title, summary, amount, capacity], index) => {
      if (capacity && Number(query.people) > capacity) return [];
      return [{id:query.service + '-' + index, title, summary, amount, currency:'INR', unit:units[query.service], demo:true}];
    });
  }
};

// This route belongs to your application. It is intentionally independent of Flyshop URLs.
export function createGatewayProvider({ endpoint = '/api/travel/search', request = fetch } = {}) {
  return {
    async search(query, { signal } = {}) {
      const response = await request(endpoint, {
        method:'POST', headers:{'Content-Type':'application/json'}, credentials:'same-origin',
        body:JSON.stringify(query), signal
      });
      if (!response.ok) throw new Error('Travel search is temporarily unavailable.');
      const payload = await response.json();
      if (!Array.isArray(payload.offers) || !payload.offers.every(offer =>
        offer && typeof offer.id === 'string' && typeof offer.title === 'string' &&
        typeof offer.summary === 'string' && typeof offer.unit === 'string' &&
        Number.isFinite(offer.amount) && offer.amount >= 0 && offer.currency === 'INR'
      )) throw new Error('The travel gateway returned invalid offers.');
      return payload.offers;
    }
  };
}
