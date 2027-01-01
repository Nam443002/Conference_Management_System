import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Check, ChevronDown, Globe, X } from 'lucide-react'
import {
  COUNTRIES,
  findCountryByValue,
  normalizeCountrySearch,
  type CountryOption,
} from '../data/countries'

interface CountrySelectProps {
  id?: string
  value: string
  onChange: (value: string) => void
  required?: boolean
  placeholder?: string
  variant?: 'default' | 'auth'
  hasError?: boolean
  ariaDescribedBy?: string
  onBlur?: () => void
}

export const CountryFlag: React.FC<{ country: CountryOption }> = ({ country }) => {
  const [imgError, setImgError] = useState(false)

  if (imgError) {
    return (
      <span
        style={{
          width: '20px',
          height: '15px',
          borderRadius: '2px',
          backgroundColor: 'var(--bg-subtle)',
          color: 'var(--text-main)',
          fontSize: '9px',
          fontWeight: 700,
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
          letterSpacing: '0.02em',
        }}
        title={country.nameVi}
      >
        {country.code.toUpperCase()}
      </span>
    )
  }

  return (
    <img
      src={`https://flagcdn.com/w40/${country.code}.png`}
      alt={country.nameVi}
      width={20}
      height={15}
      loading="lazy"
      onError={() => setImgError(true)}
      style={{
        width: '20px',
        height: '15px',
        borderRadius: '2px',
        objectFit: 'cover',
        flexShrink: 0,
        boxShadow: '0 0 0 1px rgba(15, 23, 42, 0.08)',
      }}
    />
  )
}

