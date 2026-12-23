import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Browser, type BrowserContextOptions, type Page } from '@playwright/test';
import { MockBackend } from './mock-api.ts';

const WARSAW = { latitude: 52.2297, longitude: 21.0122 };
const NEARBY = { latitude: 52.2312, longitude: 21.0151 };

/**
 * Opens a browser context logged in as `account` (e2e login), with the project's device and a position. A logged-in
 * user first answers the location question (yes), as after every first login on a device.
 */
async function signedIn(browser: Browser, backend: MockBackend, account: string | undefined, options: BrowserContextOptions = {}): Promise<Page> {
  const { viewport, userAgent, deviceScaleFactor, isMobile, hasTouch } = test.info().project.use;
  const context = await browser.newContext({
    viewport,
    userAgent,
    deviceScaleFactor,
    isMobile,
    hasTouch,
    locale: 'en-GB',
    // A British browser in London speaks English; on Poland's time zone Oryo would start in Polish.
    timezoneId: 'Europe/London',
    geolocation: WARSAW,
    permissions: ['geolocation'],
    baseURL: 'http://localhost:5174',
    ...options,
  });
  await backend.attach(context);
  const page = await context.newPage();
  if (!account) return page;
  await context.addInitScript((name) => localStorage.setItem('oryo.e2e.account', name), account);
  await page.goto('/');
  await allowLocation(page);
  return page;
}

/** Answers the location question with yes and waits until the answer is saved on the device (IndexedDB). */
async function allowLocation(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Use my location' }).click();
  await expect(page.getByRole('heading', { name: 'Happenings around you' })).toBeHidden();
  const saved = () =>
    page.evaluate(
      () =>
        new Promise<string>((resolve) => {
          const open = indexedDB.open('keyval-store');
          open.onsuccess = () => {
            const read = open.result.transaction('keyval').objectStore('keyval').get('persist:oryo');
            read.onsuccess = () => resolve(String(read.result ?? ''));
          };
        }),
    );
  await expect.poll(saved).toContain('granted');
}

async function expectAccessible(page: Page, screen: string): Promise<void> {
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  const serious = results.violations.filter((violation) => violation.impact === 'serious' || violation.impact === 'critical');
  expect(serious.map((violation) => `${screen}: ${violation.id} (${violation.nodes.length})`)).toEqual([]);
}

test('A publishes a happening, B finds it nearby with a radius and a category, asks to join, A accepts', async ({ browser }) => {
  const backend = new MockBackend();
  const anna = await signedIn(browser, backend, 'anna');
  await anna.goto('/organize/new');
  await anna.getByLabel('Title').fill('Padel at the park');
  await anna.getByRole('button', { name: 'Use my position' }).click();
  await anna.getByLabel('Category').selectOption('SPORT');
  await anna.getByLabel('Activity').selectOption('PADEL');
  await anna.getByLabel('I accept each request').check();
  await anna.getByRole('button', { name: 'Publish', exact: true }).click();
  await expect(anna.getByRole('heading', { level: 1, name: 'Padel at the park' })).toBeVisible();
  await expect(anna.getByText('Open', { exact: true })).toBeVisible();

  const ben = await signedIn(browser, backend, 'ben', { geolocation: NEARBY });
  await ben.goto('/');
  await ben.getByRole('slider', { name: 'Distance' }).fill('2000');
  await ben.getByRole('button', { name: 'Music' }).click();
  await expect(ben.getByRole('heading', { name: '0 happenings within 2 km' })).toBeVisible();
  await ben.getByRole('button', { name: 'Sport' }).click();
  await expect(ben.getByRole('heading', { name: '1 happening within 2 km' })).toBeVisible();
  await ben.getByRole('link', { name: /Padel at the park/ }).click();
  await expect(ben.getByText('WesołyPingwin')).toBeVisible();
  await ben.getByRole('button', { name: 'Ask to join' }).click();
  await expect(ben.getByText('Waiting for the organizer to accept.')).toBeVisible();

  await anna.reload();
  await expect(anna.getByRole('heading', { name: '1 request' })).toBeVisible();
  await anna.getByRole('button', { name: 'Accept' }).click();
  await expect(anna.getByRole('heading', { name: '1 person joined' })).toBeVisible();
  await expect(anna.getByText('TańczącyChomik')).toBeVisible();

  await ben.goto('/meetings');
  await expect(ben.getByRole('heading', { name: 'Coming up' })).toBeVisible();
  await expect(ben.getByRole('link', { name: /Padel at the park/ })).toContainText('Joined');
});

test('asks for the location right after login, remembers the answer, then shows what is nearby', async ({ browser }) => {
  const backend = new MockBackend();
  backend.seedHappening('anna', { title: 'Evening padel', location: NEARBY });
  const context = await browser.newContext({ locale: 'en-GB', timezoneId: 'Europe/London', geolocation: NEARBY, permissions: ['geolocation'], baseURL: 'http://localhost:5174' });
  await backend.attach(context);
  await context.addInitScript(() => localStorage.setItem('oryo.e2e.account', 'ben'));
  const ben = await context.newPage();
  await ben.goto('/meetings');
  await expect(ben.getByRole('heading', { name: 'Happenings around you' })).toBeVisible();
  await expectAccessible(ben, 'location question');

  await allowLocation(ben);
  await expect(ben.getByText("You haven't joined any happening yet.")).toBeVisible();
  await ben.goto('/');
  await expect(ben.getByRole('link', { name: /Evening padel/ })).toBeVisible();

  await ben.reload();
  await expect(ben.getByRole('link', { name: /Evening padel/ })).toBeVisible();
  await expect(ben.getByRole('heading', { name: 'Happenings around you' })).toBeHidden();
});

