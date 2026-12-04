// Reads a viewing from the local demo JSON file (stages 1 to 5).
// In stage 6 a Supabase source with the same `fetchViewingRecord` shape
// replaces this file. Nothing outside /src/data needs to change.
// Checking variants of the demo: 'demo-closed' shows the closed page,
// 'demo-four' a small viewing of four works, 'demo-modern' (and
// 'demo-modernfour') the same in the modern room.
const DEMO_FILES = {
  demo: '/demo/viewing.json', 'demo-closed': '/demo/viewing.json', 'demo-four': '/demo/viewing.json',
  'demo-modern': '/demo/viewing.json', 'demo-modernfour': '/demo/viewing.json',
};

export async function fetchViewingRecord(token) {
  const file = DEMO_FILES[token];
  if (!file) return null;
  const res = await fetch(file, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`Could not load viewing (${res.status})`);
  const record = await res.json();
  if (token === 'demo-closed') record.viewing.closed_at = record.viewing.created_at;
  if (token === 'demo-four' || token === 'demo-modernfour') record.viewing_works = record.viewing_works.slice(0, 4);
  if (token.startsWith('demo-modern')) record.viewing.room_style = 'modern';
  return record;
}
