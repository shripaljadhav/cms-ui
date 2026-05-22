import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { listContent } from '../../lib/contentApi'
import FieldLabel from './FieldLabel'

function formatOption(row) {
  const title = row?.title?.trim() || 'Untitled'
  const id = row?.id ?? ''
  return { id, label: `${title} (${id})`, title }
}

/**
 * Searchable catalog title picker (API-backed typeahead).
 * @param {object} props
 * @param {string} [props.id]
 * @param {string} props.value — selected content id
 * @param {(id: string) => void} props.onChange
 * @param {boolean} [props.optional] — allow clearing selection
 * @param {Set<string>|string[]} [props.excludeIds] — hide ids already placed elsewhere
 * @param {boolean} [props.disabled]
 * @param {boolean} [props.required]
 * @param {string} [props.hint]
 * @param {string} [props.hintKey]
 * @param {React.ReactNode} [props.label] — label text for FieldLabel
 * @param {string} [props.placeholder]
 * @param {string} [props.className] — on root
 */
export default function CatalogTitlePicker({
  id: idProp,
  value,
  onChange,
  optional = false,
  excludeIds,
  disabled = false,
  required = false,
  hint,
  hintKey,
  label,
  placeholder,
  className = '',
}) {
  const autoId = useId()
  const inputId = idProp ?? `catalog-title-picker-${autoId}`
  const listId = `${inputId}-listbox`
  const rootRef = useRef(null)
  const debounceRef = useRef(null)

  const [inputText, setInputText] = useState('')
  const [suggestions, setSuggestions] = useState([])
  const [loading, setLoading] = useState(false)
  const [open, setOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)

  const exclude = useCallback(() => {
    if (!excludeIds) return new Set()
    if (excludeIds instanceof Set) return excludeIds
    return new Set(excludeIds)
  }, [excludeIds])

  const runSearch = useCallback(
    async (q, signal) => {
      setLoading(true)
      try {
        const rows = await listContent({ q: q.trim() || undefined, limit: 30, signal })
        if (signal?.aborted) return
        const ex = exclude()
        const filtered = (Array.isArray(rows) ? rows : [])
          .filter((r) => r?.id && !ex.has(r.id))
          .map(formatOption)
        setSuggestions(filtered)
        setActiveIndex(filtered.length ? 0 : -1)
      } catch {
        if (!signal?.aborted) setSuggestions([])
      } finally {
        if (!signal?.aborted) setLoading(false)
      }
    },
    [exclude],
  )

  useEffect(() => {
    const ac = new AbortController()
    const v = String(value ?? '').trim()
    if (!v) {
      setInputText('')
      return () => ac.abort()
    }
    listContent({ q: v, limit: 20, signal: ac.signal })
      .then((rows) => {
        if (ac.signal.aborted) return
        const hit = (Array.isArray(rows) ? rows : []).find((r) => r.id === v)
        setInputText(hit ? formatOption(hit).label : v)
      })
      .catch(() => {
        if (!ac.signal.aborted) setInputText(v)
      })
    return () => ac.abort()
  }, [value])

  useEffect(() => {
    return () => {
      if (debounceRef.current) window.clearTimeout(debounceRef.current)
    }
  }, [])

  useEffect(() => {
    const onDoc = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [])

  const scheduleSearch = (text) => {
    if (debounceRef.current) window.clearTimeout(debounceRef.current)
    debounceRef.current = window.setTimeout(() => {
      const ac = new AbortController()
      void runSearch(text, ac.signal)
    }, 280)
  }

  const pick = (opt) => {
    if (!opt?.id) return
    onChange(opt.id)
    setInputText(opt.label)
    setOpen(false)
    setActiveIndex(-1)
  }

  const clearSelection = () => {
    onChange('')
    setInputText('')
    setSuggestions([])
    setOpen(false)
  }

  const onInputChange = (e) => {
    const text = e.target.value
    setInputText(text)
    if (value) onChange('')
    setOpen(true)
    scheduleSearch(text)
  }

  const onFocus = () => {
    setOpen(true)
    if (!suggestions.length && !loading) {
      const ac = new AbortController()
      void runSearch(inputText, ac.signal)
    }
  }

  const onKeyDown = (e) => {
    if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      setOpen(true)
      scheduleSearch(inputText)
      return
    }
    const opts = suggestions
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActiveIndex((i) => Math.min(i + 1, opts.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActiveIndex((i) => Math.max(i - 1, 0))
    } else if (e.key === 'Enter' && activeIndex >= 0 && opts[activeIndex]) {
      e.preventDefault()
      pick(opts[activeIndex])
    } else if (e.key === 'Escape') {
      setOpen(false)
    }
  }

  const showList = open && (loading || suggestions.length > 0 || optional)

  return (
    <div className={`catalog-title-picker ${className}`.trim()} ref={rootRef}>
      {label != null ? (
        <FieldLabel htmlFor={inputId} hint={hint} hintKey={hintKey}>
          {label}
        </FieldLabel>
      ) : null}
      <div className="catalog-title-picker-input-wrap">
        <input
          id={inputId}
          type="text"
          role="combobox"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          autoComplete="off"
          disabled={disabled}
          required={required && !value}
          value={inputText}
          placeholder={
            placeholder ??
            (optional ? 'Search title or ID — leave empty for all titles' : 'Search by title or catalog ID…')
          }
          onChange={onInputChange}
          onFocus={onFocus}
          onKeyDown={onKeyDown}
        />
        {optional && value ? (
          <button
            type="button"
            className="catalog-title-picker-clear"
            disabled={disabled}
            aria-label="Clear title"
            onClick={clearSelection}
          >
            ×
          </button>
        ) : null}
      </div>
      {showList ? (
        <ul id={listId} className="catalog-title-picker-list" role="listbox">
          {loading ? (
            <li className="catalog-title-picker-muted" role="option">
              Searching…
            </li>
          ) : null}
          {optional && !loading ? (
            <li role="option">
              <button type="button" className="catalog-title-picker-option" onMouseDown={(e) => e.preventDefault()} onClick={clearSelection}>
                — No specific title —
              </button>
            </li>
          ) : null}
          {!loading && suggestions.length === 0 ? (
            <li className="catalog-title-picker-muted" role="option">
              No matches. Try another keyword or ID.
            </li>
          ) : null}
          {suggestions.map((opt, idx) => (
            <li key={opt.id} role="option" aria-selected={idx === activeIndex}>
              <button
                type="button"
                className={`catalog-title-picker-option${idx === activeIndex ? ' is-active' : ''}`}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(opt)}
              >
                <span className="catalog-title-picker-option-title">{opt.title}</span>
                <span className="mono-badge catalog-title-picker-option-id">{opt.id}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}
