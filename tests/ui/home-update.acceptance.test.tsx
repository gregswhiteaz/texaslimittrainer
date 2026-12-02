import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import logoUrl from '../../src/assets/tlh-logo.jpg';
import { HomeScreen } from '../../src/ui/home/HomeScreen';

// TASK-13.8 (REQ-065.3): the first Home after an update says "Updated to version <x>" (D-2); otherwise Home's
// markup is unchanged (AC#4, AC#6).

const NOTICE = '<p class="home-update" role="status">Updated to version 1.0.1</p>';
const BEFORE_NOTICE = `<link rel="preload" as="image" href="${logoUrl}"/><main class="screen"><header class="home-header"><img src="${logoUrl}" alt="" width="64" height="64"/><h1>TLH Trainer</h1></header>`;
const AFTER_NOTICE =
  '<div class="home-body"><nav aria-label="Main menu" class="home-menu" data-paused="loading"><button type="button" class="menu-primary"><span class="menu-title">New game</span><span class="menu-subtitle">Set up a cash game or sit-and-go</span></button></nav></div></main>';

const buttons = (html: string): number => html.match(/<button[\s>]/g)?.length ?? 0;

describe('Home update notice acceptance (TASK-13.8)', () => {
  it('shows the notice once, between the header and the menu', () => {
    const html = renderToString(<HomeScreen onNewGame={() => undefined} updatedTo="1.0.1" />);
    expect(html).toBe(BEFORE_NOTICE + NOTICE + AFTER_NOTICE);
    expect(html.split('home-update')).toHaveLength(2);
    expect(html.split('role="status"')).toHaveLength(2);
    expect(buttons(html)).toBe(1);
  });

  it('without an update the markup is the plain Home', () => {
    const omitted = renderToString(<HomeScreen onNewGame={() => undefined} />);
    expect(omitted).toBe(BEFORE_NOTICE + AFTER_NOTICE);
    expect(renderToString(<HomeScreen onNewGame={() => undefined} updatedTo={null} />)).toBe(
      omitted,
    );
    expect(omitted).not.toContain('home-update');
    expect(omitted).not.toContain('role="status"');
  });
});
