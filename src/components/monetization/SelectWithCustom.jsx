import FieldLabel from '../common/FieldLabel'
import { CUSTOM_OPTION } from '../../lib/monetizationFormOptions'

/**
 * Dropdown of presets; choosing “Custom…” reveals a text field for free entry.
 */
export default function SelectWithCustom({
  id,
  label,
  hint,
  value,
  onChange,
  options,
  customPlaceholder,
  required,
  disabled,
}) {
  const preset = options.includes(value) ? value : value ? CUSTOM_OPTION : ''
  const showCustom = preset === CUSTOM_OPTION

  return (
    <div className="form-field">
      <FieldLabel htmlFor={showCustom ? `${id}-custom` : id} hint={hint}>
        {label}
      </FieldLabel>
      <select
        id={id}
        value={preset}
        disabled={disabled}
        required={required && !showCustom}
        onChange={(e) => {
          const v = e.target.value
          if (v === CUSTOM_OPTION) {
            onChange(value && !options.includes(value) ? value : '')
          } else {
            onChange(v)
          }
        }}
      >
        <option value="">Select…</option>
        {options.map((opt) => (
          <option key={opt} value={opt}>
            {opt}
          </option>
        ))}
        <option value={CUSTOM_OPTION}>Custom…</option>
      </select>
      {showCustom ? (
        <input
          id={`${id}-custom`}
          type="text"
          className="select-custom-input"
          style={{ marginTop: 8 }}
          value={value}
          disabled={disabled}
          required={required}
          placeholder={customPlaceholder ?? 'Enter value'}
          onChange={(e) => onChange(e.target.value)}
        />
      ) : null}
    </div>
  )
}
