// Một luồng: nhận từng gói trận, trả kết quả
import { parentPort, workerData } from 'node:worker_threads';
import { pathToFileURL } from 'node:url';

const m = await import(pathToFileURL(workerData.file).href);
if (workerData.info) parentPort.postMessage({ names: m.names, stages: m.stages, moves: m.moves });
m.retune(workerData.tune || {});
parentPort.on('message', (jobs) => {
  parentPort.postMessage(jobs.map((j) => {
    try {
      return { ...j, ...m.play(j.a, j.b, j) };
    } catch (e) {
      return { ...j, error: String(e.stack).split('\n').slice(0, 3).join(' ') };
    }
  }));
});
if (!workerData.info) parentPort.postMessage(null); // sẵn sàng
