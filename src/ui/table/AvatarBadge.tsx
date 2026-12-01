import { SEAT_BADGE_TEXT, seatBadgeFill } from '../theme';

/** The first two characters of the shown name, case kept (TASK-4.7 A-3). */
export function avatarInitials(name: string): string {
  return Array.from(name).slice(0, 2).join('');
}

/** A bot's initials on its seat's colour; decorative, as the name follows it (A-1). */
export function AvatarBadge({
  seat,
  name,
}: {
  readonly seat: number;
  readonly name: string;
}): React.JSX.Element {
  return (
    <span
      className="seat-avatar"
      data-part="avatar"
      aria-hidden="true"
      style={{ backgroundColor: seatBadgeFill(seat), color: SEAT_BADGE_TEXT }}
    >
      {avatarInitials(name)}
    </span>
  );
}
