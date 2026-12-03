export const savedTripLimit = 100;
const tripColumns = `id, title, origin, destination, departure_date AS start,
  return_date AS end, cabin, travellers, amount_minor AS amountMinor, currency, saved_at AS savedAt`;

export async function listSavedTrips(db, ownerId) {
  const {results} = await db.prepare(`SELECT ${tripColumns} FROM saved_sample_flights
    WHERE owner_id = ? ORDER BY saved_at DESC, id LIMIT ?`).bind(ownerId,savedTripLimit).all();
  return results;
}

export async function saveTrip(db, ownerId, {query, offer, now}) {
  const route = [query.from.toLowerCase(),query.to.toLowerCase(),query.start,query.end ?? null,
    query.cabin,query.people,offer.id];
  const digest = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(route)));
  const fingerprint = Array.from(new Uint8Array(digest),byte => byte.toString(16).padStart(2,'0')).join('');
  await db.prepare(`INSERT INTO saved_sample_flights
    (id, owner_id, fingerprint, title, origin, destination, departure_date,
     return_date, cabin, travellers, amount_minor, currency, saved_at)
    SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
    WHERE (SELECT count(*) FROM saved_sample_flights WHERE owner_id = ?) < ?
    ON CONFLICT(owner_id, fingerprint) DO NOTHING`).bind(
      crypto.randomUUID(),ownerId,fingerprint,offer.title,query.from,query.to,query.start,
      query.end ?? null,query.cabin,Number(query.people),offer.amount * 100,offer.currency,
      new Date(now).toISOString(),ownerId,savedTripLimit
    ).run();
  return db.prepare(`SELECT ${tripColumns} FROM saved_sample_flights
    WHERE owner_id = ? AND fingerprint = ?`).bind(ownerId,fingerprint).first();
}

export async function removeSavedTrip(db, ownerId, id) {
  await db.prepare('DELETE FROM saved_sample_flights WHERE id = ? AND owner_id = ?').bind(id,ownerId).run();
}
