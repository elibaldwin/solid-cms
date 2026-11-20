/** The Ledger's mark: a lighthouse beam over three lines of type. Drawn in the current text color. */
export default function Logo() {
  return (
    <svg class="ledger-logo" viewBox="0 0 48 48" width="40" height="40" aria-hidden="true">
      <path d="M24 4 L29 12 L19 12 Z" fill="currentColor" />
      <rect x="20" y="12" width="8" height="18" fill="currentColor" />
      <path d="M28 14 L44 9 L44 19 Z" fill="currentColor" opacity="0.35" />
      <rect x="6" y="33" width="36" height="3" fill="currentColor" />
      <rect x="6" y="38.5" width="28" height="3" fill="currentColor" />
      <rect x="6" y="44" width="32" height="3" fill="currentColor" />
    </svg>
  );
}
