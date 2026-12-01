// Renders public/brand/logo-mark.svg to the PNG icons (uses the locally installed Chrome).
import { readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const svg = readFileSync('public/brand/logo-mark.svg', 'utf8');
const targets = [['public/favicon-32.png', 32], ['public/apple-touch-icon.png', 180], ['public/icons/icon-192.png', 192], ['public/icons/icon-512.png', 512]];
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage();
for (const [file, size] of targets) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<html><body style="margin:0;background:transparent">${svg.replace('<svg ', `<svg width="${size}" height="${size}" `)}</body></html>`);
  await page.screenshot({ path: file, omitBackground: true, clip: { x: 0, y: 0, width: size, height: size } });
  console.log('wrote', file);
}
await browser.close();
