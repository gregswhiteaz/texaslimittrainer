import type { Page } from '@playwright/test';
import { expectNoSeriousAxeViolations } from './axe';
import { axeWithPausedClock } from './paused-clock';
import { realMoneyOffers } from './play-money';
import { SCREEN_LIST, type ScreenId } from './screen-list';

// TASK-13.11: the accessibility sweep's per-state check (REQ-057.1, REQ-061.1). See docs/ui/accessibility.md.

export type SweepClock = 'paused' | 'real';

/** Runs in the page (copied from e2e/play-money.spec.ts, locked): body innerText, every <option>'s text, the
 *  aria-label, aria-description, title, alt and placeholder attributes, and every <input> value. */
export function pageTexts(): string[] {
  const texts = [document.body.innerText];
  for (const option of document.querySelectorAll('option')) texts.push(option.textContent ?? '');
  for (const name of ['aria-label', 'aria-description', 'title', 'alt', 'placeholder']) {
    for (const el of document.querySelectorAll(`[${name}]`))
      texts.push(el.getAttribute(name) ?? '');
  }
  for (const input of document.querySelectorAll('input')) texts.push(input.value);
  return texts;
}

/** axe (axeWithPausedClock when clock is 'paused', else expectNoSeriousAxeViolations), then realMoneyOffers
 *  over pageTexts(). Rejects naming `state`; resolves when both pass. */
export async function checkState(page: Page, state: string, clock: SweepClock): Promise<void> {
  try {
    await (clock === 'paused' ? axeWithPausedClock(page) : expectNoSeriousAxeViolations(page));
  } catch (error) {
    throw new Error(`Accessibility check failed on ${state}:\n${(error as Error).message}`, {
      cause: error,
    });
  }
  const texts = await page.evaluate(pageTexts);
  const matches = [...new Set(texts.flatMap(realMoneyOffers))];
  if (matches.length > 0) {
    throw new Error(
      `Play-money check failed on ${state}: ${matches.map((m) => `"${m}"`).join(', ')}`,
    );
  }
}

/** The SCREEN_LIST ids that are the part before ':' of at least one state, in SCREEN_LIST order. */
export function sweptScreenIds(states: readonly string[]): ScreenId[] {
  const prefixes = new Set(states.map((state) => state.split(':')[0]));
  return SCREEN_LIST.map((entry) => entry.id).filter((id) => prefixes.has(id));
}
