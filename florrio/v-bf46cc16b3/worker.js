// Runs the whole game world in the background, so drawing and simulating don't slow each other.
// engine.js supplies createEngine(emit), which resolves to { command(kind, id, bytes) }.
'use strict';
importScripts('engine.js');

const START = 0, OPEN = 1, RECEIVE = 2, CLOSE = 3, REQUEST = 4, STEP = 5, SAVE = 6, CHECK = 7;
const EVENTS = ['started', 'frame', 'closed', 'response', 'saved', 'failed', 'room'];
const SAVE_EVERY = 3000;
const BACKUPS = 3; // How many of the automatic copies to keep.
const MAXIMUM_LAG = 250; // After a stall, carry on from now instead of racing to catch up.

let engine, store, stepMs, saving, current, running = false;
const checks = new Map(); // Imports waiting for the engine to look at them.
const early = []; // Messages that arrive while the engine is still loading.
const timing = { steps: 0, busy: 0, slowest: 0, late: 0, since: performance.now() };

const request = (value) => new Promise((resolve, reject) => {
  value.onsuccess = () => resolve(value.result);
  value.onerror = () => reject(value.error);
});
async function openStore() {
  const opening = indexedDB.open('florrio-offline', 1);
  opening.onupgradeneeded = () => opening.result.createObjectStore('saves');
  const database = await request(opening);
  const table = (mode) => database.transaction('saves', mode).objectStore('saves');
  const change = (edit) => new Promise((resolve, reject) => {
    // One change either finishes or leaves what was there untouched.
    const writing = table('readwrite');
    edit(writing);
    writing.transaction.oncomplete = resolve;
    writing.transaction.onabort = () => reject(writing.transaction.error);
  });
  const backups = async () => (await request(table('readonly').getAllKeys())).filter((key) => key.startsWith('backup-')).sort();
  return {
    read: (key = 'world') => request(table('readonly').get(key)),
    write: (bytes) => change((saves) => saves.put(bytes, 'world')),
    clear: () => change((saves) => saves.delete('world')),
    backups,
    async backup(bytes) {
      const old = (await backups()).slice(0, 1 - BACKUPS);
      await change((saves) => {
        saves.put(bytes, `backup-${new Date().toISOString()}`);
        for (const key of old) saves.delete(key);
      });
    },
  };
}

const fail = (error) => {
  running = false;
  postMessage({ event: 'failed', message: String(error?.message ?? error) });
};
let started;
function emit(event, id, bytes) {
  const name = EVENTS[event];
  if (name === 'started') {
    stepMs = Number(new TextDecoder().decode(bytes));
    started();
  } else if (name === 'saved') {
    const finish = saving;
    saving = undefined;
    if (!bytes.length) return finish();
    current = bytes;
    store.write(bytes).then(finish, (error) => {
      postMessage({ event: 'unsaved', message: String(error?.message ?? error) });
      finish();
    });
  } else if (checks.has(id)) {
    const problem = new TextDecoder().decode(bytes);
    checks.get(id)(problem);
    checks.delete(id);
  } else if (name === 'failed') {
    fail(new TextDecoder().decode(bytes));
  } else {
    postMessage({ event: name, id, bytes }, [bytes.buffer]);
  }
}
let lastSave = Promise.resolve();
function save() {
  if (!running || saving) return lastSave;
  lastSave = new Promise((resolve) => { saving = resolve; });
  engine.command(SAVE, 0);
  return lastSave;
}

// Ends this copy of the game only once a sound save has been written in full.
// The one it replaces, which belongs to `player`, becomes a backup.
async function replace(id, bytes, player) {
  const problem = await new Promise((resolve) => {
    checks.set(id, resolve);
    engine.command(CHECK, id, bytes);
  });
  if (problem) return problem;
  await backup(player);
  await lastSave; // Nothing may write the old world over the new one.
  running = false;
  try {
    await store.write(bytes.slice(bytes.indexOf(10) + 1));
  } catch (error) {
    running = true;
    deadline = performance.now();
    loop();
    return `The browser could not store it (${error?.message ?? error}).`;
  }
}

