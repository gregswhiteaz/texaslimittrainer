import { expect, test, type Locator, type Page } from '@playwright/test';
import { expectNoSeriousAxeViolations } from './support/axe';
import { readStore } from './support/hand-records';

// TASK-14.4 (SPEC-03): the chosen Card back swatch is marked without colour, every swatch is at least 44x44 on
// desktop and phone widths, and the group is usable by keyboard alone.

const ORIGIN = 'http://localhost:4173';
const NAMES = ['Logo', 'Blue', 'Green', 'Red'];
const DESKTOP = { width: 1280, height: 720 };
const VIEWPORTS = [DESKTOP, { width: 375, height: 800 }, { width: 320, height: 800 }];

const menu = (page: Page) => page.getByRole('navigation', { name: 'Main menu' });
const cardBackGroup = (page: Page) => page.getByRole('group', { name: 'Card back' });
const cardBackRadio = (page: Page, name: string) =>
  cardBackGroup(page).getByRole('radio', { name, exact: true });
const cardBackLabel = (page: Page, name: string) =>
  cardBackGroup(page)
    .locator('label')
    .filter({ has: page.getByRole('radio', { name, exact: true }) });

async function storedCardBack(page: Page): Promise<unknown> {
  const [record] = (await page.evaluate(readStore, 'settings')) as { cardBack?: unknown }[];
  return record?.cardBack;
}

async function openSettings(page: Page): Promise<void> {
  await expect(menu(page)).not.toHaveAttribute('data-paused', 'loading');
  await menu(page)
    .getByRole('button', { name: /^Settings/ })
    .click();
  await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeFocused();
  await expect(cardBackRadio(page, 'Blue')).toBeEnabled();
}

/** In the label: the swatch's outline style and width and the greyscale contrast of its outline against the first
 *  non-transparent background behind it; for the check mark badge (null if none), the contrast of its stroke
 *  against the badge, its size and whether it overlaps the swatch. Spec §5: grayscale(1) weights, WCAG contrast. */
function markingOf(label: Locator) {
  return label.evaluate((el) => {
    const rgb = (colour: string): number[] =>
      (/rgba?\(([^)]*)\)/.exec(colour)?.[1] ?? '')
        .split(/[\s,/]+/)
        .filter(Boolean)
        .map(Number);
    const luminance = (colour: string): number => {
      const [r = 0, g = 0, b = 0] = rgb(colour);
      const grey = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
      return grey <= 0.04045 ? grey / 12.92 : ((grey + 0.055) / 1.055) ** 2.4;
    };
    const contrast = (a: string, b: string): number => {
      const [hi = 0, lo = 0] = [luminance(a), luminance(b)].sort((x, y) => y - x);
      return (hi + 0.05) / (lo + 0.05);
    };
    const swatch = el.querySelector('.card-back-swatch') as Element;
    let background = 'rgb(0, 0, 0)';
    for (let node = swatch.parentElement; node !== null; node = node.parentElement) {
      const bg = getComputedStyle(node).backgroundColor;
      if (bg !== 'transparent' && (rgb(bg)[3] ?? 1) > 0) {
        background = bg;
        break;
      }
    }
    const style = getComputedStyle(swatch);
    const check = el.querySelector('.card-back-check');
    const path = check?.querySelector('path');
    const [a, b] = [swatch.getBoundingClientRect(), check?.getBoundingClientRect()];
    return {
      style: style.outlineStyle,
      width: parseFloat(style.outlineWidth),
      contrast: contrast(style.outlineColor, background),
      check:
        check && path && b
          ? {
              contrast: contrast(
                getComputedStyle(path).stroke,
                getComputedStyle(check).backgroundColor,
              ),
              size: Math.min(b.width, b.height),
              overlaps:
                b.left < a.right && a.left < b.right && b.top < a.bottom && a.top < b.bottom,
            }
          : null,
    };
  });
}

async function expectSelectedMarking(page: Page, selected: string): Promise<void> {
  for (const name of NAMES) {
    const marking = await markingOf(cardBackLabel(page, name));
    const check = cardBackLabel(page, name).locator('.card-back-check');
    if (name !== selected) {
      expect(marking.style, name).toBe('none');
      await expect(check).toHaveCount(0);
      continue;
    }
    expect(marking.style, name).toBe('solid');
    expect(marking.width, name).toBeGreaterThanOrEqual(2);
    expect(marking.contrast, name).toBeGreaterThanOrEqual(3);
    await expect(check).toBeVisible();
    expect(marking.check?.contrast, name).toBeGreaterThanOrEqual(3);
    expect(marking.check?.size, name).toBeGreaterThanOrEqual(12);
    expect(marking.check?.overlaps, name).toBe(true);
  }
}

test('card back swatches are marked without colour, are 44x44 on desktop and phone, and work by keyboard', async ({
  page,
}) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  await page.setViewportSize(DESKTOP);
  await page.goto('/');
  await openSettings(page);
  await expect(cardBackRadio(page, 'Blue')).toBeChecked();

  await page.addStyleTag({ content: 'html { filter: grayscale(1) }' });
  await expectSelectedMarking(page, 'Blue');
  for (const name of ['Logo', 'Green', 'Red', 'Blue']) {
    await cardBackRadio(page, name).click();
    await expect(cardBackRadio(page, name)).toBeChecked();
    await expectSelectedMarking(page, name);
  }

  for (const viewport of VIEWPORTS) {
    await page.setViewportSize(viewport);
    for (const name of NAMES) {
      for (const target of [cardBackLabel(page, name), cardBackRadio(page, name)]) {
        const box = await target.boundingBox();
        expect(
          Math.min(box?.width ?? 0, box?.height ?? 0),
          `${name} at ${viewport.width}`,
        ).toBeGreaterThanOrEqual(44);
      }
    }
  }

  await page.setViewportSize(DESKTOP);
  await expect(cardBackRadio(page, 'Blue')).toBeChecked();
  await expect.poll(() => storedCardBack(page)).toBe('blue');
  await page
    .getByRole('group', { name: 'Deck colours' })
    .getByRole('radio', { name: 'Two-colour', exact: true })
    .focus();
  await page.keyboard.press('Tab');
  await expect(cardBackRadio(page, 'Blue')).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Space');
  await expect(cardBackRadio(page, 'Green')).toBeFocused();
  await expect(cardBackRadio(page, 'Green')).toBeChecked();
  await expect(cardBackRadio(page, 'Blue')).not.toBeChecked();
  await expectSelectedMarking(page, 'Green');
  await expect.poll(() => storedCardBack(page)).toBe('green');

  await page.reload();
  await openSettings(page);
  await expect(cardBackRadio(page, 'Green')).toBeChecked();
  await expectNoSeriousAxeViolations(page);

  expect(requests.length).toBeGreaterThan(0);
  expect(requests.map((url) => new URL(url).origin)).toEqual(requests.map(() => ORIGIN));
});
