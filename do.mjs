// Chạy nhiều trận cùng lúc trên các nhân của máy. Dùng chung cho dòng lệnh (tools/do-nhanh.mjs) và trang design/do-thang-thua.html
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Worker } from 'node:worker_threads';

export const threads = Math.max(1, Math.min(10, os.availableParallelism() - 4)); // chừa lại cho máy còn dùng việc khác

// Thư mục tạm cho bản gói; lần đo trước bị tắt ngang thì còn sót, quá một giờ thì dọn
export function tempDir() {
  const tmp = os.tmpdir();
  for (const d of fs.readdirSync(tmp)) {
    const p = path.join(tmp, d);
    if (d.startsWith('jojo-do-') && Date.now() - fs.statSync(p).mtimeMs > 3600e3) fs.rmSync(p, { recursive: true, force: true });
  }
  return fs.mkdtempSync(path.join(tmp, 'jojo-do-'));
}

const pack = async (file) => (await import('./goi.mjs')).bundle(file);

// jobs: [{ a, b, stage, levels, seed, limit }]; tune: số thử, không ghi vào file. onPart(kết quả vừa xong).
// file: bản gói có sẵn (chạy trên GitHub); không có thì tự gói.
export async function run(jobs, { tune, onPart, n = threads, file } = {}) {
  const dir = tempDir();
  const workers = [];
  try {
    if (!file) await pack((file = path.join(dir, 'tran.mjs')));
    let next = 0;
    await Promise.all(Array.from({ length: Math.min(n, jobs.length) }, () => new Promise((ok, fail) => {
      const w = new Worker(new URL('./tho.mjs', import.meta.url), { workerData: { file, tune }, resourceLimits: { maxOldGenerationSizeMb: 256 }, execArgv: ['--no-warnings'] });
      workers.push(w);
      w.on('error', fail);
      w.on('message', (part) => {
        if (part) onPart(part);
        if (next >= jobs.length) return ok();
        w.postMessage([jobs[next++]]);
      });
    })));
  } finally {
    await Promise.all(workers.map((w) => w.terminate()));
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

// Danh sách nhân vật, map, chiêu của mã hiện tại, để trang và dòng lệnh khỏi viết cứng
export async function info() {
  const dir = tempDir();
  const file = path.join(dir, 'tran.mjs');
  try {
    await pack(file);
    const w = new Worker(new URL('./tho.mjs', import.meta.url), { workerData: { file, info: true }, execArgv: ['--no-warnings'] });
    try {
      return await new Promise((ok, fail) => w.once('message', ok).once('error', fail));
    } finally {
      await w.terminate();
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

export const LEVELS = ['easy', 'normal', 'hard', 'expert'];

// Danh sách trận: pairs [[a, b], ...], total trận chia đều cho mọi cặp và map, đổi bên sau mỗi trận.
// Hạt giống cố định theo số thứ tự: đo lại cùng số liệu thì ra đúng kết quả cũ, đổi một số thì khác biệt là do số đó.
export function plan({ pairs, stages, levels = ['normal', 'normal'], total, limit }) {
  const slots = pairs.flatMap(([a, b]) => stages.map((stage) => ({ a, b, stage })));
  const each = Math.max(2, Math.ceil(total / slots.length / 2) * 2);
  const jobs = [];
  for (let i = 0; i < each; i++) {
    for (const { a, b, stage } of slots) {
      const flip = i % 2 === 1;
      jobs.push({ a: flip ? b : a, b: flip ? a : b, flip, stage, levels: flip ? [levels[1], levels[0]] : levels, seed: i + 1, limit });
    }
  }
  return jobs;
}