// Puts a copy of the game as it is now beside it: "player ID\n" and then the save, like an import.
async function backup(player) {
  await save();
  const head = new TextEncoder().encode(`${player}\n`);
  const bytes = new Uint8Array(head.length + current.length);
  bytes.set(head);
  bytes.set(current, head.length);
  await store.backup(bytes);
}
async function restore(id, name, now) {
  const bytes = await store.read(name);
  if (!bytes) return { problem: 'This backup is no longer there.' };
  const problem = await replace(id, bytes, now);
  return { problem, player: new TextDecoder().decode(bytes.subarray(0, bytes.indexOf(10))) };
}
async function reset(player) {
  await backup(player);
  await lastSave;
  running = false;
  await store.clear();
}

let deadline;
let load = 0; // The part of its time that the world has needed lately; from 1 on it cannot keep up.
function loop() {
  if (!running) return;
  const begin = performance.now();
  timing.late = Math.max(timing.late, begin - deadline);
  engine.command(STEP, 0);
  const now = performance.now();
  timing.steps++;
  timing.busy += now - begin;
  timing.slowest = Math.max(timing.slowest, now - begin);
  load += ((now - begin) / stepMs - load) / 15;
  deadline += stepMs;
  if (now - deadline > MAXIMUM_LAG) deadline = now;
  setTimeout(loop, Math.max(0, deadline - now));
}

function handle({ command, id, bytes, name, player }) {
  if (command === 'open') engine.command(OPEN, id, bytes);
  else if (command === 'send') engine.command(RECEIVE, id, bytes);
  else if (command === 'close') engine.command(CLOSE, id);
  else if (command === 'request') engine.command(REQUEST, id, bytes);
  else if (command === 'save') save().then(() => postMessage({ event: 'saved', id }));
  else if (command === 'export') save().then(() => postMessage({ event: 'exported', id, bytes: current }));
  else if (['import', 'backup', 'backups', 'restore', 'reset'].includes(command)) {
    ({ import: async () => ({ problem: await replace(id, bytes, player) }), backup: () => backup(player),
      backups: async () => ({ names: await store.backups() }), restore: () => restore(id, name, player),
      reset: () => reset(player) })[command]()
      .catch((error) => ({ problem: `The browser could not do it (${error?.message ?? error}).` }))
      .then((result) => postMessage({ event: 'finished', id, ...result }));
  } else if (command === 'load') {
    postMessage({ event: 'finished', id, load });
  } else if (command === 'timing') {
    const now = performance.now();
    postMessage({ event: 'timing', id, stepMs, memory: engine.memory(), ...timing, elapsed: now - timing.since });
    Object.assign(timing, { steps: 0, busy: 0, slowest: 0, late: 0, since: now });
  }
}
onmessage = ({ data }) => (running ? handle(data) : early.push(data));

async function main() {
  store = await openStore();
  const [bytes, loaded] = await Promise.all([store.read(), createEngine(emit)]);
  engine = loaded;
  await new Promise((resolve) => {
    started = resolve;
    engine.command(START, 0, bytes ?? new Uint8Array());
  });
  current = bytes;
  running = true;
  early.splice(0).forEach(handle);
  setInterval(save, SAVE_EVERY);
  deadline = performance.now();
  loop();
}
// Two copies of the world would overwrite each other's save. A page being reloaded lets go of its
// lock within moments, so wait a little before deciding that another tab has the game open.
navigator.locks.request('florrio-offline', { signal: AbortSignal.timeout(4000) }, async () => {
  try {
    await main();
  } catch (error) {
    fail(error);
  }
  await new Promise(() => {});
}).catch(() => fail('The game is already open in another tab. Close that tab, then reload this one.'));
