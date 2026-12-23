import { test, type Browser } from '@playwright/test';
import { MockBackend } from './mock-api.ts';

// Not a test: captures every screen for a visual review. Run with SHOTS_DIR=<dir> pnpm exec playwright test screenshots.
const DIR = process.env.SHOTS_DIR;
test.skip(!DIR, 'set SHOTS_DIR to capture screenshots');

const WARSAW = { latitude: 52.2297, longitude: 21.0122 };

async function page(browser: Browser, backend: MockBackend, account: string | undefined, locale = 'pl-PL') {
  const { viewport, userAgent, deviceScaleFactor, isMobile, hasTouch } = test.info().project.use;
  // An English browser runs in London: on Poland's time zone Oryo would start in Polish.
  const timezoneId = locale.startsWith('pl') ? 'Europe/Warsaw' : 'Europe/London';
  const context = await browser.newContext({ viewport, userAgent, deviceScaleFactor, isMobile, hasTouch, locale, timezoneId, geolocation: WARSAW, permissions: ['geolocation'], baseURL: 'http://localhost:5174' });
  await backend.attach(context);
  if (account) await context.addInitScript((name) => localStorage.setItem('oryo.e2e.account', name), account);
  return context.newPage();
}

test('screens', async ({ browser }) => {
  const project = test.info().project.name;
  const shot = (p: import('@playwright/test').Page, name: string) => p.screenshot({ path: `${DIR}/${project}-${name}.png`, fullPage: true });
  const backend = new MockBackend();
  const near = (dx: number, dy: number) => ({ longitude: WARSAW.longitude + dx, latitude: WARSAW.latitude + dy });
  const padel = backend.seedHappening('anna', { title: 'Padel na Mokotowie', location: near(0.004, 0.003), description: 'Gramy debla, rakiety do pożyczenia.' });
  backend.seedHappening('anna', { title: 'Jam session w piwnicy', categoryId: 'MUSIC', activityTypeId: 'JAM_SESSION', location: near(-0.006, 0.002) });
  backend.seedHappening('anna', { title: 'Kawa i rozmowa', categoryId: 'SOCIAL', activityTypeId: 'COFFEE', location: near(0.001, -0.005), capacity: { maximum: 6 } });

  const visitor = await page(browser, backend, undefined);
  await visitor.goto('/');
  await shot(visitor, '01-landing');

  const ben = await page(browser, backend, 'ben');
  await ben.goto('/');
  await ben.getByRole('heading', { name: 'Wydarzenia wokół Ciebie' }).waitFor();
  await shot(ben, '02-location-question');
  await ben.getByRole('button', { name: 'Użyj mojej lokalizacji' }).click();
  await ben.getByRole('link', { name: /Padel na Mokotowie/ }).waitFor();
  await ben.waitForTimeout(1500);
  await shot(ben, '03-discover-results');
  await ben.goto(`/happenings/${padel}`);
  await ben.getByRole('heading', { name: 'Padel na Mokotowie' }).waitFor();
  await ben.waitForTimeout(800);
  await shot(ben, '04-details');
  await ben.getByRole('button', { name: 'Dołącz' }).click();
  await ben.getByText('Bierzesz udział. Do zobaczenia!').waitFor();
  await ben.waitForTimeout(800);
  await shot(ben, '05-details-joined');
  await ben.goto('/meetings');
  await ben.getByRole('heading', { name: 'Nadchodzące' }).waitFor();
  await shot(ben, '06-meetings');
  await ben.goto('/me');
  await ben.getByText('TańczącyChomik').waitFor();
  await ben.waitForTimeout(500);
  await shot(ben, '07-me');

  const anna = await page(browser, backend, 'anna', 'en-GB');
  await anna.goto('/organize');
  await anna.getByRole('button', { name: 'Use my location' }).click();
  await anna.getByRole('link', { name: /Padel/ }).waitFor();
  await shot(anna, '08-organize');
  await anna.goto(`/organize/${padel}`);
  await anna.getByRole('heading', { name: 'Padel na Mokotowie' }).waitFor();
  await anna.waitForTimeout(500);
  await shot(anna, '09-manage');
  await anna.goto('/organize/new');
  await anna.getByRole('button', { name: 'Use my position' }).click();
  await anna.waitForTimeout(1200);
  await shot(anna, '10-form');
});
