import { useLayoutEffect, useRef, useState } from 'react';
import { referenceSizeOf } from '../../advice/preflop';
import type { ReferenceSize } from '../../advice/preflop-chart';
import { LINE_UP_PRESETS, type LineUpPreset } from '../../bots/lineup';
import {
  BOT_STYLES,
  botsClockwise,
  buyIn,
  CASH_STAKES,
  configForGameType,
  configForLineUp,
  configWithSeatStyles,
  randomBotStyles,
  type BotStyle,
  type GameType,
  type SessionConfig,
  type Speed,
  SPEEDS,
  type Stake,
  TABLE_SIZES,
} from '../../table/session';
import { configPrefill, type LastConfig } from '../../table/last-config';
import { dollars } from '../../table/money';
import { SPEED_LABELS } from '../speed-labels';
import { useHeadingFocus } from '../useHeadingFocus';
import { EndSessionDialog, type EndPrompt } from './EndSessionDialog';

export interface GameConfigScreenProps {
  readonly config: SessionConfig;
  /** Also gets the chosen preset, which a Custom config does not carry (TASK-2.10 D-4). */
  readonly onStart: (config: SessionConfig, preset: LineUpPreset) => void;
  readonly onCancel: () => void;
  /** TASK-2.7: while set, the dialog asking to end the paused session is shown. */
  readonly endPrompt?: EndPrompt | null;
  /** TASK-2.10: the last started session's choices; null or omitted shows `config`'s values. */
  readonly last?: LastConfig | null;
}

const GAME_TYPES: readonly GameType[] = ['cash', 'sit-and-go'];
const GAME_TYPE_LABELS: Record<GameType, string> = {
  cash: 'Cash game',
  'sit-and-go': 'Sit-and-go',
};
const STYLE_LABELS: Record<BotStyle, string> = {
  TAG: 'Tight-aggressive',
  'Calling station': 'Calling station',
  Maniac: 'Maniac',
  Rock: 'Rock',
};
const TABLE_SIZE_NAMES: Partial<Record<number, string>> = {
  2: 'heads-up',
  6: '6-max',
  10: 'full ring',
};

function playersLabel(players: number): string {
  const name = TABLE_SIZE_NAMES[players];
  return name === undefined ? String(players) : `${players} (${name})`;
}

const REFERENCE_SIZE_TABLE: Record<ReferenceSize, number> = {
  'heads-up': 2,
  '6-max': 6,
  'full-ring': 10,
};

/** REQ-005.3/005.4: the approximate-advice note, or null at 2, 6, 9 and 10 players. */
function playersNote(players: number): string | null {
  if ([2, 6, 9, 10].includes(players)) return null;
  const reference = REFERENCE_SIZE_TABLE[referenceSizeOf(players)];
  return `Advice will be approximate (based on ${TABLE_SIZE_NAMES[reference]}).`;
}

const stakeKey = (stake: Stake): string => `${stake.smallBet}/${stake.bigBet}`;

type Field = readonly [string, React.ReactNode, React.ReactNode];

const isBotStyle = (value: string): value is BotStyle =>
  (BOT_STYLES as readonly string[]).includes(value);
// TASK-2.9 D-1: one 1-word CSPRNG draw per bot seat (never a 4-word replay-code request).
const cryptoWord = (): number => globalThis.crypto.getRandomValues(new Uint32Array(1))[0] as number;

/** Summary of `config` (TASK-2.1 D-6) plus the game-type (TASK-2.4 D-4), players (TASK-2.2 D-1), stake
 *  (TASK-2.3 D-1), line-up (TASK-2.5), per-seat style (TASK-2.8) and speed (TASK-2.11) choices; Start game hands over the chosen
 *  size seated with the chosen line-up and seat edits, the chosen game type, and the chosen stake for a cash
 *  game. */
