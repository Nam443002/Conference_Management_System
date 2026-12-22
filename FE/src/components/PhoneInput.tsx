import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Check, ChevronDown, Search } from 'lucide-react'
import {
  COUNTRIES,
  DEFAULT_COUNTRY,
  findCountryByValue,
  formatPhoneWithDialCode,
  normalizeCountrySearch,
  parsePhoneValue,
  type CountryOption,
} from '../data/countries'
import { CountryFlag } from './CountrySelect'

interface PhoneInputProps {
  id?: string
  value: string
  onChange: (value: string) => void
  dialCountryCode?: string
  onDialCountryChange?: (country: CountryOption) => void
  countryValue?: string
  required?: boolean
  hasError?: boolean
  ariaDescribedBy?: string
  onBlur?: () => void
}

const SAMPLE_PLACEHOLDERS: Record<string, string> = {
  '+84': '912 345 678',
  '+1': '415 555 0199',
  '+81': '90 1234 5678',
  '+82': '10 1234 5678',
  '+44': '7700 900077',
  '+33': '6 12 34 56 78',
  '+49': '1512 3456789',
  '+65': '8123 4567',
  '+61': '412 345 678',
  '+86': '138 0013 8000',
}

export const PhoneInput: React.FC<PhoneInputProps> = ({
  id,
  value,
  onChange,
  dialCountryCode,
  onDialCountryChange,
  countryValue,
  required = false,
  hasError = false,
  ariaDescribedBy,
  onBlur,
}) => {
  const containerRef = useRef<HTMLDivElement>(null)
  const searchInputRef = useRef<HTMLInputElement>(null)
  const phoneInputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)

  const fallbackCountry = useMemo(
    () => findCountryByValue(countryValue) ?? DEFAULT_COUNTRY,
    [countryValue],
  )

  const parsed = useMemo(
    () => parsePhoneValue(value, fallbackCountry),
    [value, fallbackCountry],
  )

  const [internalDialCode, setInternalDialCode] = useState<string>(parsed.dialCountry.code)
  const [localNational, setLocalNational] = useState<{ rawNational: string; forValue: string }>({
    rawNational: parsed.nationalNumber,
    forValue: value,
  })
  const [isOpen, setIsOpen] = useState(false)
  const [isFocused, setIsFocused] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [highlightedIndex, setHighlightedIndex] = useState(0)

  const resolvedDialCountry = useMemo(() => {
    const targetCode = dialCountryCode ?? internalDialCode
    return COUNTRIES.find((c) => c.code === targetCode) ?? parsed.dialCountry
  }, [dialCountryCode, internalDialCode, parsed.dialCountry])

  const displayNational =
    localNational.forValue === value ? localNational.rawNational : parsed.nationalNumber

  const filteredCountries = useMemo(() => {
    const trimmed = searchQuery.trim()
    if (!trimmed) return COUNTRIES

    const normalizedText = normalizeCountrySearch(trimmed)
    const normalizedDial = trimmed.replace(/\s+/g, '')
    const dialDigits = normalizedDial.replace(/^\+/, '')

    return COUNTRIES.filter((c) => {
      const countryDialDigits = c.dialCode.slice(1)
      return (
        normalizeCountrySearch(c.nameVi).includes(normalizedText) ||
        normalizeCountrySearch(c.nameEn).includes(normalizedText) ||
        c.code.includes(normalizedText) ||
        c.dialCode.includes(normalizedDial) ||
        (dialDigits.length > 0 && countryDialDigits.includes(dialDigits))
      )
    })
  }, [searchQuery])

  useEffect(() => {
    const handleOutsideMouseDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false)
        setSearchQuery('')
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

  const handleToggleDropdown = () => {
    const nextOpen = !isOpen
    setIsOpen(nextOpen)
    if (nextOpen) {
      setSearchQuery('')
      setHighlightedIndex(0)
      requestAnimationFrame(() => {
        searchInputRef.current?.focus()
      })
    }
  }

  const handleSelectDialCountry = (nextCountry: CountryOption) => {
    if (onDialCountryChange) {
      onDialCountryChange(nextCountry)
    } else {
      setInternalDialCode(nextCountry.code)
    }

    const nextEmitted = formatPhoneWithDialCode(nextCountry.dialCode, displayNational)
    setLocalNational({ rawNational: displayNational, forValue: nextEmitted })
    onChange(nextEmitted)
    setIsOpen(false)
    setSearchQuery('')
    requestAnimationFrame(() => {
      phoneInputRef.current?.focus()
    })
  }

  const handleNationalChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const sanitized = e.target.value.replace(/[^\d\s-]/g, '')
    const nextEmitted = formatPhoneWithDialCode(resolvedDialCountry.dialCode, sanitized)
    setLocalNational({ rawNational: sanitized, forValue: nextEmitted })
    onChange(nextEmitted)
  }

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setHighlightedIndex((prev) =>
        filteredCountries.length === 0 ? 0 : (prev + 1) % filteredCountries.length,
      )
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setHighlightedIndex((prev) =>
        filteredCountries.length === 0
          ? 0
          : (prev - 1 + filteredCountries.length) % filteredCountries.length,
      )
    } else if (e.key === 'Enter') {
      if (filteredCountries.length > 0 && filteredCountries[highlightedIndex]) {
        e.preventDefault()
        handleSelectDialCountry(filteredCountries[highlightedIndex])
      }
    } else if (e.key === 'Escape') {
      e.preventDefault()
      setIsOpen(false)
      setSearchQuery('')
      phoneInputRef.current?.focus()
    }
  }

  const borderColor = hasError
    ? 'var(--danger)'
    : isFocused || isOpen
      ? 'var(--primary)'
      : 'var(--border-light)'

  const boxShadow = hasError
    ? '0 0 0 3px rgba(220, 38, 38, 0.12)'
    : isFocused || isOpen
      ? '0 0 0 3px rgba(37, 99, 235, 0.12)'
      : 'none'

  const placeholder =
    SAMPLE_PLACEHOLDERS[resolvedDialCountry.dialCode] ?? 'Nhập số điện thoại...'

  return (
    <div ref={containerRef} style={{ position: 'relative', marginTop: '4px' }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'stretch',
          width: '100%',
          backgroundColor: 'var(--bg-surface)',
          border: `1px solid ${borderColor}`,
          borderRadius: '9px',
          boxShadow,
          transition: 'border-color 0.15s ease, box-shadow 0.15s ease',
        }}
      >
        {/* Left Dial Code Dropdown Trigger */}
        <button
          type="button"
          onClick={handleToggleDropdown}
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          aria-label={`Chọn mã vùng điện thoại (${resolvedDialCountry.nameVi} ${resolvedDialCountry.dialCode})`}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            padding: '10px 10px 10px 12px',
            backgroundColor: isOpen ? 'var(--bg-app)' : 'transparent',
            border: 'none',
            borderRight: '1px solid var(--border-light)',
            borderTopLeftRadius: '8px',
            borderBottomLeftRadius: '8px',
            cursor: 'pointer',
            flexShrink: 0,
            color: 'var(--text-main)',
            fontSize: '13.5px',
            fontWeight: 500,
          }}
        >
          <CountryFlag key={resolvedDialCountry.code} country={resolvedDialCountry} />
          <span style={{ fontVariantNumeric: 'tabular-nums' }}>
            {resolvedDialCountry.dialCode}
          </span>
          <ChevronDown
            size={14}
            color="var(--text-muted)"
            style={{
              transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
              transition: 'transform 0.15s ease',
            }}
          />
        </button>

        {/* Right National Phone Input */}
        <input
          ref={phoneInputRef}
          id={id}
          type="tel"
          inputMode="tel"
          required={required}
          value={displayNational}
          placeholder={placeholder}
          aria-invalid={hasError}
          aria-describedby={ariaDescribedBy}
          onFocus={() => setIsFocused(true)}
          onBlur={() => {
            setIsFocused(false)
            onBlur?.()
          }}
          onChange={handleNationalChange}
          onKeyDown={(e) => {
            if (e.key === 'Escape' && isOpen) {
              setIsOpen(false)
            }
          }}
          style={{
            flex: 1,
            minWidth: 0,
            border: 'none',
            outline: 'none',
            backgroundColor: 'transparent',
            padding: '10px 12px',
            fontSize: '13.5px',
            color: 'var(--text-main)',
            borderTopRightRadius: '8px',
            borderBottomRightRadius: '8px',
          }}
        />
      </div>

      {/* Dial Code Searchable Dropdown */}
      {isOpen && (
        <div
          style={{
            position: 'absolute',
            top: 'calc(100% + 4px)',
            left: 0,
            width: '100%',
            minWidth: '280px',
            backgroundColor: 'var(--bg-surface)',
            border: '1px solid var(--border-light)',
            borderRadius: '10px',
            boxShadow: 'var(--shadow-lg)',
            zIndex: 60,
            overflow: 'hidden',
          }}
        >
          {/* Search Input */}
          <div
            style={{
              padding: '8px',
              borderBottom: '1px solid var(--border-light)',
              backgroundColor: 'var(--bg-app)',
            }}
          >
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <Search
                size={14}
                color="var(--text-subtle)"
                aria-hidden="true"
                style={{ position: 'absolute', left: '10px', pointerEvents: 'none' }}
              />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value)
                  setHighlightedIndex(0)
                }}
                onKeyDown={handleSearchKeyDown}
                placeholder="Tìm quốc gia hoặc mã vùng (+84)..."
                aria-label="Tìm kiếm mã vùng quốc tế"
                style={{
                  width: '100%',
                  padding: '7px 10px 7px 30px',
                  fontSize: '13px',
                  border: '1px solid var(--border-light)',
                  borderRadius: '7px',
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--text-main)',
                  outline: 'none',
                }}
              />
            </div>
          </div>

          {/* Country Dial Code List */}
          <div
            ref={listRef}
            role="listbox"
            style={{
              maxHeight: '240px',
              overflowY: 'auto',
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
                Không tìm thấy mã vùng phù hợp
              </div>
            ) : (
              filteredCountries.map((country, idx) => {
                const isSelected = resolvedDialCountry.code === country.code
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
                      e.preventDefault()
                      handleSelectDialCountry(country)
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
                      fontWeight: isSelected ? 600 : 400,
                      cursor: 'pointer',
                      textAlign: 'left',
                    }}
                  >
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '10px',
                        minWidth: 0,
                      }}
                    >
                      <CountryFlag country={country} />
                      <span
                        style={{
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {country.nameVi}
                      </span>
                    </span>
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        flexShrink: 0,
                      }}
                    >
                      <span
                        style={{
                          fontSize: '12.5px',
                          color: isSelected ? 'var(--primary)' : 'var(--text-muted)',
                          fontVariantNumeric: 'tabular-nums',
                          fontWeight: 500,
                        }}
                      >
                        {country.dialCode}
                      </span>
                      {isSelected && <Check size={14} color="var(--primary)" />}
                    </span>
                  </button>
                )
              })
            )}
          </div>
        </div>
      )}
    </div>
  )
}
