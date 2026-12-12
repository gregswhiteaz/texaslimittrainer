import { useEffect, useRef, useState } from 'react';
import {
  ALL_TRENDS,
  DEFAULT_GROUPING,
  filteredStatisticsView,
  type StatisticsView,
  type TrendData,
  type TrendFilter,
  type TrendGrouping,
} from '../stats/trends';
import type { LineUpPreset } from '../bots/lineup';
import { launchUpdateNotice } from '../pwa/update-notice';
import { sharedHandStore } from '../storage/hand-store';
import { homeSnapshot, isFirstUse } from '../table/home-snapshot';
import { lastConfigOf, type LastConfig } from '../table/last-config';
import { configWithSeating, drawSeating, type SessionConfig } from '../table/session';
import { restoreObserved, restoreSession, type SessionRecord } from '../table/session-record';
import type { SessionReport } from '../table/session-report';
import { DEFAULT_SETTINGS, gameConfigDefaults, type Settings } from '../table/settings';
import { resumeSummary } from '../table/table-view';
import { CardBackContext, DeckColoursContext } from './cards/PlayingCard';
import { GameConfigScreen } from './config/GameConfigScreen';
import { endLeftSession, type EndOutcome } from './end-left-session';
import { EndFailedScreen } from './error/EndFailedScreen';
import { HomeScreen } from './home/HomeScreen';
import { ReportScreen } from './report/ReportScreen';
import { createSettingsSaver } from './settings/settings-save';
import {
  cardBackOf,
  deckColoursOf,
  SettingsScreen,
  showsStorageWarning,
} from './settings/SettingsScreen';
import { StatisticsScreen } from './stats/StatisticsScreen';
import { TableScreen } from './table/TableScreen';
import { tableWritesSettled, type ResumedSession } from './table/useTableSession';

/** In-app screens (A-1); only Leave table stores something (it ends the session). Only opening the Table
 *  adds a history entry, so browser Back on the Table pauses to Home (TASK-2.14 D-2); see
 *  docs/ui/navigation.md. */
type Screen =
  | { readonly name: 'home'; readonly returned: boolean }
  | { readonly name: 'config' }
  | { readonly name: 'table'; readonly config: SessionConfig }
  | { readonly name: 'table'; readonly resume: ResumedSession }
  | { readonly name: 'ending'; readonly sessionId: string }
  | { readonly name: 'report'; readonly report: SessionReport }
  // view: undefined while the read is pending, null if it failed (TASK-11.1 A-10, D-7), with no data yet.
  // Once read, data holds every stored hand and view is computed from its hands matching filter (TASK-11.4 D-4),
  // grouped by grouping (TASK-11.5), through filteredStatisticsView (TASK-11.13 D-3).
  | {
      readonly name: 'stats';
      readonly view: undefined | null;
      readonly filter: TrendFilter;
      readonly grouping: TrendGrouping;
    }
  | {
      readonly name: 'stats';
      readonly view: StatisticsView;
      readonly data: TrendData;
      readonly filter: TrendFilter;
      readonly grouping: TrendGrouping;
    }
  | { readonly name: 'settings' };

/** undefined while Home's read is pending (A-4); reset on leaving Home so a return reads it again. */
type Paused = { readonly record: SessionRecord; readonly summary: string } | null | undefined;

/** TASK-2.7: the open end-session dialog of Game Config, for the paused session `sessionId`. */
type EndPromptState = {
  readonly config: SessionConfig;
  readonly preset: LineUpPreset;
  readonly sessionId: string;
  readonly summary: string;
  readonly handsPlayed: number;
  readonly ending: boolean;
} | null;

/** Opaque per-push key for a Table history entry: 32 hex characters from 16 CSPRNG bytes, so keys differ
 *  across loads of the page even under a faked clock (TASK-2.20 D-2). */
function newTableKey(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}
/** TASK-2.13 D-2: a word source for drawSeating that refills from one 2-word CSPRNG request whenever empty. */
function seatingWords(): () => number {
  const buffer: number[] = [];
  return () => {
    if (buffer.length === 0) buffer.push(...globalThis.crypto.getRandomValues(new Uint32Array(2)));
    return buffer.shift() as number;
  };
}
/** The key of the Table entry this page load pushed last. Module-level so it survives AppRoot's remount of App
 *  (TASK-2.20 A-5). */