export const CountrySelect: React.FC<CountrySelectProps> = ({
  id,
  value,
  onChange,
  required = false,
  placeholder = 'Chọn hoặc tìm quốc gia...',
  variant = 'default',
  hasError = false,
  ariaDescribedBy,
  onBlur,
}) => {
  const containerRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)

  const [isOpen, setIsOpen] = useState(false)
  const [isFiltering, setIsFiltering] = useState(false)
  const [query, setQuery] = useState('')
  const [highlightedIndex, setHighlightedIndex] = useState(0)

  const selectedCountry = useMemo(() => findCountryByValue(value), [value])

  const filteredCountries = useMemo(() => {
    if (!isFiltering || !query.trim()) {
      return COUNTRIES
    }
    const q = normalizeCountrySearch(query)
    return COUNTRIES.filter(
      (c) =>
        normalizeCountrySearch(c.nameVi).includes(q) ||
        normalizeCountrySearch(c.nameEn).includes(q) ||
        c.code.includes(q),
    )
  }, [isFiltering, query])

  const displayText = isFiltering
    ? query
    : selectedCountry
      ? selectedCountry.nameVi
      : value

  useEffect(() => {
    const handleOutsideMouseDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false)
        setIsFiltering(false)
        setQuery('')
      }
    }

    document.addEventListener('mousedown', handleOutsideMouseDown)
    return () => document.removeEventListener('mousedown', handleOutsideMouseDown)
  }, [])

  useEffect(() => {
    if (!isOpen || !listRef.current) return
    const activeEl = listRef.current.querySelector<HTMLElement>(
      `[data-index="${highlightedIndex}"]`,
    )
    activeEl?.scrollIntoView({ block: 'nearest' })
  }, [highlightedIndex, isOpen])

  const selectCountry = (country: CountryOption) => {
    onChange(country.nameEn)
    setIsOpen(false)
    setIsFiltering(false)
    setQuery('')
  }

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation()
    onChange('')
    setQuery('')
    setIsFiltering(true)
    setHighlightedIndex(0)
    setIsOpen(true)
    inputRef.current?.focus()
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      if (!isOpen) {
        setIsOpen(true)
        setHighlightedIndex(0)
        return
      }
      setHighlightedIndex((prev) =>
        filteredCountries.length === 0 ? 0 : (prev + 1) % filteredCountries.length,
      )
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      if (!isOpen) {
        setIsOpen(true)
        return
      }
      setHighlightedIndex((prev) =>
        filteredCountries.length === 0
          ? 0
          : (prev - 1 + filteredCountries.length) % filteredCountries.length,
      )
    } else if (e.key === 'Enter' && isOpen) {
      if (filteredCountries.length > 0 && filteredCountries[highlightedIndex]) {
        e.preventDefault()
        selectCountry(filteredCountries[highlightedIndex])
      }
    } else if (e.key === 'Escape') {
      setIsOpen(false)
      setIsFiltering(false)
      setQuery('')
      inputRef.current?.blur()
    }
  }

  const inputClassName = [
    variant === 'auth' ? 'auth-text-input' : 'enterprise-input w-full p-2.5',
    hasError ? 'input-invalid' : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div
      ref={containerRef}
      style={{
        position: 'relative',
        marginTop: variant === 'default' ? '4px' : undefined,
      }}
    >
      <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
        {/* Left Flag or Globe */}
        <div
          style={{
            position: 'absolute',
            left: '12px',
            top: '50%',
            transform: 'translateY(-50%)',
            pointerEvents: 'none',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1,
          }}
        >
          {selectedCountry && (!isFiltering || !query) ? (
            <CountryFlag key={selectedCountry.code} country={selectedCountry} />
          ) : (
            <Globe size={16} color="#94a3b8" aria-hidden="true" />
          )}
        </div>

        <input
          ref={inputRef}
          id={id}
          type="text"
          role="combobox"
          aria-expanded={isOpen}
          aria-autocomplete="list"
          aria-invalid={hasError}
          aria-describedby={ariaDescribedBy}
          required={required}
          value={displayText}
          placeholder={placeholder}
          className={inputClassName}
          style={{
            paddingLeft: '40px',
            paddingRight: displayText ? '54px' : '34px',
          }}
          onFocus={() => {
            setIsOpen(true)
            setHighlightedIndex(0)
          }}
          onBlur={(e) => {
            if (containerRef.current && !containerRef.current.contains(e.relatedTarget as Node)) {
              onBlur?.()
            }
          }}
          onClick={() => {
            setIsOpen(true)
          }}
          onChange={(e) => {
            setIsOpen(true)
            setIsFiltering(true)
            setQuery(e.target.value)
            setHighlightedIndex(0)
            if (!e.target.value.trim()) {
              onChange('')
            }
          }}
          onKeyDown={handleKeyDown}
        />

        {/* Right Controls: Clear + ChevronDown */}
        <div
          style={{
            position: 'absolute',
            right: '8px',
            top: '50%',
            transform: 'translateY(-50%)',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '2px',
          }}
        >
          {displayText && (
            <button
              type="button"
              onClick={handleClear}
              aria-label="Xóa quốc gia"
              style={{
                background: 'transparent',
                border: 'none',
                padding: '4px',
                cursor: 'pointer',
                color: '#94a3b8',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: '4px',
              }}
            >
              <X size={14} />
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              const next = !isOpen
              setIsOpen(next)
              if (next) {
                setHighlightedIndex(0)
                inputRef.current?.focus()
              } else {
                setIsFiltering(false)
                setQuery('')
              }
            }}
            aria-label="Mở danh sách quốc gia"
            style={{
              background: 'transparent',
              border: 'none',
              padding: '4px',
              cursor: 'pointer',
              color: 'var(--text-muted)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
              transition: 'transform 0.15s ease',
            }}
          >
            <ChevronDown size={15} />
          </button>
        </div>
      </div>

      {/* Dropdown List */}
      {isOpen && (
        <div
          ref={listRef}
          role="listbox"
          style={{
            position: 'absolute',
            top: 'calc(100% + 4px)',
            left: 0,
            right: 0,
            maxHeight: '260px',
            overflowY: 'auto',
            backgroundColor: 'var(--bg-surface)',
            border: '1px solid var(--border-light)',
            borderRadius: '10px',
            boxShadow: 'var(--shadow-lg)',
            zIndex: 50,
            padding: '4px',
          }}
        >
          {filteredCountries.length === 0 ? (
            <div
              style={{
                padding: '12px 14px',
                fontSize: '13px',
                color: 'var(--text-muted)',
                textAlign: 'center',
              }}
            >
              Không tìm thấy quốc gia phù hợp
            </div>
          ) : (
            filteredCountries.map((country, idx) => {
              const isSelected = selectedCountry?.code === country.code
              const isHighlighted = idx === highlightedIndex

              return (
                <button
                  key={country.code}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  data-index={idx}
                  onMouseEnter={() => setHighlightedIndex(idx)}
                  onMouseDown={(e) => {
                    // Prevent input blur before selection completes
                    e.preventDefault()
                    selectCountry(country)
                  }}
                  style={{
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '10px',
                    padding: '8px 10px',
                    border: 'none',
                    borderRadius: '7px',
                    backgroundColor: isSelected
                      ? 'var(--primary-light)'
                      : isHighlighted
                        ? 'var(--bg-app)'
                        : 'transparent',
                    color: isSelected ? 'var(--primary)' : 'var(--text-main)',
                    fontSize: '13px',
                    textAlign: 'left',
                    cursor: 'pointer',
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '9px', minWidth: 0 }}>
                    <CountryFlag country={country} />
                    <span style={{ fontWeight: isSelected ? 600 : 500 }}>{country.nameVi}</span>
                    {country.nameVi !== country.nameEn && (
                      <span style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                        ({country.nameEn})
                      </span>
                    )}
                  </span>
                  {isSelected && <Check size={14} color="var(--primary)" style={{ flexShrink: 0 }} />}
                </button>
              )
            })
          )}
        </div>
      )}
    </div>
  )
}
