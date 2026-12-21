// Shared helpers for the cloud / headless render scripts (v8.3).
//  - findBrowser(): the Chromium that really exists on a cloud box (Playwright's chrome-headless-shell), or null -> Remotion downloads one
//  - bundleStory(story, look): bundle src/index.ts with @story -> src/videos/<story> (and the Full light tier's chars_full swap when look = 'full')
import {bundle} from '@remotion/bundler';
import path from 'path'; import fs from 'fs'; import webpack from 'webpack';
export const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
export function findBrowser() {
  if (process.env.BROWSER_EXE) return process.env.BROWSER_EXE;
  for (const base of ['/opt/pw-browsers', path.join(process.env.HOME || '', '.cache/ms-playwright')]) {
    if (!fs.existsSync(base)) continue;
    for (const d of fs.readdirSync(base).filter((x) => x.startsWith('chromium_headless_shell')).sort().reverse()) {
      for (const sub of fs.readdirSync(path.join(base, d))) {
        const p = path.join(base, d, sub, 'chrome-headless-shell'); if (fs.existsSync(p)) return p;
      }
    }
  }
  return null;   // Remotion's own download
}
export const chromium = () => ({browserExecutable: findBrowser(), chromiumOptions: {gl: process.platform === 'darwin' || process.platform === 'win32' ? 'angle' : 'swiftshader'}, timeoutInMilliseconds: 900000, logLevel: 'error'});
export async function bundleStory(outDir) {
  return bundle({entryPoint: path.join(ROOT, 'src/index.ts'), outDir});
}
