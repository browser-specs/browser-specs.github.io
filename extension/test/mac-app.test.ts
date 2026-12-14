import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { fixProject } from '../scripts/mac-app.ts';

// The project that Safari's packager in Xcode 27.2 generates with --macos-only, unedited.
const generated = readFileSync('test/fixtures/safari-macos.xcproj', 'utf8');
const options = { bundleId: 'net.sideshowbarker.WebSpecsCompanion', version: '1.2.0', build: 3 };

// Every value that a build setting takes in the project, in order.
const values = (project: string, key: string) =>
  [...project.matchAll(new RegExp(`"${key}": "([^"]*)"`, 'g'))].map((m) => m[1]);

describe('fixProject', () => {
  it("gives the app the bundle ID that its extension's ID starts with", () => {
    expect(values(generated, 'PRODUCT_BUNDLE_IDENTIFIER')).toContain('net.sideshowbarker.Browser-specs-companion');
    expect(values(fixProject(generated, options), 'PRODUCT_BUNDLE_IDENTIFIER')).toEqual([
      'net.sideshowbarker.WebSpecsCompanion',
      'net.sideshowbarker.WebSpecsCompanion.Extension',
    ]);
  });

  it('sets the version and the build number of both targets', () => {
    const fixed = fixProject(generated, options);
    expect(values(fixed, 'MARKETING_VERSION')).toEqual(['1.2.0', '1.2.0']);
    expect(values(fixed, 'CURRENT_PROJECT_VERSION')).toEqual(['3', '3']);
  });

  it('puts the app, and not its extension, in the Developer Tools category', () => {
    const blocks = fixProject(generated, options).split('"build-settings": {').slice(1);
    const categories = blocks.map((block) => [
      values(block, 'PRODUCT_BUNDLE_IDENTIFIER')[0],
      values(block, 'INFOPLIST_KEY_LSApplicationCategoryType')[0],
    ]);
    expect(categories).toEqual([
      ['net.sideshowbarker.WebSpecsCompanion', 'public.app-category.developer-tools'],
      ['net.sideshowbarker.WebSpecsCompanion.Extension', undefined],
      [undefined, undefined],
    ]);
  });

  it("declares that the app uses no encryption beyond the exempt kind, so uploads skip the export questions", () => {
    const blocks = fixProject(generated, options).split('"build-settings": {').slice(1);
    expect(blocks.map((block) => values(block, 'INFOPLIST_KEY_ITSAppUsesNonExemptEncryption')[0])).toEqual([
      'NO',
      undefined,
      undefined,
    ]);
  });

  it('lets the app run on macOS 27.0, rather than only the version that built it', () => {
    expect(values(generated, 'MACOSX_DEPLOYMENT_TARGET')).toEqual(['12.0', '27.2']);
    expect(values(fixProject(generated, options), 'MACOSX_DEPLOYMENT_TARGET')).toEqual(['12.0', '27.0']);
  });

  it('changes nothing more when it runs again', () => {
    const fixed = fixProject(generated, options);
    expect(fixProject(fixed, options)).toBe(fixed);
  });

  it("throws when the extension's bundle ID isn't the app's with .Extension added", () => {
    expect(() => fixProject(generated, { ...options, bundleId: 'net.example.Other' })).toThrow(
      'no extension with the bundle ID net.example.Other.Extension',
    );
  });
});
