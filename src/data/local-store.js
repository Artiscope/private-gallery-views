// Things kept on the visitor's own device until the database arrives in
// stage 6: their shortlist and any call request. Browser storage can be
// switched off or cleared, so every read and write is guarded and the site
// carries on without it.
const key = (token, name) => `private-view:${token}:${name}`;

function read(token, name, fallback) {
  try {
    const raw = localStorage.getItem(key(token, name));
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function write(token, name, value) {
  try {
    localStorage.setItem(key(token, name), JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

// In-memory copy so the shortlist still works this visit if storage is off.
const memory = new Map();

export function readShortlist(token) {
  if (!memory.has(token)) memory.set(token, read(token, 'shortlist', []));
  return [...memory.get(token)];
}

export function writeShortlist(token, ids) {
  memory.set(token, [...ids]);
  write(token, 'shortlist', ids);
}

export function storeCallRequest(token, request) {
  const list = read(token, 'call-requests', []);
  list.push({ ...request, created_at: new Date().toISOString() });
  write(token, 'call-requests', list);
}