let lastTableKey: string | null = null;
const entryKey = (state: unknown): unknown =>
  typeof state === 'object' && state !== null
    ? (state as { tlhTable?: unknown }).tlhTable
    : undefined;

/** `returned`: the first Home focuses its heading, as after Return Home from the error screen (TASK-13.1). */
export default function App({
  returned = false,
}: { readonly returned?: boolean } = {}): React.JSX.Element {
  const [screen, setScreen] = useState<Screen>({ name: 'home', returned });
  const [paused, setPaused] = useState<Paused>(undefined);
  const [endPrompt, setEndPrompt] = useState<EndPromptState>(null);
  // undefined until the launch read settles (TASK-12.2 A-1), DEFAULT_SETTINGS if it fails (A-2).
  const [settings, setSettings] = useState<Settings | undefined>(undefined);
  // TASK-12.11: true after the latest settings save failed; cleared by the next change and on opening Settings.
  const [settingsSaveFailed, setSettingsSaveFailed] = useState(false);
  // TASK-12.9: undefined until the first read settles (A-2); then the last read result, null if the read failed.
  const [persistentStorage, setPersistentStorage] = useState<boolean | null | undefined>(undefined);
  // TASK-2.10: undefined until the launch read settles (A-6), null when none is stored or the read failed.
  const [lastConfig, setLastConfig] = useState<LastConfig | null | undefined>(undefined);
  const saver = useRef(
    createSettingsSaver((next) => sharedHandStore().writeSettings(next), DEFAULT_SETTINGS),
  );
  // D-2: bumped by every Start game and every leave of Game Config; a click-time read acts only if current.
  const startRequest = useRef(0);
  // The shown Table's history key; null while another screen is shown. Set in the handlers that change screen.
  const tableKey = useRef<string | null>(null);
  // The ending screen this App has started ending, so StrictMode's second effect run (same object) does not
  // end it twice, while each Leave table (a new object) does, even for a resumed session id.
  const endingScreen = useRef<Extract<Screen, { name: 'ending' }> | null>(null);
  // TASK-13.15 D-4: the failed end of the shown ending screen, kept apart so the ending effect never re-runs.
  const [endFailure, setEndFailure] = useState<{
    readonly sessionId: string;
    readonly endedAt: Date;
    readonly retrying: boolean;
  } | null>(null);
  // The Retry in flight on the shown failure screen; Back to Home drops it, so its late outcome is ignored.
  const endRetry = useRef<object | null>(null);
  // TASK-13.8 A-5: the update notice shows on the launch's first Home only, so not after Return Home either.
  const [updatedTo, setUpdatedTo] = useState<string | null>(null);
  const [leftFirstHome, setLeftFirstHome] = useState(returned);
  if (screen.name !== 'home' && !leftFirstHome) setLeftFirstHome(true);
  useEffect(() => {
    let cancelled = false;
    void launchUpdateNotice().then((version) => {
      if (!cancelled) setUpdatedTo(version);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    sharedHandStore()
      .readSettings()
      .then(
        (stored) => {
          if (cancelled) return;
          saver.current.setSaved(stored);
          setSettings(stored);
        },
        (error: unknown) => {
          if (cancelled) return;
          console.error('Settings could not be read', error);
          saver.current.setSaved(DEFAULT_SETTINGS);
          setSettings(DEFAULT_SETTINGS);
        },
      );
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    sharedHandStore()
      .readLastConfig()
      .then(
        (stored) => {
          if (!cancelled) setLastConfig((current) => (current === undefined ? stored : current));
        },
        (error: unknown) => {
          if (cancelled) return;
          console.error('Last configuration could not be read', error);
          setLastConfig((current) => (current === undefined ? null : current));
        },
      );
    return () => {
      cancelled = true;
    };
  }, []);

  // TASK-4.3 D-2: the action log's collapsed state; a toggle before the launch read settles wins (A-5).
  const [logCollapsed, setLogCollapsed] = useState(false);
  const logTouched = useRef(false);
  useEffect(() => {
    let cancelled = false;
    sharedHandStore()
      .readActionLogCollapsed()
      .then(
        (stored) => {
          if (!cancelled && stored !== null && !logTouched.current) setLogCollapsed(stored);
        },
        (error: unknown) => {
          if (!cancelled) console.error('Action log preference could not be read', error);
        },
      );
    return () => {
      cancelled = true;
    };
  }, []);
  const changeLogCollapsed = (next: boolean): void => {
    logTouched.current = true;
    setLogCollapsed(next);
    void sharedHandStore()
      .writeActionLogCollapsed(next)
      .catch((error: unknown) => {
        console.error('Action log preference could not be saved', error);
      });
  };

  const onHome = screen.name === 'home';
  useEffect(() => {
    if (!onHome) return undefined;
    let cancelled = false;
    tableWritesSettled()
      .then(() => sharedHandStore().pausedSession())
      .then(
        ({ session, rejected }) => {
          if (cancelled) return;
          for (const error of rejected) console.error('Session record could not be read', error);
          setPaused(session && { record: session, summary: resumeSummary(session) });
        },
        (error: unknown) => {
          if (cancelled) return;
          console.error('Paused session could not be read', error);
          setPaused(null);
        },
      );
    return () => {
      cancelled = true;
    };
  }, [onHome]);

  // TASK-2.16 D-3: the latest stored report, read for the Home screen object it is shown on, so a stale result
  // never shows on a later Home. Reports are write-once, so the one read also serves Open session report (A-7).
  const home = screen.name === 'home' ? screen : null;
  const [lastRead, setLastRead] = useState<{
    readonly home: Screen;
    readonly report: SessionReport | null;
    readonly firstUse: boolean;
  } | null>(null);
  useEffect(() => {
    if (home === null) return undefined;
    let cancelled = false;
    // TASK-5.12: a sit-and-go left before its report opened is ended first, so its report is read here.
    tableWritesSettled()
      .then(() =>
        sharedHandStore()
          .endFinishedSessions()
          .then(
            ({ rejected }) => {
              for (const error of rejected) console.error('Session could not be ended', error);
            },
            (error: unknown) => console.error('Finished sessions could not be ended', error),
          ),
      )
      .then(() => sharedHandStore().latestReport())
      .then(
        (latest) => {
          if (cancelled) return;
          for (const error of latest.rejected)
            console.error('Session report could not be read', error);
          setLastRead({ home, report: latest.report, firstUse: isFirstUse(latest) });
        },
        (error: unknown) => {
          if (cancelled) return;
          console.error('Last session could not be read', error);
          setLastRead({ home, report: null, firstUse: false });
        },
      );
    return () => {
      cancelled = true;
    };
  }, [home]);
  const lastReport = lastRead !== null && lastRead.home === screen ? lastRead.report : undefined;
  const firstUse = lastRead !== null && lastRead.home === screen && lastRead.firstUse;

  const onStats = screen.name === 'stats';
  useEffect(() => {
    if (!onStats) return undefined;
    let cancelled = false;
    tableWritesSettled()
      .then(() => sharedHandStore().trendData())
      .then(
        (data) => {
          if (!cancelled) {
            setScreen({
              name: 'stats',
              data,
              filter: ALL_TRENDS,
              grouping: DEFAULT_GROUPING,
              view: filteredStatisticsView(data, ALL_TRENDS, DEFAULT_GROUPING),
            });
          }
        },
        (error: unknown) => {
          if (cancelled) return;
          console.error('Statistics could not be read', error);
          setScreen({ name: 'stats', filter: ALL_TRENDS, grouping: DEFAULT_GROUPING, view: null });
        },
      );
    return () => {
      cancelled = true;
    };
  }, [onStats]);

  // Leave table ends the session here, after the Table has unmounted: every passive effect of earlier
  // commits (including the one that queues the last hand's write) has run, so tableWritesSettled() covers
  // every table write and endSession runs after all of them (A-4, A-5).
  // A failed end keeps the ending screen and shows EndFailedScreen; Retry ends again at the same endedAt.
  const applyEnd = (outcome: EndOutcome, sessionId: string, endedAt: Date): void => {
    if (outcome.kind === 'failed') {
      setEndFailure({ sessionId, endedAt, retrying: false });
      return;
    }
    setEndFailure(null);
    setScreen(
      outcome.kind === 'home'
        ? { name: 'home', returned: true }
        : { name: 'report', report: outcome.report },
    );
  };
  const ending = screen.name === 'ending' ? screen : null;
  useEffect(() => {
    if (ending === null || endingScreen.current === ending) return;
    endingScreen.current = ending;
    void tableWritesSettled().then(async () => {
      const endedAt = new Date();
      applyEnd(
        await endLeftSession(sharedHandStore(), ending.sessionId, endedAt),
        ending.sessionId,
        endedAt,
      );
    });
  }, [ending]);

  /** Retry on EndFailedScreen: one attempt at a time, even for two clicks in one task (A-4). */
  const retryEnd = (): void => {
    if (endFailure === null || endRetry.current !== null) return;
    const { sessionId, endedAt } = endFailure;
    const attempt = {};
    endRetry.current = attempt;
    setEndFailure({ sessionId, endedAt, retrying: true });
    void endLeftSession(sharedHandStore(), sessionId, endedAt).then((outcome) => {
      // After Back to Home the stored session is already right (ended if saved, paused if not): leave the
      // screen the user is on.
      if (endRetry.current !== attempt) return;
      endRetry.current = null;
      applyEnd(outcome, sessionId, endedAt);
    });
  };

  const endFailedHome = (): void => {
    endRetry.current = null;
    setEndFailure(null);
    setScreen({ name: 'home', returned: true });
  };

  useEffect(() => {
    const onPopState = (event: PopStateEvent): void => {
      if (tableKey.current === null) {
        // Forward onto this load's stale Table entry: step back off it, so one Back leaves the app (D-3).
        if (lastTableKey !== null && entryKey(event.state) === lastTableKey) history.back();
        return;
      }
      if (entryKey(event.state) === tableKey.current) return;
      tableKey.current = null;
      setPaused(undefined);
      setScreen({ name: 'home', returned: true });
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const openTable = (table: Extract<Screen, { name: 'table' }>): void => {
    const key = newTableKey();
    const current = entryKey(history.state);
    // An earlier page load's Table entry is current after a reload on the Table: replace it rather than push above
    // it, so no stale Table entry remains and one Back from Home leaves the app (TASK-2.22 D-1). This load's own
    // entry can still be current while closeTable's history.back() is pending; pushing then keeps that Back's target.
    if (typeof current === 'string' && current !== lastTableKey)
      history.replaceState({ tlhTable: key }, '');
    else history.pushState({ tlhTable: key }, '');
    lastTableKey = key;
    tableKey.current = key;
    setScreen(table);
  };

  /** Steps back off the Table's history entry and forgets it, so popstate and a second leave are ignored. */
  const closeTable = (): void => {
    if (entryKey(history.state) === tableKey.current) history.back();
    tableKey.current = null;
    setPaused(undefined);
  };

  /** The Home control: pauses to Home, writing nothing (A-1). */
  const goHome = (): void => {
    closeTable();
    setScreen({ name: 'home', returned: true });
  };

  /** Leave table: shows the ending screen, whose effect ends the session once its writes settle, then shows
   *  its report, Home if it had no completed hand, or EndFailedScreen if it could not be ended (A-4, A-5). */
  const leave = (sessionId: string): void => {
    if (tableKey.current === null) return;
    closeTable();
    setEndFailure(null);
    setScreen({ name: 'ending', sessionId });
  };

  const resume = (record: SessionRecord): void => {
    let table;
    let observed;
    try {
      table = restoreSession(record);
      observed = restoreObserved(record);
    } catch (error) {
      console.error('Session could not be resumed', error);
      setPaused(null);
      return;
    }
    setPaused(undefined);
    openTable({
      name: 'table',
      resume: {
        table,
        sessionId: record.sessionId,
        startedAt: new Date(record.startedAt),
        observed,
        playingMs: record.playingMs ?? 0,
      },
    });
  };

  /** Opens a new session's Table at a freshly drawn seat and button (TASK-2.13) and saves its choices as the
   *  last configuration; a failed save only logs (TASK-2.10 A-2, A-7). */
  const startTable = (config: SessionConfig, preset: LineUpPreset): void => {
    const seated = configWithSeating(config, drawSeating(config, seatingWords()));
    const last = lastConfigOf(config, preset);
    setLastConfig(last);
    void sharedHandStore()
      .writeLastConfig(last)
      .catch((error: unknown) => console.error('Last configuration could not be saved', error));
    openTable({ name: 'table', config: seated });
  };

  /** Start game: reads the paused session at click time (A-3). None → opens the Table; otherwise asks first. */
  const startGame = (config: SessionConfig, preset: LineUpPreset): void => {
    const request = ++startRequest.current;
    tableWritesSettled()
      .then(() => sharedHandStore().pausedSession())
      .then(
        ({ session }) => {
          if (request !== startRequest.current) return;
          if (session === null) {
            startTable(config, preset);
            return;
          }
          setEndPrompt({
            config,
            preset,
            sessionId: session.sessionId,
            summary: resumeSummary(session),
            handsPlayed: session.handsPlayed,
            ending: false,
          });
        },
        (error: unknown) => {
          if (request !== startRequest.current) return;
          console.error('Paused session could not be read', error);
          startTable(config, preset);
        },
      );
  };

  /** End session and start: ends the paused session (and older unended ones, A-1) before the new Table writes
   *  its start record, then opens it. A failure ending the paused session starts nothing (A-5). */
  const confirmEnd = (): void => {
    if (endPrompt === null || endPrompt.ending) return;
    const prompt = endPrompt;
    setEndPrompt({ ...prompt, ending: true });
    tableWritesSettled()
      .then(() => sharedHandStore().endPausedSessions(prompt.sessionId, new Date()))
      .then(
        ({ rejected }) => {
          for (const error of rejected) console.error('Session could not be ended', error);
          setEndPrompt(null);
          startTable(prompt.config, prompt.preset);
        },
        (error: unknown) => {
          console.error('Paused session could not be ended', error);
          setEndPrompt(null);
        },
      );
  };

  const cancelEnd = (): void => {
    if (endPrompt?.ending) return;
    setEndPrompt(null);
  };

  /** Every way into Statistics (Home, the Session report) opens it with the default filters and grouping
   *  (TASK-11.4 D-5, TASK-11.6 D-2). */
  const openStatistics = (): void => {
    setPaused(undefined);
    setScreen({ name: 'stats', view: undefined, filter: ALL_TRENDS, grouping: DEFAULT_GROUPING });
  };

  /** Shows the change at once, then saves it. If the latest save fails, the value goes back to the last saved
   *  one and Settings shows a message (TASK-12.11); every failed save is logged. */
  const changeSettings = (next: Settings): void => {
    setSettings(next);
    setSettingsSaveFailed(false);
    void saver.current.save(next).then((outcome) => {
      if (outcome.kind === 'saved') return;
      if (outcome.kind === 'failed') {
        console.error('Settings could not be saved', outcome.error);
        setSettings(outcome.revertTo);
        setSettingsSaveFailed(true);
      } else if ('error' in outcome) {
        console.error('Settings could not be saved', outcome.error);
      }
    });
  };

  /** TASK-12.9: reads the recorded persistent-storage answer each time Settings or its overlay opens. */
  const checkPersistentStorage = (): void => {
    sharedHandStore()
      .readPersistentStorage()
      .then(setPersistentStorage, (error: unknown) => {
        console.error('Persistent storage could not be checked', error);
        setPersistentStorage(null);
      });
  };

  /** TASK-12.4: once every table write has settled, deletes all stored data in one transaction, then resets
   *  what App holds and shows Home in its first-use state. Rejects, changing nothing, if the delete fails. */
  const resetAllData = async (): Promise<void> => {
    await tableWritesSettled();
    try {
      await sharedHandStore().deleteAllData();
    } catch (error) {
      console.error('Data could not be deleted', error);
      throw error;
    }
    startRequest.current++;
    setEndPrompt(null);
    saver.current.setSaved(DEFAULT_SETTINGS);
    setSettings(DEFAULT_SETTINGS);
    setSettingsSaveFailed(false);
    setLastConfig(null);
    logTouched.current = false;
    setLogCollapsed(false);
    setPersistentStorage(undefined);
    if (tableKey.current !== null) closeTable();
    setPaused(undefined);
    setScreen({ name: 'home', returned: true });
  };

  const content = ((): React.JSX.Element => {
    switch (screen.name) {
      case 'home':
        return (
          <HomeScreen
            focusHeading={screen.returned}
            updatedTo={leftFirstHome ? null : updatedTo}
            onNewGame={() => {
              setPaused(undefined);
              setScreen({ name: 'config' });
            }}
            paused={paused && { summary: paused.summary }}
            onResume={paused ? () => resume(paused.record) : undefined}
            onStatistics={openStatistics}
            onSettings={() => {
              setPaused(undefined);
              setSettingsSaveFailed(false);
              checkPersistentStorage();
              setScreen({ name: 'settings' });
            }}
            lastSession={lastReport && homeSnapshot(lastReport)}
            firstUse={firstUse}
            onOpenReport={
              lastReport
                ? () => {
                    setPaused(undefined);
                    setScreen({ name: 'report', report: lastReport });
                  }
                : undefined
            }
          />
        );
      case 'config':
        // TASK-2.10 A-6, TASK-2.11 A-1: the screen reads its initial state once, so it mounts only after both
        // launch reads settle.
        if (lastConfig === undefined || settings === undefined)
          return <main className="screen" aria-busy="true"></main>;
        return (
          <GameConfigScreen
            config={gameConfigDefaults(settings)}
            last={lastConfig}
            onCancel={() => {
              startRequest.current++;
              setEndPrompt(null);
              setScreen({ name: 'home', returned: true });
            }}
            onStart={startGame}
            endPrompt={
              endPrompt && {
                summary: endPrompt.summary,
                handsPlayed: endPrompt.handsPlayed,
                ending: endPrompt.ending,
                onConfirm: confirmEnd,
                onCancel: cancelEnd,
              }
            }
          />
        );
      case 'table':
        return (
          <TableScreen
            {...('resume' in screen ? { resume: screen.resume } : { config: screen.config })}
            onLeave={leave}
            onHome={goHome}
            autoOpenReview={(settings ?? DEFAULT_SETTINGS).autoOpenReview}
            showOpponentStyles={(settings ?? DEFAULT_SETTINGS).showOpponentStyles}
            botBanter={(settings ?? DEFAULT_SETTINGS).botBanter}
            logCollapsed={logCollapsed}
            onLogCollapsedChange={changeLogCollapsed}
            settingsOverlay={{
              settings,
              saveFailed: settingsSaveFailed,
              onSettingsChange: changeSettings,
              onOpen: () => {
                setSettingsSaveFailed(false);
                checkPersistentStorage();
              },
              storageWarning: showsStorageWarning(persistentStorage),
              onResetAll: resetAllData,
            }}
          />
        );
      case 'ending':
        return endFailure !== null && endFailure.sessionId === screen.sessionId ? (
          <EndFailedScreen
            retrying={endFailure.retrying}
            onRetry={retryEnd}
            onHome={endFailedHome}
          />
        ) : (
          <main className="screen" aria-busy="true"></main>
        );
      case 'report':
        return (
          <ReportScreen
            report={screen.report}
            onHome={() => setScreen({ name: 'home', returned: true })}
            onStatistics={openStatistics}
          />
        );
      case 'stats': {
        const loaded = 'data' in screen ? screen : null;
        return (
          <StatisticsScreen
            view={screen.view}
            onHome={() => setScreen({ name: 'home', returned: true })}
            filter={screen.filter}
            grouping={screen.grouping}
            {...(loaded && {
              onFilterChange: (filter: TrendFilter) =>
                setScreen({
                  ...loaded,
                  filter,
                  view: filteredStatisticsView(loaded.data, filter, loaded.grouping),
                }),
              onGroupingChange: (grouping: TrendGrouping) =>
                setScreen({
                  ...loaded,
                  grouping,
                  view: filteredStatisticsView(loaded.data, loaded.filter, grouping),
                }),
            })}
          />
        );
      }
      case 'settings':
        return (
          <SettingsScreen
            onHome={() => setScreen({ name: 'home', returned: true })}
            settings={settings}
            onSettingsChange={changeSettings}
            saveFailed={settingsSaveFailed}
            storageWarning={showsStorageWarning(persistentStorage)}
            onResetAll={resetAllData}
          />
        );
    }
  })();

  return (
    <DeckColoursContext.Provider value={deckColoursOf(settings)}>
      <CardBackContext.Provider value={cardBackOf(settings)}>{content}</CardBackContext.Provider>
    </DeckColoursContext.Provider>
  );
}
