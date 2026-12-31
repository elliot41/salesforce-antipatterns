// Web Worker: runs anonymous Apex with Napex against an empty in-memory org.
import { files } from 'node:fs';
import data from 'virtual:standard-schema';
import { openProject, assembleRun, runScript } from '@napex/project';

for (const [path, bytes] of Object.entries(data)) files.set(path, bytes);
files.set('/p/sfdx-project.json', JSON.stringify({ packageDirectories: [{ path: 'force-app', default: true }], sourceApiVersion: '68.0' }));
files.set('/p/force-app/main/default/classes/readme.txt', '');
const run = assembleRun(openProject('/p'));

self.onmessage = ({ data: source }) => {
  const started = performance.now();
  try {
    const result = runScript(run, source, 'script', () => {});
    self.postMessage({ result, started, finished: performance.now(), startedAt: performance.timeOrigin + started });
  } catch (error) {
    self.postMessage({ error: String(error?.message ?? error) });
  }
};
self.postMessage({ ready: true });