export function GameConfigScreen({
  config,
  onStart,
  onCancel,
  endPrompt,
  last,
}: GameConfigScreenProps): React.JSX.Element {
  const heading = useHeadingFocus(true);
  const start = useRef<HTMLButtonElement>(null);
  // TASK-2.21 D-2: a failed end clears the prompt without a native close, so focus Start game here.
  const prompted = useRef(false);
  const shown = Boolean(endPrompt);
  useLayoutEffect(() => {
    if (shown) prompted.current = true;
    else if (prompted.current) {
      prompted.current = false;
      start.current?.focus();
    }
  }, [shown]);
  // TASK-2.10 D-3: the initial state, from `last` or from `config` (read once on mount).
  const [prefill] = useState(() => configPrefill(config, last ?? null));
  const [gameType, setGameType] = useState<GameType>(prefill.gameType);
  const [stake, setStake] = useState<Stake>(prefill.stake);
  const [players, setPlayers] = useState(prefill.players);
  const [preset, setPreset] = useState<LineUpPreset>(prefill.preset);
  // TASK-2.8 A-2: per-seat style edits; a preset or players change discards them.
  const [edits, setEdits] = useState<Readonly<Record<number, BotStyle>>>(prefill.edits);
  // TASK-2.11 D-4: starts at the config's speed (the Settings default), never the last session's.
  const [speed, setSpeed] = useState<Speed>(config.speed);
  // TASK-2.9 A-1: a randomise replaces every edit; later row edits apply on top.
  const seated = configWithSeatStyles(configForLineUp(config, players, preset), preset, edits);
  const note = playersNote(players);
  const stack = buyIn(stake);
  const gameTypeChoice = (
    <div role="radiogroup" aria-labelledby="config-game-type" className="config-choice">
      {GAME_TYPES.map((value) => (
        <label key={value}>
          <input
            type="radio"
            name="game-type"
            value={value}
            checked={gameType === value}
            onChange={() => setGameType(value)}
          />
          {GAME_TYPE_LABELS[value]}
        </label>
      ))}
    </div>
  );
  const speedChoice = (
    <div role="radiogroup" aria-labelledby="config-speed" className="config-choice">
      {SPEEDS.map((value) => (
        <label key={value}>
          <input
            type="radio"
            name="speed"
            value={value}
            checked={speed === value}
            onChange={() => setSpeed(value)}
          />
          {SPEED_LABELS[value]}
        </label>
      ))}
    </div>
  );
  const playersChoice = (
    <>
      <select
        id="config-players"
        value={String(players)}
        aria-describedby={note === null ? undefined : 'config-players-note'}
        onChange={(event) => {
          const chosen = Number(event.target.value);
          if (TABLE_SIZES.includes(chosen)) {
            setPlayers(chosen);
            setEdits({});
          }
        }}
      >
        {TABLE_SIZES.map((n) => (
          <option key={n} value={String(n)}>
            {playersLabel(n)}
          </option>
        ))}
      </select>
      {note !== null && (
        <p id="config-players-note" className="config-note">
          {note}
        </p>
      )}
    </>
  );
  const stakeSelect = (
    <select
      id="config-stake"
      value={stakeKey(stake)}
      onChange={(event) => {
        const chosen = CASH_STAKES.find((s) => stakeKey(s) === event.target.value);
        if (chosen !== undefined) setStake(chosen);
      }}
    >
      {CASH_STAKES.map((s) => (
        <option key={stakeKey(s)} value={stakeKey(s)}>
          {`${dollars(s.smallBet)} / ${dollars(s.bigBet)}`}
        </option>
      ))}
    </select>
  );
  const cashFields: readonly Field[] = [
    ['stake', <label htmlFor="config-stake">Stakes (small bet / big bet)</label>, stakeSelect],
    ['buy-in', 'Buy-in', `${dollars(stack)} (${stack / stake.bigBet} big bets)`],
  ];
  const fields: readonly Field[] = [
    ['game', <span id="config-game-type">Game type</span>, gameTypeChoice],
    ['players', <label htmlFor="config-players">Players at the table</label>, playersChoice],
    ...(gameType === 'cash' ? cashFields : []),
    ['speed', <span id="config-speed">Speed</span>, speedChoice],
  ];
  const bots = botsClockwise(seated);

  return (
    <main className="screen">
      <header className="config-header">
        <button type="button" className="link-button" onClick={onCancel}>
          ← Home
        </button>
        <h1 ref={heading}>New game</h1>
      </header>
      <div className="config-panels">
        <section className="panel" aria-labelledby="config-session">
          <h2 id="config-session" className="visually-hidden">
            Session
          </h2>
          <dl className="config-fields">
            {fields.map(([key, label, value]) => (
              <div key={key}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section className="panel" aria-labelledby="config-opponents">
          <div className="config-opponents-header">
            <h2 id="config-opponents">Opponents</h2>
            <button
              type="button"
              className="button-outline"
              onClick={() => setEdits(randomBotStyles(seated, cryptoWord))}
            >
              Randomise line-up
            </button>
          </div>
          <div
            role="radiogroup"
            aria-labelledby="config-lineup"
            className="config-choice config-lineup"
          >
            <span id="config-lineup">Line-up</span>
            {LINE_UP_PRESETS.map((value) => (
              <label key={value}>
                <input
                  type="radio"
                  name="line-up"
                  value={value}
                  checked={preset === value}
                  onChange={() => {
                    setPreset(value);
                    setEdits({});
                  }}
                />
                {value}
              </label>
            ))}
          </div>
          <ul className="config-seats">
            {bots.map((s, i) => (
              <li key={s.seat}>
                <span className="seat-label">Seat {i + 1}</span>
                <span className="seat-name">{s.name}</span>
                <label className="config-style">
                  Style
                  <select
                    aria-label={`Style for ${s.name}`}
                    value={s.style ?? undefined}
                    onChange={(event) => {
                      const chosen = event.target.value;
                      if (isBotStyle(chosen)) setEdits({ ...edits, [s.seat]: chosen });
                    }}
                  >
                    {BOT_STYLES.map((v) => (
                      <option key={v} value={v}>
                        {STYLE_LABELS[v]}
                      </option>
                    ))}
                  </select>
                </label>
              </li>
            ))}
            <li>
              <span className="seat-label">You</span>
              <span>Seat chosen at random each session</span>
            </li>
          </ul>
        </section>
      </div>
      <div className="config-actions">
        <button type="button" className="button-outline" onClick={onCancel}>
          Cancel
        </button>
        <button
          ref={start}
          type="button"
          className="button-primary"
          onClick={() => onStart({ ...configForGameType(seated, gameType, stake), speed }, preset)}
        >
          Start game
        </button>
      </div>
      {endPrompt && (
        <EndSessionDialog
          {...endPrompt}
          // WebKit does not focus a clicked button, so the dialog cannot restore focus to it by itself (A-2).
          onCancel={() => {
            start.current?.focus();
            endPrompt.onCancel();
          }}
        />
      )}
    </main>
  );
}