test('B joins while offline; the queued join is sent when the connection is back', async ({ browser }) => {
  const backend = new MockBackend();
  const id = backend.seedHappening('anna', { title: 'Morning run', activityTypeId: 'RUNNING', location: WARSAW });
  const ben = await signedIn(browser, backend, 'ben');
  await ben.goto(`/happenings/${id}`);
  await expect(ben.getByRole('heading', { name: 'Morning run' })).toBeVisible();

  await ben.context().setOffline(true);
  await ben.getByRole('button', { name: 'Join', exact: true }).click();
  await expect(ben.getByText("Your request will be sent when you're back online.")).toBeVisible();
  await expect(ben.getByText("You're offline. 1 change will be sent when you're back.")).toBeVisible();

  await ben.context().setOffline(false);
  await expect(ben.getByText("You're in. See you there!")).toBeVisible();
  expect(backend.meetings).toEqual([expect.objectContaining({ happeningId: id, userAccountId: 'ben', status: 'JOINED' })]);
});

test('a queued join that meets a full happening is undone with an explanation', async ({ browser }) => {
  const backend = new MockBackend();
  const id = backend.seedHappening('anna', { title: 'Tennis doubles', activityTypeId: 'TENNIS', location: WARSAW, capacity: { maximum: 2 } });
  const ben = await signedIn(browser, backend, 'ben');
  await ben.goto(`/happenings/${id}`);
  await expect(ben.getByRole('heading', { name: 'Tennis doubles' })).toBeVisible();

  await ben.context().setOffline(true);
  await ben.getByRole('button', { name: 'Join', exact: true }).click();
  // Someone else takes the last place meanwhile.
  const happening = backend.happenings.get(id);
  if (happening) Object.assign(happening, { status: 'FULLY_BOOKED', occupied: 2 });
  await ben.context().setOffline(false);

  await expect(ben.getByText('You didn’t join “Tennis doubles”.').or(ben.getByText('You didn\'t join “Tennis doubles”.'))).toBeVisible();
  await expect(ben.getByText('The happening is full.').first()).toBeVisible();
  await expect(ben.getByRole('button', { name: 'Join', exact: true })).toBeHidden();
});

test('speaks the browser language: Polish', async ({ browser }) => {
  const page = await signedIn(browser, new MockBackend(), undefined, { locale: 'pl-PL' });
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Zaloguj się' })).toBeVisible();
  await expect(page.getByText('Więcej niż codzienność').first()).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'pl');
});

test('speaks Polish on Poland’s time zone, also with an English browser', async ({ browser }) => {
  const page = await signedIn(browser, new MockBackend(), undefined, { locale: 'en-US', timezoneId: 'Europe/Warsaw' });
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Zaloguj się' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'pl');
});

test('speaks the language saved in the account and saves a new choice there', async ({ browser }) => {
  const backend = new MockBackend();
  backend.preferredLanguages.set('anna', ['pl', 'de']);
  const anna = await signedIn(browser, backend, 'anna');
  await anna.goto('/');
  const me = anna.getByRole('link', { name: 'Ja' });
  await expect(me).toBeVisible();
  await expect(me.locator('img')).toBeVisible();

  await me.click();
  await expect(anna.getByRole('radio', { name: 'Polski' })).toBeChecked();
  await anna.getByRole('radio', { name: 'English' }).check();
  await expect(anna.getByRole('link', { name: 'Me' })).toBeVisible();
  await expect(anna.locator('html')).toHaveAttribute('lang', 'en');
  await expect.poll(() => backend.preferredLanguages.get('anna')).toEqual(['en', 'pl', 'de']);

  await anna.reload();
  await expect(anna.getByRole('radio', { name: 'English' })).toBeChecked();
});

test('every screen passes the WCAG 2.2 AA checks of axe without serious problems', async ({ browser }) => {
  const backend = new MockBackend();
  const visitor = await signedIn(browser, backend, undefined);
  await visitor.goto('/');
  await expect(visitor.getByRole('button', { name: 'Log in' })).toBeVisible();
  await expectAccessible(visitor, 'landing');

  const id = backend.seedHappening('anna', { title: 'Jam session', categoryId: 'MUSIC', activityTypeId: 'JAM_SESSION', location: NEARBY, requiresApproval: true });
  const ben = await signedIn(browser, backend, 'ben');
  await ben.goto('/');
  await expect(ben.getByRole('link', { name: /Jam session/ })).toBeVisible();
  await expectAccessible(ben, 'discover');
  await ben.goto(`/happenings/${id}`);
  await ben.getByRole('button', { name: 'Ask to join' }).click();
  await expect(ben.getByText('Waiting for the organizer to accept.')).toBeVisible();
  await expectAccessible(ben, 'happening');
  await ben.goto('/meetings');
  await expect(ben.getByRole('heading', { name: 'Waiting for the organizer' })).toBeVisible();
  await expectAccessible(ben, 'meetings');
  await ben.goto('/me');
  await expect(ben.getByText('TańczącyChomik')).toBeVisible();
  await expectAccessible(ben, 'me');

  const anna = await signedIn(browser, backend, 'anna');
  await anna.goto('/organize');
  await expect(anna.getByRole('link', { name: /Jam session/ })).toBeVisible();
  await expectAccessible(anna, 'organize');
  await anna.goto(`/organize/${id}`);
  await expect(anna.getByRole('heading', { name: '1 request' })).toBeVisible();
  await expectAccessible(anna, 'manage');
  await anna.goto('/organize/new');
  await anna.getByRole('button', { name: 'Use my position' }).click();
  await anna.getByRole('button', { name: 'Publish', exact: true }).click();
  await expect(anna.getByText('Please correct the marked fields.')).toBeVisible();
  await expectAccessible(anna, 'form with errors');
});
