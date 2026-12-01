// The Table screen's English copy list (TASK-3.19 AC#3); no test-runner imports.
//
// Maintenance rule: a story that adds or renames Table-screen copy adds or edits one TABLE_COPY entry. If the
// label shows by default, it also adds the id to the SCENE_COPY scenes that show it.
//
// Every entry is literal English text with typed placeholders (see PLACEHOLDERS). The list never imports app
// constants (D-3): a list built from the code can't catch a wrong word in the code.

export const TABLE_COPY = {
  heading: ['TLH Trainer'],
  header: [
    '{game} · {int} players · {amount}/{amount} · Hand #{int}',
    'Sit-and-go · {int} players · Level {int} · {amount}/{amount} · {int} hands to next level · Hand #{int}',
    'Sit-and-go · {int} players · Level {int} · {amount}/{amount} · 1 hand to next level · Hand #{int}',
    'Sit-and-go · {int} players · Level {int} (final) · {amount}/{amount} · Hand #{int}',
  ],
  // TASK-4.9: the session clock line; shown by `<Table>` only, so only the seated scene (a TableScreen) has it.
  clock: ['Played {clock}', 'Played {clock} · {int} hands/hr'],
  speed: ['Speed'],
  rapid: ['Rapid'],
  realistic: ['Realistic'],
  home: ['Home'],
  // TASK-12.3: the header Settings control; in no SCENE_COPY scene, as only the App's Table shows it (A-7).
  settings: ['Settings'],
  leave: ['Leave table'],
  table: ['Table'],
  board: ['Board'],
  seats: ['Seats'],
  pots: ['Pots'],
  pot: ['Pot {amount}'],
  'pot-line': ['{potLabel} {amount}'],
  'seat-name': ['{name}'],
  avatar: ['{initials}'],
  separator: ['·'],
  position: ['{position}'],
  'stack-label': ['Stack'],
  stack: ['{amount}'],
  style: ['{style}'],
  stats: ["{name}'s stats"],
  'dealer-mark': ['D'],
  dealer: ['Dealer button'],
  'to-act': ['To act'],
  street: ['This street {amount}'],
  'chip-amount': ['{amount}'],
  'action-line': [
    'Small blind {amount}',
    'Big blind {amount}',
    'Folded',
    'Checked',
    'Called {amount}',
    'Bet {amount}',
    'Raised to {amount}',
    'Waiting',
  ],
  'your-cards': ['Your cards'],
  card: ['{card}'],
  'face-down': ['Face-down card'],
  'your-actions': ['Your actions'],
  'action-button': [
    'Fold',
    'Check',
    'Call',
    'Raise',
    'Call {amount}',
    'Call all-in {amount}',
    'Bet {amount}',
    'Bet all-in {amount}',
    'Raise to {amount}',
    'Raise all-in to {amount}',
  ],
  hint: ['Hint', 'Hide hint'],
  result: ['Hand over'],
  winners: ['Winners'],
  'pot-winners': ['Pot winners'],
  win: ['You win {amount}', '{name} wins {amount}'],
  'pot-win-line': ['{potWin}'],
  'shown-hands': ['Shown hands'],
  shows: ['You show', '{name} shows'],
  'hand-name': ['{hand}'],
  'shown-cards': ['Your shown cards', "{name}'s cards"],
  'deal-next': ['Deal next hand', 'Continue'],
  'bust-title': ['Out of chips'],
  'bust-text': ['Your stack is $0. Rebuy for {dollars} to keep playing, or leave the table.'],
  rebuy: ['Rebuy'],
  'action-log': ['Action log'],
  'log-toggle': ['Collapse', 'Expand'],
  'log-entry': [
    '{name} posts small blind {amount}',
    '{name} posts small blind {amount} all-in',
    '{name} posts big blind {amount}',
    '{name} posts big blind {amount} all-in',
    '{name} folds',
    '{name} checks',
    '{name} calls {amount}',
    '{name} calls {amount} all-in',
    '{name} bets {amount}',
    '{name} bets {amount} all-in',
    '{name} raises to {amount}',
    '{name} raises to {amount} all-in',
    'You post small blind {amount}',
    'You post small blind {amount} all-in',
    'You post big blind {amount}',
    'You post big blind {amount} all-in',
    'You fold',
    'You check',
    'You call {amount}',
    'You call {amount} all-in',
    'You bet {amount}',
    'You bet {amount} all-in',
    'You raise to {amount}',
    'You raise to {amount} all-in',
    'Flop: {boardCard} {boardCard} {boardCard} (pot {amount})',
    'Turn: {boardCard} (pot {amount})',
    'River: {boardCard} (pot {amount})',
  ],
  // TASK-4.2: bot speech bubbles; in no SCENE_COPY scene, as no default scene shows one.
  'banter-line': [
    'Evening, everyone.',
    'Good luck, all.',
    'Ready when you are.',
    'Interesting.',
    'Noted.',
    'Alright then.',
    'That one went my way.',
    'Patience paid off.',
    'Steady does it.',
    'Well played.',
    'Fair result. Next one.',
    "Can't take them all.",
    'Hi all! Love this game.',
    'Room for one more?',
    'Just here for the fun!',
    'Ooh, exciting!',
    "Now it's a party!",
    "Well, isn't this fun.",
    'Glad I stuck around!',
    'See? Worth a look!',
    'Lucky me!',
    'Had to see it.',
    'Oh well, it was fun.',
    'Curiosity strikes again.',
    "Let's make some noise!",
    "Who's ready for action?",
    "Let's liven this table up!",
    "Oh, it's on now!",
    'Bring it!',
    "Now we're talking!",
    'Boom! Stack them up!',
    'Fortune favours the bold!',
    'Who wants more?',
    'Worth it!',
    'Easy come, easy go!',
    'Shake it off. Again!',
    'Evening.',
    'Hello.',
    'Quiet table, I hope.',
    'Hmm.',
    'I see.',
    'Careful now.',
    'Finally.',
    'Worth the wait.',
    'Slow and steady.',
    'So it goes.',
    'Back to waiting.',
    'Hm. Next.',
  ],
} as const satisfies Record<string, readonly string[]>;

