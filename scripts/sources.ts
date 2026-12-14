// Fetches everything the site is built from: browser-specs, for the list of specs; webref's crawl of the editors'
// drafts, for the date each spec prints; the four data files the extension's page serves, built every hour from BCD,
// mdn/content, caniuse-db, and wpt.fyi, for the engines, MDN articles, Can I Use features, and test results; and
// web-features, at the exact version the npm registry names as its latest, for the category guesses.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { getJson, type Fetch } from './fetch.ts';

export const BROWSER_SPECS = 'https://w3c.github.io/browser-specs/index.json';
export const WEBREF_ED = 'https://w3c.github.io/webref/ed/index.json';
export const WSC_DATA = 'https://browser-specs.github.io/extension/data/';
export const WEB_FEATURES_LATEST = 'https://registry.npmjs.org/web-features/latest';
export const webFeaturesUrl = (version: string) => `https://cdn.jsdelivr.net/npm/web-features@${version}/data.json`;

export interface Sources {
  specs: unknown;
  webref: unknown;
  implementations: unknown;
  mdn: unknown;
  caniuse: unknown;
  wpt: unknown;
  webFeatures: { version: string; data: unknown };
}

async function webFeatures(fetchUrl: Fetch): Promise<Sources['webFeatures']> {
  const { version } = (await getJson(fetchUrl, WEB_FEATURES_LATEST)) as { version?: unknown };
  if (typeof version !== 'string') throw new Error(`no version in ${WEB_FEATURES_LATEST}`);
  return { version, data: await getJson(fetchUrl, webFeaturesUrl(version)) };
}

// The Pages workflow builds the extension's data files in the same run, so it passes their folder as wscDataDir, and
// the site is built from those rather than from the last deploy's.
export async function fetchSources(fetchUrl: Fetch, wscDataDir?: string): Promise<Sources> {
  const get = (url: string) => getJson(fetchUrl, url);
  const wsc = (name: string) =>
    wscDataDir ? readFile(join(wscDataDir, name), 'utf8').then(JSON.parse) : get(WSC_DATA + name);
  const [specs, webref, implementations, mdn, caniuse, wpt, features] = await Promise.all([
    get(BROWSER_SPECS),
    get(WEBREF_ED),
    wsc('implementations.json'),
    wsc('mdn.json'),
    wsc('caniuse.json'),
    wsc('wpt.json'),
    webFeatures(fetchUrl),
  ]);
  return { specs, webref, implementations, mdn, caniuse, wpt, webFeatures: features };
}
