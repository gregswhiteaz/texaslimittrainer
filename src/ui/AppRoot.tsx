import { Component } from 'react';
import { MigrationError, NewerDataError } from '../storage/migrations';
import { sharedAdviceClient } from './advice/advice-client';
import App from './App';
import { ErrorScreen } from './error/ErrorScreen';
import { MigrationErrorScreen } from './error/MigrationErrorScreen';
import { NewerDataScreen } from './error/NewerDataScreen';
import { unexpectedFromErrorEvent, unexpectedFromRejection } from './error/unexpected-error';
import { SplashScreen } from './splash/SplashScreen';
import { launchReady } from './splash/launch';

interface State {
  readonly error: boolean;
  readonly returned: boolean;
  /** TASK-2.12 D-3: the splash shows until the advice worker is ready and (TASK-13.6) the database open, with
   *  every due migration, has settled; set once per page load (A-3). */
  readonly launch: 'loading' | 'failed' | 'ready';
  /** TASK-13.7: the step of a failed stored-data migration; once set, only the migration error screen shows. */
  readonly migration: { readonly from: number; readonly to: number } | null;
  /** TASK-13.8: the stored database is newer than this build; once set, only the newer-data screen shows. */
  readonly newerData: boolean;
}

/**
 * TASK-13.1: shows the error screen in place of the whole app on any render, commit or effect error below it,
 * any window `error` event carrying an error and any unhandled rejection (A-1). Nothing is written, so a
 * paused session resumes from its last completed hand (D-2). While the screen shows, later errors are
 * ignored (A-2).
 */
export class AppRoot extends Component<object, State> {
  override state: State = {
    error: false,
    returned: false,
    launch: 'loading',
    migration: null,
    newerData: false,
  };
  /** Set with the first error and cleared by Return Home, so only that error is logged (A-2, D-4). */
  #showing = false;
  /** Only the latest load attempt may set `launch` (StrictMode double mount, Retry). */
  #loadToken = 0;

  static getDerivedStateFromError(): Partial<State> {
    return { error: true };
  }

  readonly #onError = (event: ErrorEvent): void => {
    const error = unexpectedFromErrorEvent(event);
    if (error !== null) this.#show(error);
  };

  readonly #onRejection = (event: PromiseRejectionEvent): void => {
    this.#show(unexpectedFromRejection(event));
  };

  override componentDidMount(): void {
    window.addEventListener('error', this.#onError);
    window.addEventListener('unhandledrejection', this.#onRejection);
    this.#load();
  }

  override componentWillUnmount(): void {
    this.#loadToken++;
    window.removeEventListener('error', this.#onError);
    window.removeEventListener('unhandledrejection', this.#onRejection);
  }

  override componentDidCatch(error: unknown): void {
    if (this.#showing) return;
    this.#showing = true;
    console.error('Unexpected error', error);
  }

  #show(error: unknown): void {
    if (this.#showing) return;
    this.#showing = true;
    console.error('Unexpected error', error);
    this.setState({ error: true });
  }

  readonly #load = (): void => {
    const token = ++this.#loadToken;
    this.setState({ launch: 'loading' });
    launchReady().then(
      () => {
        if (token !== this.#loadToken) return;
        this.setState({ launch: 'ready' });
      },
      (error: unknown) => {
        if (token !== this.#loadToken) return;
        if (error instanceof MigrationError) {
          // launchReady has logged it (TASK-13.7 A-5).
          this.setState({ migration: { from: error.from, to: error.to } });
          return;
        }
        if (error instanceof NewerDataError) {
          // launchReady has logged it (TASK-13.8 A-6).
          this.setState({ newerData: true });
          return;
        }
        console.error('Strategy data could not be loaded', error);
        this.setState({ launch: 'failed' });
      },
    );
  };

  /** Steps back off the Table's history entry (A-4), starts a fresh advice worker if the old one failed (A-5),
   *  then remounts App on Home with its heading focused. */
  readonly #returnHome = (): void => {
    const state: unknown = history.state;
    if (typeof state === 'object' && state !== null && 'tlhTable' in state) history.back();
    try {
      sharedAdviceClient();
    } catch (error) {
      console.error('Advice worker could not be started', error);
    }
    this.#showing = false;
    this.setState({ error: false, returned: true });
  };

  override render(): React.JSX.Element {
    const { error, returned, launch, migration, newerData } = this.state;
    if (migration !== null) return <MigrationErrorScreen from={migration.from} to={migration.to} />;
    if (newerData) return <NewerDataScreen />;
    if (error) return <ErrorScreen onHome={this.#returnHome} />;
    if (launch === 'ready') return <App returned={returned} />;
    return <SplashScreen failed={launch === 'failed'} onRetry={this.#load} />;
  }
}
