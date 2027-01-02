// Chạy trên GitHub: tính một phần của danh sách trận rồi ghi ra kq.json
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { plan, run } from './do.mjs';

const shards = JSON.parse(process.env.SHARDS);
const k = shards.indexOf(+process.env.SHARD);
const ask = JSON.parse(process.env.ASK);
const jobs = plan(ask).filter((_, i) => i % shards.length === k);
const out = [];
const t0 = Date.now();
await run(jobs, { file: path.resolve('tran.mjs'), tune: ask.tune, n: os.availableParallelism(), onPart: (part) => out.push(...part) });
fs.writeFileSync('kq.json', JSON.stringify(out));
console.log(`${out.length} trận, ${os.availableParallelism()} nhân, ${((Date.now() - t0) / 1000).toFixed(1)} giây, lỗi ${out.filter((r) => r.error).length}`);
