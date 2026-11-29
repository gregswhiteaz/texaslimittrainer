import type { ChipColour } from '../../table/chips';
import type { BetSide } from '../../table/table-view';
import { BRAND, CHIP_ART } from '../theme';

export function Chip({ colour }: { readonly colour: ChipColour }): React.JSX.Element {
  const { fill, edge } = CHIP_ART[colour];
  return (
    <span
      className="chip"
      data-chip={colour}
      style={{ backgroundColor: fill, borderColor: edge }}
    />
  );
}

export function ChipStack({
  chips,
}: {
  readonly chips: readonly ChipColour[];
}): React.JSX.Element | null {
  if (chips.length === 0) return null;
  return (
    <span className="chip-stack" data-part="chips" aria-hidden="true">
      {chips.map((colour, i) => (
        <Chip key={i} colour={colour} />
      ))}
    </span>
  );
}

/** A seat's bet (in front of the seat, on `side`) or its winnings (at the seat's left, see styles.css). */
export function SeatChips({
  kind,
  chips,
  text,
  side,
}: {
  readonly kind: 'bet' | 'won';
  readonly chips: readonly ChipColour[];
  readonly text: string;
  readonly side?: BetSide;
}): React.JSX.Element {
  return (
    <div className="seat-chips" data-part={kind} data-side={side}>
      <ChipStack chips={chips} />
      <span data-part="chip-amount" aria-hidden="true">
        {text}
      </span>
    </div>
  );
}

export function DealerButton(): React.JSX.Element {
  return (
    <span data-part="dealer" className="dealer-button">
      <svg
        aria-hidden="true"
        focusable="false"
        width="22"
        height="22"
        viewBox="0 0 22 22"
        data-art="dealer"
      >
        <circle cx="11" cy="11" r="10" fill="#FAFAF7" stroke={BRAND.chipSilver} strokeWidth="2" />
        <circle cx="11" cy="11" r="7.5" fill="none" stroke={BRAND.chipSilver} strokeWidth="0.75" />
        <text
          x="11"
          y="15"
          textAnchor="middle"
          fill="#111111"
          fontSize="11"
          fontWeight="700"
          fontFamily="system-ui, sans-serif"
        >
          D
        </text>
      </svg>
      <span className="visually-hidden">Dealer button</span>
    </span>
  );
}
