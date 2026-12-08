// Runs every backend test file in its own process and reports a summary.
// Usage: npm test            (all suites)
//        npm test -- twin    (only files whose name contains "twin")
import { spawn } from 'node:child_process';
import { readdirSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const dir = path.join(process.cwd(), 'src', '__tests__');
const filter = process.argv[2]?.toLowerCase();
const files = readdirSync(dir)
  .filter((f) => f.endsWith('.test.ts') && (!filter || f.toLowerCase().includes(filter)))
  .sort();
const TIMEOUT_MS = 120_000;
const tsxCli = path.join(process.cwd(), 'node_modules', 'tsx', 'dist', 'cli.mjs');

const runOne = (file: string) =>
  new Promise<{ file: string; ok: boolean; output: string }>((resolve) => {
    const child = spawn(process.execPath, [tsxCli, path.join(dir, file)], { stdio: ['ignore', 'pipe', 'pipe'] });
    let output = '';
    child.stdout.on('data', (d) => (output += d));
    child.stderr.on('data', (d) => (output += d));
    const timer = setTimeout(() => {
      output += `\nTimed out after ${TIMEOUT_MS / 1000}s`;
      child.kill();
    }, TIMEOUT_MS);
    child.on('close', (code) => {
      clearTimeout(timer);
      resolve({ file, ok: code === 0, output });
    });
  });

async function main() {
  const queue = [...files];
  const results: Awaited<ReturnType<typeof runOne>>[] = [];
  const workers = Array.from({ length: Math.max(1, Math.min(8, os.cpus().length)) }, async () => {
    for (let file = queue.shift(); file; file = queue.shift()) {
      const result = await runOne(file);
      results.push(result);
      console.log(`${result.ok ? 'PASS' : 'FAIL'}  ${file}`);
    }
  });
  await Promise.all(workers);

  const failed = results.filter((r) => !r.ok);
  for (const f of failed) {
    console.log(`\n----- ${f.file} -----\n${f.output.trim().split('\n').slice(-25).join('\n')}`);
  }
  console.log(`\n${results.length - failed.length} passed, ${failed.length} failed, ${results.length} total`);
  process.exit(failed.length ? 1 : 0);
}

main();