export type CopyId = keyof typeof TABLE_COPY;

/** Regex sources of the placeholders that depend on the rendered table. */
export interface CopyContext {
  /** The table's seat names (bots and You). */
  readonly names: readonly string[];
  readonly gameType: 'cash' | 'sit-and-go';
}

const escape = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const GROUPED = '(0|[1-9]\\d{0,2}(,\\d{3})*)';
const RANKS = 'Two|Three|Four|Five|Six|Seven|Eight|Nine|Ten|Jack|Queen|King|Ace';
const PLURALS = '(twos|threes|fours|fives|sixes|sevens|eights|nines|tens|jacks|queens|kings|aces)';
const HAND = [
  `(${RANKS}) high`,
  `Pair of ${PLURALS}`,
  `Two pair, ${PLURALS} and ${PLURALS}`,
  `Three of a kind, ${PLURALS}`,
  'Straight',
  'Flush',
  `Full house, ${PLURALS} over ${PLURALS}`,
  `Four of a kind, ${PLURALS}`,
  'Straight flush',
].join('|');

function placeholders(ctx: CopyContext): Record<string, string> {
  const amount = ctx.gameType === 'cash' ? `\\$${GROUPED}` : GROUPED;
  const name = `(${ctx.names.map(escape).join('|')})`;
  const winner = `(${name} wins|You win) ${amount}`;
  return {
    amount,
    dollars: `\\$${GROUPED}`,
    int: '\\d+',
    clock: '(\\d+:[0-5]\\d:[0-5]\\d|\\d+:[0-5]\\d)',
    name,
    initials: `(${ctx.names.map((n) => escape(Array.from(n).slice(0, 2).join(''))).join('|')})`,
    game: '(Cash|Sit-and-go)',
    position: '(Small blind|Big blind|Button|Cutoff|Hijack|Under the gun( \\+\\d)?)',
    style: '(TAG|Calling station|Maniac|Rock)',
    potLabel: '(Main pot|Side pot( \\d)?)',
    card: `(${RANKS}) of (clubs|diamonds|hearts|spades)`,
    hand: `(${HAND})`,
    potWin: `${winner}(, ${winner})*`,
    boardCard: '(10|[2-9JQKA])[♣♦♥♠]',
  };
}

/** An anchored pattern for `template`: literal text escaped, each {placeholder} replaced by its pattern. */
export function copyPattern(template: string, ctx: CopyContext): RegExp {
  const patterns = placeholders(ctx);
  const source = template
    .split(/(\{\w+\})/)
    .map((piece) => {
      const key = /^\{(\w+)\}$/.exec(piece)?.[1];
      if (key === undefined) return escape(piece);
      const pattern = patterns[key];
      if (pattern === undefined) throw new Error(`Unknown placeholder ${piece}`);
      return pattern;
    })
    .join('');
  return new RegExp(`^${source}$`);
}

export type Scene = 'seated' | 'preflop' | 'flop' | 'turn' | 'river' | 'showdown' | 'bust';

const BASE: readonly CopyId[] = [
  'header',
  'speed',
  'rapid',
  'realistic',
  'home',
  'leave',
  'table',
  'board',
  'seats',
  'pot',
  'seat-name',
  'avatar',
  'separator',
  'position',
  'stack-label',
  'stack',
  'style',
  'stats',
  'dealer-mark',
  'dealer',
  'action-log',
  'log-toggle',
];
const DECISION: readonly CopyId[] = [
  'action-line',
  'to-act',
  'your-cards',
  'card',
  'face-down',
  'your-actions',
  'action-button',
  'hint',
  'log-entry',
];
const HAND_OVER: readonly CopyId[] = [
  'action-line',
  'your-cards',
  'card',
  'face-down',
  'your-actions',
  'action-button',
  'hint',
  'result',
  'winners',
  'win',
  'hand-name',
  'shown-cards',
  'log-entry',
];

/** The ids each scene must show. */
export const SCENE_COPY: Record<Scene, readonly CopyId[]> = {
  seated: [...BASE, 'heading', 'clock'],
  preflop: [...BASE, ...DECISION, 'street', 'chip-amount'],
  flop: [...BASE, ...DECISION, 'street', 'chip-amount'],
  turn: [...BASE, ...DECISION],
  river: [...BASE, ...DECISION],
  showdown: [...BASE, ...HAND_OVER, 'shown-hands', 'shows', 'deal-next', 'chip-amount'],
  bust: [...BASE, ...HAND_OVER, 'bust-title', 'bust-text', 'rebuy', 'chip-amount'],
};
