// Adds a Run button to every code block marked {: .run}. The engine loads on the first click.
(() => {
  const T = document.documentElement.lang === 'en'
    ? { colon: ': ', run: 'Run', loading: 'Loading the Apex engine…', running: 'Running…', slow: 'Stopped: the code ran for more than 10 seconds.', failed: 'The Apex engine could not start.', compile: 'Compile error', missing: 'Not supported by this engine yet', label: 'Apex code, editable' }
    : { colon: ' : ', run: 'Exécuter', loading: 'Chargement du moteur Apex…', running: 'Exécution…', slow: 'Arrêté : le code tournait depuis plus de 10 secondes.', failed: "Le moteur Apex n'a pas pu démarrer.", compile: 'Erreur de compilation', missing: 'Pas encore pris en charge par ce moteur', label: 'Code Apex, modifiable' };
  const url = window.APEX_WORKER || new URL('worker.js?v=597a3adb24', document.currentScript.src).href;
  let engine;

  const start = () => engine ??= new Promise((resolve, reject) => {
    const worker = new Worker(url);
    worker.onerror = () => { engine = undefined; reject(new Error(T.failed)); };
    worker.onmessage = () => resolve(worker);
  });

  const execute = (worker, source) => new Promise((resolve, reject) => {
    const timer = setTimeout(() => { worker.terminate(); engine = undefined; reject(new Error(T.slow)); }, 10000);
    worker.onmessage = ({ data }) => { clearTimeout(timer); data.error ? reject(new Error(data.error)) : resolve(data); };
    worker.postMessage(source);
  });

  const LIMITS = [['Queries', 'SOQL queries'], ['QueryRows', 'query rows'], ['SoslQueries', 'SOSL queries'], ['DmlStatements', 'DML statements'], ['PublishImmediateDML', 'Publish Immediate DML'], ['DmlRows', 'DML rows']];

  // The run, laid out like a Salesforce debug log. Only what the engine really reports is in it.
  const logOf = ({ result: r, started, finished, startedAt }) => {
    if (!r.compiled) return [T.compile + T.colon + r.compileProblem, true];
    const lines = ['68.0 APEX_CODE,DEBUG;APEX_PROFILING,INFO'];
    const add = (at, event) => {
      const time = new Date(startedAt + at - started);
      const clock = [time.getHours(), time.getMinutes(), time.getSeconds()].map((n) => String(n).padStart(2, '0')).join(':');
      lines.push(`${clock}.${time.getMilliseconds()} (${Math.round((at - started) * 1e6)})|${event}`);
    };
    add(started, 'EXECUTION_STARTED');
    add(started, 'CODE_UNIT_STARTED|[EXTERNAL]|execute_anonymous_apex');
    for (const d of r.debug) add(d.at, `USER_DEBUG|[${d.line}]|${d.level}|${d.message.replaceAll('|', '&#124;')}`);
    if (r.exception) {
      const what = `${r.exception.type}: ${r.exception.message}`;
      add(finished, `EXCEPTION_THROWN|[${r.exception.line}]|${what}`);
      add(finished, `FATAL_ERROR|${what}`);
      lines.push('', `AnonymousBlock: line ${r.exception.line}`);
    }
    if (r.notImplemented) lines.push('', T.missing + T.colon + r.notImplemented, '');
    if (r.limits) {
      add(finished, 'CUMULATIVE_LIMIT_USAGE');
      add(finished, 'LIMIT_USAGE_FOR_NS|(default)|');
      for (const [key, name] of LIMITS) lines.push(`  Number of ${name}: ${r.limits[key][0]} out of ${r.limits[key][1]}`);
      add(finished, 'CUMULATIVE_LIMIT_USAGE_END');
    }
    add(finished, 'CODE_UNIT_FINISHED|execute_anonymous_apex');
    add(finished, 'EXECUTION_FINISHED');
    return [lines.join('\n'), Boolean(r.exception || r.notImplemented)];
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
    const show = (text, failed) => { output.hidden = false; output.replaceChildren(...text.split('\n').map((line) => Object.assign(document.createElement('span'), { textContent: line + '\n', className: /\|(USER_DEBUG|EXCEPTION_THROWN|FATAL_ERROR)\|/.test(line) ? 'key' : '' }))); output.classList.toggle('failed', Boolean(failed)); };
    button.onclick = async () => {
      button.disabled = true;
      try {
        show(T.loading);
        const worker = await start();
        show(T.running);
        show(...logOf(await execute(worker, code.innerText)));
      } catch (error) {
        show(error.message, true);
      }
      button.disabled = false;
    };
    block.append(button, output);
  }
})();
