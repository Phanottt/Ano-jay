// Shared helpers for headless rendering (bundle once, find the pre-installed Chromium headless shell).
import {bundle} from '@remotion/bundler';
import path from 'path'; import fs from 'fs';
export const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
export function findBrowser() {
  if (process.env.BROWSER_EXE) return process.env.BROWSER_EXE;
  for (const base of ['/opt/pw-browsers', path.join(process.env.HOME || '', '.cache/ms-playwright')]) {
    if (!fs.existsSync(base)) continue;
    for (const d of fs.readdirSync(base).filter((x) => x.startsWith('chromium_headless_shell')).sort().reverse())
      for (const sub of fs.readdirSync(path.join(base, d))) { const p = path.join(base, d, sub, 'chrome-headless-shell'); if (fs.existsSync(p)) return p; }
  }
  return null;
}
export const chromium = () => ({browserExecutable: findBrowser(), chromiumOptions: {gl: process.env.GL || 'swangle'}, timeoutInMilliseconds: 900000, logLevel: process.env.LOG || 'error'});
export async function bundleSite(outDir) {
  return bundle({entryPoint: path.join(ROOT, 'src/index.ts'), outDir, publicDir: path.join(ROOT, 'public')});
}
