import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  END_FAILED_HEADING,
  END_FAILED_MESSAGE,
  EndFailedScreen,
} from '../../src/ui/error/EndFailedScreen';

const noop = (): void => undefined;

describe('End failed screen acceptance (TASK-13.15)', () => {
  it('the failure screen shows the heading, message, Retry and Back to Home', () => {
    expect(END_FAILED_HEADING).toBe('Session report not saved');
    expect(END_FAILED_MESSAGE).toBe(
      'The session report could not be saved. Retry the save, or go back to Home.',
    );
    expect(renderToString(<EndFailedScreen retrying={false} onRetry={noop} onHome={noop} />)).toBe(
      '<main class="screen error-screen"><h1>Session report not saved</h1><p class="error-message">The session report could not be saved. Retry the save, or go back to Home.</p><div class="report-actions"><button type="button" class="end-failed-retry">Retry</button><button type="button" class="button-outline">Back to Home</button></div></main>',
    );
    expect(renderToString(<EndFailedScreen retrying={true} onRetry={noop} onHome={noop} />)).toBe(
      '<main class="screen error-screen"><h1>Session report not saved</h1><p class="error-message">The session report could not be saved. Retry the save, or go back to Home.</p><div class="report-actions"><button type="button" class="end-failed-retry" disabled="">Retry</button><button type="button" class="button-outline">Back to Home</button></div></main>',
    );
  });
});
