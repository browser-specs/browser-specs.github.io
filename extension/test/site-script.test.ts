import { readFileSync } from 'node:fs';
import { Window } from 'happy-dom';
import { describe, expect, it } from 'vitest';
import { fillTemplate } from '../scripts/site.ts';

const XPI = 'https://addons.mozilla.org/firefox/downloads/latest/web-specs-companion/latest.xpi';
const page = fillTemplate(
  readFileSync('site/index.html', 'utf8'),
  { version: '1.2.3', zip: 'https://example.test/web-specs-companion-1.2.3.zip' },
  { amo: true, cws: true },
);
const script = readFileSync('site/site.js', 'utf8');

// Ladybird's own user agent on a Mac, and the Chrome one that it carries after its own name.
const CHROME_TOKENS = 'AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36';
const LADYBIRD = `Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Ladybird/1.0 ${CHROME_TOKENS}`;
const CHROME = `Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) ${CHROME_TOKENS}`;
const FIREFOX = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:162.0) Gecko/20100101 Firefox/162.0';

// Loads the page as a browser with that user agent sees it, once site.js has run.
function visit(userAgent: string) {
  const window = new Window({
    url: 'https://browser-specs.github.io/extension/',
    settings: { navigator: { userAgent } },
  });
  window.document.write(page);
  new Function('document', 'navigator', script)(window.document, window.navigator);
  const button = window.document.getElementById('install-button') as unknown as HTMLAnchorElement;
  return { ladybird: window.document.getElementById('ladybird') as unknown as HTMLElement, button };
}

describe('site.js', () => {
  it('offers Ladybird the signed .xpi from Firefox Add-ons, with its steps first', () => {
    const { ladybird, button } = visit(LADYBIRD);
    expect(ladybird.hidden).toBe(false);
    expect(ladybird.classList.contains('yours')).toBe(true);
    expect(ladybird.parentElement!.firstElementChild).toBe(ladybird);
    expect(ladybird.querySelector('h3 .tag')?.textContent).toBe('Your browser');
    expect(button.textContent).toBe('Install in Ladybird');
    expect(button.href).toBe(XPI);
  });

  it('keeps the Ladybird steps hidden in every other browser', () => {
    for (const [userAgent, name] of [
      [CHROME, 'Chrome'],
      [FIREFOX, 'Firefox'],
    ]) {
      const { ladybird, button } = visit(userAgent);
      expect(ladybird.hidden).toBe(true);
      expect(button.textContent).toBe(`Install in ${name}`);
    }
  });
});
