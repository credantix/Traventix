import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';

export function openLocalTripStore(path = ':memory:') {
  const sqlite = new DatabaseSync(path);
  const applied = sqlite.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'saved_sample_flights'").get();
  if (!applied) {
    const migration = readFileSync(new URL('../drizzle/0000_saved_sample_flights.sql', import.meta.url),'utf8');
    sqlite.exec('BEGIN;\n' + migration + '\nCOMMIT;');
  }
  return {
    prepare(query) {
      const statement = sqlite.prepare(query);
      return {bind:(...values) => ({
        async all() { return {results:statement.all(...values)}; },
        async first() { return statement.get(...values) ?? null; },
        async run() { return statement.run(...values); }
      })};
    },
    close() { sqlite.close(); }
  };
}
