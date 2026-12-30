// Connects the game page to the engine running in worker.js. The page thinks it is talking to a
// server: its sockets, account requests and server lookups are all answered here.
(() => {
  'use strict';
  // Nothing here leads anywhere else: no pop-ups, no sign-in, and no page on another site.
  Object.defineProperty(window, 'open', { value: () => null });
  Object.defineProperty(navigator, 'credentials', { value: undefined });
  window.navigation?.addEventListener('navigate', (event) => {
    if (new URL(event.destination.url).origin !== location.origin && event.cancelable) event.preventDefault();
  });

  // Everything else is in the same folder as this file, wherever that is.
  window.__worldCdn = new URL('.', document.currentScript.src).href;
  const worker = new Worker(new URL('worker.js', window.__worldCdn));
  const sockets = new Map();
  const answers = new Map();
  let next = 1;

  class Socket {
    readyState = 0;
    constructor(url) {
      this.url = url;
      this.id = next++;
      sockets.set(this.id, this);
      worker.postMessage({ command: 'open', id: this.id,
        bytes: Uint8Array.of(new URL(url).pathname.endsWith('/world-latency') ? 1 : 0) });
      setTimeout(() => {
        if (this.readyState !== 0) return;
        this.readyState = 1;
        this.onopen?.({});
      });
    }
    send(data) {
      if (this.readyState !== 1) return;
      const bytes = new Uint8Array(data).slice(); // The game reuses its buffer straight away.
      worker.postMessage({ command: 'send', id: this.id, bytes }, [bytes.buffer]);
    }
    close() {
      if (this.readyState === 3) return;
      this.readyState = 3;
      sockets.delete(this.id);
      worker.postMessage({ command: 'close', id: this.id });
    }
  }

  function ask(message) {
    const id = next++;
    return new Promise((resolve) => {
      answers.set(id, resolve);
      worker.postMessage({ ...message, id });
    });
  }
  const answer = (id, value) => {
    answers.get(id)?.(value);
    answers.delete(id);
  };
  function notice(message) {
    let box = document.getElementById('offline-notice');
    if (!box) {
      box = document.createElement('div');
      box.id = 'offline-notice';
      box.setAttribute('role', 'alert');
      box.style.cssText = 'position:fixed;z-index:3;top:16px;left:50%;transform:translateX(-50%);max-width:80%;' +
        'padding:12px 18px;border-radius:6px;background:#a32020;color:#fff;font:700 16px Game,sans-serif';
      (document.body ?? document.documentElement).append(box);
    }
    box.textContent = message;
  }
  worker.onmessage = ({ data }) => {
    const socket = sockets.get(data.id);
    if (data.event === 'frame') socket?.onmessage?.({ data: data.bytes.buffer });
    else if (data.event === 'closed' && socket) {
      sockets.delete(data.id);
      socket.readyState = 3;
      socket.onclose?.({});
    } else if (data.event === 'response') {
      const text = new TextDecoder().decode(data.bytes);
      answer(data.id, new Response(text.slice(3), {
        status: Number(text.slice(0, 3)), headers: { 'Content-Type': 'application/json' } }));
    } else if (['saved', 'timing', 'exported', 'imported'].includes(data.event)) answer(data.id, data);
    else if (data.event === 'room') window.__offline.onState?.(new TextDecoder().decode(data.bytes));
    else if (data.event === 'unsaved') notice(`Your progress could not be saved: ${data.message}`);
    else if (data.event === 'failed') notice(data.message);
  };
  worker.onerror = (event) => notice(`The game engine could not start. ${event.message ?? ''}`);

  const pageFetch = window.fetch;
  window.fetch = function (input, options = {}) {
    const url = new URL(typeof input === 'object' && 'url' in input ? input.url : input, location.href);
    if (url.origin !== location.origin || !url.pathname.startsWith('/world/'))
      return pageFetch.call(this, input, options);
    const headers = new Headers(options.headers);
    return ask({ command: 'request', bytes: new TextEncoder().encode([
      options.method ?? 'GET', url.pathname + url.search, headers.get('authorization') ?? '',
      headers.get('content-type') ?? '', options.body ?? ''].join('\n')) });
  };

  // The same answers as tools/client/discovery.mjs, filled in when the site is built.
  const servers = {"/world/discovery/endpoint/latency/findEach/":{"servers":{"vultr-miami":{"id":"world-latency","ipv4":"127.0.0.1","ipv6":"::1"},"vultr-frankfurt":{"id":"world-latency","ipv4":"127.0.0.1","ipv6":"::1"},"vultr-tokyo":{"id":"world-latency","ipv4":"127.0.0.1","ipv6":"::1"}}},"/world/discovery/server/world-map-0":{"id":"world-map-0","ipv4":"127.0.0.1","ipv6":"::1"},"/world/discovery/server/world-map-0/":{"id":"world-map-0","ipv4":"127.0.0.1","ipv6":"::1"},"/world/discovery/endpoint/florrio-map-0-green/findEach/":{"servers":{"vultr-miami":{"id":"world-map-0","ipv4":"127.0.0.1","ipv6":"::1"},"vultr-frankfurt":{"id":"world-map-0","ipv4":"127.0.0.1","ipv6":"::1"},"vultr-tokyo":{"id":"world-map-0","ipv4":"127.0.0.1","ipv6":"::1"}}},"/world/discovery/endpoint/florrio-map-1-green/findEach/":{"servers":{}},"/world/discovery/endpoint/florrio-map-2-green/findEach/":{"servers":{}},"/world/discovery/endpoint/florrio-map-3-green/findEach/":{"servers":{}},"/world/discovery/endpoint/florrio-map-4-green/findEach/":{"servers":{}},"/world/discovery/endpoint/florrio-map-5-green/findEach/":{"servers":{}},"/world/discovery/endpoint/florrio-map-6-green/findEach/":{"servers":{}},"/world/discovery/endpoint/florrio-map-7-green/findEach/":{"servers":{}},"/world/discovery/endpoint/florrio-map-8-green/findEach/":{"servers":{}},"/world/discovery/endpoint/florrio-map-9-green/findEach/":{"servers":{}}};
  const lookup = (url) => {
    const { pathname } = new URL(url, location.href);
    return 'data:application/json,' + encodeURIComponent(JSON.stringify(servers[pathname] ?? { servers: {} }));
  };
  addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') worker.postMessage({ command: 'save' });
  });

  // A save file is one line of text, then the player's ID on its own line, then the database.
  const HEADER = 'florrio-world-save 1\n';
  async function exportSave() {
    const { bytes } = await ask({ command: 'export' });
    return new Blob([HEADER, localStorage.getItem('cp6_player_id'), '\n', bytes], { type: 'application/octet-stream' });
  }
  // Resolves to what is wrong with the file, or to nothing once the browser holds the new save.
  async function importSave(file) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const head = new TextDecoder().decode(bytes.subarray(0, HEADER.length + 65));
    if (!head.startsWith(HEADER) || !/^[0-9a-f]{64}\n$/.test(head.slice(HEADER.length)))
      return 'This is not a Florrio World save.';
    const { problem } = await ask({ command: 'import', bytes: bytes.slice(HEADER.length) });
    if (!problem) localStorage.setItem('cp6_player_id', head.slice(HEADER.length, -1));
    return problem;
  }

  // Makes a box of buttons and fields work on top of the game: what happens in it does not also steer the flower,
  // and the keys the game cancels everywhere (Tab, Enter, Space) do their usual work. Text fields need the class
  // "textInput" and no other, which is how the game tells that someone is typing.
  function keep(box) {
    for (const type of ['keydown', 'keyup', 'keypress', 'mousedown', 'mouseup', 'mousemove', 'pointerdown', 'pointerup',
      'pointermove', 'touchstart', 'touchmove', 'touchend', 'wheel', 'contextmenu'])
      box.addEventListener(type, (event) => event.stopPropagation(), { passive: true });
    // The flower follows the mouse, so while the mouse is on the box the game is told it is on the flower.
    box.addEventListener('mouseenter', () => document.getElementById('canvas')?.dispatchEvent(
      new MouseEvent('mousemove', { clientX: innerWidth / 2, clientY: innerHeight / 2, bubbles: true })));
    box.addEventListener('keydown', ({ key, target, shiftKey }) => {
      if (key === 'Tab') {
        const stops = [...box.querySelectorAll('button, input, select')].filter((one) => !one.disabled && one.offsetParent &&
          // One stop for each group of choices: the chosen one. The arrows go through the rest.
          (one.role !== 'radio' || one.ariaChecked === 'true'));
        stops.at((stops.indexOf(target) + (shiftKey ? -1 : 1)) % stops.length)?.focus();
      } else if ((key === 'Enter' && target.matches('button')) || (key === ' ' && target.matches('button, [type=checkbox]')))
        target.click();
    });
  }

  addEventListener('DOMContentLoaded', () => {
    document.body.insertAdjacentHTML('beforeend', `
      <style>
        #save-open, #save-panel button { font: 700 14px Game, sans-serif; color: #fff; border: 0; border-radius: 6px; cursor: pointer; }
        #save-open { position: fixed; z-index: 2; right: calc(12px + var(--sar)); bottom: calc(12px + var(--sab)); padding: 7px 12px; background: #0006; }
        #save-panel { width: min(340px, calc(100vw - 80px)); padding: 20px; border: 0; border-radius: 10px; background: #2b2b2b; color: #eee; font: 700 14px/1.5 Game, sans-serif; }
        #save-panel::backdrop { background: #0008; }
        #save-panel p { margin: 0 0 14px; }
        #save-panel button { display: block; width: 100%; margin-top: 8px; padding: 11px; background: #3f7fbf; }
        #save-panel #save-close { background: #555; }
        #save-panel :focus-visible, #save-open:focus-visible { outline: 3px solid #fff; }
        #save-result:empty { display: none; }
      </style>
      <button id="save-open" type="button">Save file</button>
      <dialog id="save-panel" aria-label="Save file">
        <p>Your progress is kept in this browser. Export a copy to keep it safe or to play somewhere else.</p>
        <p id="save-result" role="status"></p>
        <button id="save-export" type="button">Export save</button>
        <button id="save-import" type="button">Import save…</button>
        <button id="save-close" type="button">Close</button>
        <input id="save-file" type="file" hidden>
      </dialog>`);
    const [panel, result, file] = ['save-panel', 'save-result', 'save-file'].map((id) => document.getElementById(id));
    const click = (id, action) => { document.getElementById(id).onclick = action; };
    keep(panel);
    click('save-open', (event) => { event.currentTarget.blur(); result.textContent = ''; panel.showModal(); });
    click('save-close', () => panel.close());
    click('save-export', async () => {
      const link = document.createElement('a');
      link.href = URL.createObjectURL(await exportSave());
      link.download = `florrio-world-${new Date().toISOString().slice(0, 10)}.save`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 60000);
      result.textContent = 'Saved to your downloads.';
    });
    click('save-import', () => file.click());
    file.onchange = async () => {
      const [chosen] = file.files;
      file.value = '';
      if (!chosen || !confirm(`Replace your current game with "${chosen.name}"? Export it first if you want to keep it.`)) return;
      const problem = await importSave(chosen);
      if (problem) result.textContent = `${problem} Your current game was not changed.`;
      else location.reload();
    };
  });
  window.__offline = { Socket, lookup, keep, save: () => ask({ command: 'save' }), timing: () => ask({ command: 'timing' }) };
})();
