import { getHint } from '../../lib/fieldHints'

function resolveHintText(hint, hintKey) {
  return hint ?? (hintKey ? getHint(hintKey) : undefined)
}

/** Standalone ? tooltip for controls that cannot use a separate label row. */
export function HintIcon({ hint, hintKey, className = '' }) {
  const resolvedHint = resolveHintText(hint, hintKey)
  if (!resolvedHint) return null
  return (
    <span
      className={`field-hint-trigger ${className}`.trim()}
      tabIndex={0}
      role="note"
      aria-label={resolvedHint}
      data-hint={resolvedHint}
    >
      ?
    </span>
  )
}

/**
 * Label with optional help tooltip (? icon, hover/focus to read).
 * Pass `hint` text or `hintKey` (dotted path in fieldHints, e.g. "webhooks.url").
 */
export default function FieldLabel({ htmlFor, hint, hintKey, children, className = '', style }) {
  const resolvedHint = resolveHintText(hint, hintKey)
  if (!resolvedHint) {
    return (
      <label htmlFor={htmlFor} className={className} style={style}>
        {children}
      </label>
    )
  }
  return (
    <span className={`field-label-row ${className}`.trim()} style={style}>
      <label htmlFor={htmlFor}>{children}</label>
      <span
        className="field-hint-trigger"
        tabIndex={0}
        role="note"
        aria-label={resolvedHint}
        data-hint={resolvedHint}
      >
        ?
      </span>
    </span>
  )
}
