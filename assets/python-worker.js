/* WAMEED Python runner (Pyodide in a Web Worker).
   S79: a failed init() no longer poisons the worker — `ready` is reset
   so the next run retries loading instead of failing until page reload.
   Empty stdin now yields null immediately (EOF) instead of one "\n". */
let py = null;
let ready = null;

async function init() {
  importScripts("https://cdn.jsdelivr.net/pyodide/v0.26.4/full/pyodide.js");
  py = await loadPyodide({
    indexURL: "https://cdn.jsdelivr.net/pyodide/v0.26.4/full/",
  });
}

function ensureReady() {
  if (!ready) {
    ready = init().catch((err) => {
      ready = null; // allow retry on the next run
      py = null;
      throw err;
    });
  }
  return ready;
}

self.onmessage = async (e) => {
  const { code, stdin } = e.data;
  try {
    await ensureReady();
    let out = "";
    py.setStdout({ batched: (s) => (out += s + "\n") });
    py.setStderr({ batched: (s) => (out += s + "\n") });
    const text = stdin == null ? "" : String(stdin);
    const lines = text === "" ? [] : text.split("\n");
    let i = 0;
    py.setStdin({
      stdin: () => (i < lines.length ? lines[i++] + "\n" : null),
    });
    await py.runPythonAsync(code);
    self.postMessage({ ok: true, output: out || "(لا ناتج)" });
  } catch (err) {
    self.postMessage({
      ok: false,
      loadError: !py,
      error: String((err && err.message) || err),
    });
  }
};
