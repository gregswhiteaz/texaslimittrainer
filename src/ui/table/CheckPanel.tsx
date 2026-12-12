/** TASK-15.1 D-2/D-5: the square black panel with a green check, shown after a Correct lone preflop fold. It is
 *  hidden from assistive technology, takes no focus and lets clicks through (styles.css). */
export function CheckPanel(): React.JSX.Element {
  return (
    <div className="check-panel" aria-hidden="true">
      <svg viewBox="0 0 24 24" focusable="false">
        <path
          d="M5 12.5 L10 17.5 L19 7"
          fill="none"
          stroke="#34c759"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}
