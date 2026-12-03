import assert from 'node:assert/strict';
import test from 'node:test';
import { buildTripPlan } from '../dist/planner.mjs';

test('reads a Dubai family trip and preserves the entered budget ceiling', () => {
  const plan = buildTripPlan('Plan a 4-day family trip to Dubai under ₹80,000.');
  assert.deepEqual([plan.destination,plan.days,plan.travellers,plan.budget],['Dubai',4,null,80_000]);
  assert.equal(plan.bookingDestination,'Dubai');
  assert.equal(plan.itinerary.length,4);
  assert.ok(plan.itinerary.some(day => /Dubai Creek/.test(day.description)));
  assert.match(plan.summary,/family time/);
});

test('reads beach getaway, traveller count and long weekends', () => {
  const plan = buildTripPlan('A 5-day beach getaway in Goa for 2');
  assert.deepEqual([plan.destination,plan.days,plan.travellers,plan.budget],['Goa',5,2,null]);
  assert.equal(buildTripPlan('A long weekend in Jaipur').days,3);
  assert.equal(buildTripPlan('A weekend in Jaipur').days,2);
  assert.equal(buildTripPlan('A day trip to Jaipur').itinerary.length,1);
  assert.equal(buildTripPlan('A weekend in Goa for 2.').travellers,2);
});

test('reads lakh notation, mixed traveller counts and explicit calendar ranges', () => {
  const plan = buildTripPlan('Dubai from 2027-02-21 to 2027-02-24 with 2 adults and 2 kids, budget 1.5 lakh');
  assert.deepEqual([plan.destination,plan.days,plan.travellers,plan.budget],['Dubai',4,4,150_000]);
  assert.equal(buildTripPlan('Kyoto from 12–16 December').days,5);
  assert.equal(buildTripPlan('A Kyoto break from 29 December to 3 January 2028').days,6);
  assert.equal(buildTripPlan('Beach holiday under 40k').budget,40_000);
  assert.equal(buildTripPlan('Goa for an overnight trip under $500').budget,null);
});

test('keeps unknown places and open destinations grounded in broad activities', () => {
  const plan = buildTripPlan('Trip to Kyoto from Goa for six days with 3 people and food');
  assert.deepEqual([plan.destination,plan.days,plan.travellers],['Kyoto',6,3]);
  assert.match(plan.summary,/food/);
  assert.doesNotMatch(plan.itinerary.map(day => day.description).join(' '),/Fontainhas|Hawa Mahal/);
  assert.equal(buildTripPlan('A 3-day trip for 2').destination,'Destination open');
  assert.equal(buildTripPlan('A 3-day trip for 2').bookingDestination,null);
});

test('validates missing, nonsensical and out-of-range requests', () => {
  for (const value of ['', '  ', null, 'hello']) assert.throws(() => buildTripPlan(value), /destination/i);
  assert.throws(() => buildTripPlan('Goa for 15 days'),/1 and 14/);
  assert.throws(() => buildTripPlan('Goa with 0 people'),/1 and 30/);
  assert.throws(() => buildTripPlan('Goa 2027-02-30 to 2027-03-04'),/valid range/);
  assert.throws(() => buildTripPlan('Goa 2027-02-24 to 2027-02-21'),/valid trip length/);
});
