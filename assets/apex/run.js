// Adds a Run button to every code block marked {: .run}. The engine loads on the first click.
(() => {
  const T = document.documentElement.lang === 'en'
    ? { colon: ': ', run: 'Run', loading: 'Loading the Apex engine…', running: 'Running…', none: 'Finished, nothing in the debug log.', line: 'line', slow: 'Stopped: the code ran for more than 10 seconds.', failed: 'The Apex engine could not start.', compile: 'Compile error', missing: 'Not supported by this engine yet', label: 'Apex code, editable' }
    : { colon: ' : ', run: 'Exécuter', loading: 'Chargement du moteur Apex…', running: 'Exécution…', none: 'Terminé, rien dans le journal de debug.', line: 'ligne', slow: 'Arrêté : le code tournait depuis plus de 10 secondes.', failed: "Le moteur Apex n'a pas pu démarrer.", compile: 'Erreur de compilation', missing: 'Pas encore pris en charge par ce moteur', label: 'Code Apex, modifiable' };
  const url = window.APEX_WORKER || new URL('worker.js', document.currentScript.src).href;
  let engine;

  const start = () => engine ??= new Promise((resolve, reject) => {
    const worker = new Worker(url);
    worker.onerror = () => { engine = undefined; reject(new Error(T.failed)); };
    worker.onmessage = () => resolve(worker);
  });

  const execute = (worker, source) => new Promise((resolve, reject) => {
    const timer = setTimeout(() => { worker.terminate(); engine = undefined; reject(new Error(T.slow)); }, 10000);
    worker.onmessage = ({ data }) => { clearTimeout(timer); data.error ? reject(new Error(data.error)) : resolve(data.result); };
    worker.postMessage(source);
  });

  const describe = (r) => {
    if (!r.compiled) return [T.compile + T.colon + r.compileProblem, true];
    const lines = r.debug.map((d) => d.message);
    if (r.exception) lines.push(`${r.exception.type}: ${r.exception.message} (${T.line} ${r.exception.line})`);
    if (r.notImplemented) lines.push(`${T.missing}${T.colon}${typeof r.notImplemented === 'string' ? r.notImplemented : r.notImplemented.message ?? JSON.stringify(r.notImplemented)}`);
    return [lines.join('\n') || T.none, Boolean(r.exception || r.notImplemented)];
  };

  for (const block of document.querySelectorAll('div.run')) {
    const code = block.querySelector('code');
    code.contentEditable = 'plaintext-only';
    code.spellcheck = false;
    code.setAttribute('role', 'textbox');
    code.setAttribute('aria-multiline', 'true');
    code.setAttribute('aria-label', T.label);
    const button = Object.assign(document.createElement('button'), { type: 'button', textContent: T.run, className: 'run-button' });
    const output = document.createElement('output');
    output.className = 'run-output';
    output.hidden = true;
    const show = (text, failed) => { output.hidden = false; output.textContent = text; output.classList.toggle('failed', Boolean(failed)); };
    button.onclick = async () => {
      button.disabled = true;
      try {
        show(T.loading);
        const worker = await start();
        show(T.running);
        show(...describe(await execute(worker, code.innerText)));
      } catch (error) {
        show(error.message, true);
      }
      button.disabled = false;
    };
    block.append(button, output);
  }
})();
