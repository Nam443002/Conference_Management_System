export interface CountryOption {
  code: string
  nameVi: string
  nameEn: string
  dialCode: string
}

export const COUNTRIES: CountryOption[] = [
  { code: 'vn', nameVi: 'Việt Nam', nameEn: 'Vietnam', dialCode: '+84' },
  { code: 'us', nameVi: 'Hoa Kỳ', nameEn: 'United States', dialCode: '+1' },
  { code: 'gb', nameVi: 'Vương quốc Anh', nameEn: 'United Kingdom', dialCode: '+44' },
  { code: 'jp', nameVi: 'Nhật Bản', nameEn: 'Japan', dialCode: '+81' },
  { code: 'kr', nameVi: 'Hàn Quốc', nameEn: 'South Korea', dialCode: '+82' },
  { code: 'sg', nameVi: 'Singapore', nameEn: 'Singapore', dialCode: '+65' },
  { code: 'au', nameVi: 'Úc', nameEn: 'Australia', dialCode: '+61' },
  { code: 'ca', nameVi: 'Canada', nameEn: 'Canada', dialCode: '+1' },
  { code: 'fr', nameVi: 'Pháp', nameEn: 'France', dialCode: '+33' },
  { code: 'de', nameVi: 'Đức', nameEn: 'Germany', dialCode: '+49' },
  { code: 'cn', nameVi: 'Trung Quốc', nameEn: 'China', dialCode: '+86' },
  { code: 'tw', nameVi: 'Đài Loan', nameEn: 'Taiwan', dialCode: '+886' },
  { code: 'th', nameVi: 'Thái Lan', nameEn: 'Thailand', dialCode: '+66' },
  { code: 'my', nameVi: 'Malaysia', nameEn: 'Malaysia', dialCode: '+60' },
  { code: 'id', nameVi: 'Indonesia', nameEn: 'Indonesia', dialCode: '+62' },
  { code: 'ph', nameVi: 'Philippines', nameEn: 'Philippines', dialCode: '+63' },
  { code: 'in', nameVi: 'Ấn Độ', nameEn: 'India', dialCode: '+91' },
  { code: 'ru', nameVi: 'Nga', nameEn: 'Russia', dialCode: '+7' },
  { code: 'nl', nameVi: 'Hà Lan', nameEn: 'Netherlands', dialCode: '+31' },
  { code: 'ch', nameVi: 'Thụy Sĩ', nameEn: 'Switzerland', dialCode: '+41' },
  { code: 'se', nameVi: 'Thụy Điển', nameEn: 'Sweden', dialCode: '+46' },
  { code: 'it', nameVi: 'Ý', nameEn: 'Italy', dialCode: '+39' },
  { code: 'es', nameVi: 'Tây Ban Nha', nameEn: 'Spain', dialCode: '+34' },
  { code: 'af', nameVi: 'Afghanistan', nameEn: 'Afghanistan', dialCode: '+93' },
  { code: 'al', nameVi: 'Albania', nameEn: 'Albania', dialCode: '+355' },
  { code: 'dz', nameVi: 'Algeria', nameEn: 'Algeria', dialCode: '+213' },
  { code: 'ad', nameVi: 'Andorra', nameEn: 'Andorra', dialCode: '+376' },
  { code: 'ao', nameVi: 'Angola', nameEn: 'Angola', dialCode: '+244' },
  { code: 'ar', nameVi: 'Argentina', nameEn: 'Argentina', dialCode: '+54' },
  { code: 'am', nameVi: 'Armenia', nameEn: 'Armenia', dialCode: '+374' },
  { code: 'at', nameVi: 'Áo', nameEn: 'Austria', dialCode: '+43' },
  { code: 'az', nameVi: 'Azerbaijan', nameEn: 'Azerbaijan', dialCode: '+994' },
  { code: 'bh', nameVi: 'Bahrain', nameEn: 'Bahrain', dialCode: '+973' },
  { code: 'bd', nameVi: 'Bangladesh', nameEn: 'Bangladesh', dialCode: '+880' },
  { code: 'by', nameVi: 'Belarus', nameEn: 'Belarus', dialCode: '+375' },
  { code: 'be', nameVi: 'Bỉ', nameEn: 'Belgium', dialCode: '+32' },
  { code: 'bj', nameVi: 'Benin', nameEn: 'Benin', dialCode: '+229' },
  { code: 'bt', nameVi: 'Bhutan', nameEn: 'Bhutan', dialCode: '+975' },
  { code: 'bo', nameVi: 'Bolivia', nameEn: 'Bolivia', dialCode: '+591' },
  { code: 'ba', nameVi: 'Bosnia và Herzegovina', nameEn: 'Bosnia and Herzegovina', dialCode: '+387' },
  { code: 'bw', nameVi: 'Botswana', nameEn: 'Botswana', dialCode: '+267' },
  { code: 'br', nameVi: 'Brazil', nameEn: 'Brazil', dialCode: '+55' },
  { code: 'bn', nameVi: 'Brunei', nameEn: 'Brunei', dialCode: '+673' },
  { code: 'bg', nameVi: 'Bulgaria', nameEn: 'Bulgaria', dialCode: '+359' },
  { code: 'kh', nameVi: 'Campuchia', nameEn: 'Cambodia', dialCode: '+855' },
  { code: 'cm', nameVi: 'Cameroon', nameEn: 'Cameroon', dialCode: '+237' },
  { code: 'cl', nameVi: 'Chile', nameEn: 'Chile', dialCode: '+56' },
  { code: 'co', nameVi: 'Colombia', nameEn: 'Colombia', dialCode: '+57' },
  { code: 'cr', nameVi: 'Costa Rica', nameEn: 'Costa Rica', dialCode: '+506' },
  { code: 'hr', nameVi: 'Croatia', nameEn: 'Croatia', dialCode: '+385' },
  { code: 'cu', nameVi: 'Cuba', nameEn: 'Cuba', dialCode: '+53' },
  { code: 'cy', nameVi: 'Síp', nameEn: 'Cyprus', dialCode: '+357' },
  { code: 'cz', nameVi: 'Cộng hòa Séc', nameEn: 'Czech Republic', dialCode: '+420' },
  { code: 'dk', nameVi: 'Đan Mạch', nameEn: 'Denmark', dialCode: '+45' },
  { code: 'do', nameVi: 'Cộng hòa Dominica', nameEn: 'Dominican Republic', dialCode: '+1809' },
  { code: 'ec', nameVi: 'Ecuador', nameEn: 'Ecuador', dialCode: '+593' },
  { code: 'eg', nameVi: 'Ai Cập', nameEn: 'Egypt', dialCode: '+20' },
  { code: 'sv', nameVi: 'El Salvador', nameEn: 'El Salvador', dialCode: '+503' },
  { code: 'ee', nameVi: 'Estonia', nameEn: 'Estonia', dialCode: '+372' },
  { code: 'et', nameVi: 'Ethiopia', nameEn: 'Ethiopia', dialCode: '+251' },
  { code: 'fj', nameVi: 'Fiji', nameEn: 'Fiji', dialCode: '+679' },
  { code: 'fi', nameVi: 'Phần Lan', nameEn: 'Finland', dialCode: '+358' },
  { code: 'ge', nameVi: 'Gruzia', nameEn: 'Georgia', dialCode: '+995' },
  { code: 'gh', nameVi: 'Ghana', nameEn: 'Ghana', dialCode: '+233' },
  { code: 'gr', nameVi: 'Hy Lạp', nameEn: 'Greece', dialCode: '+30' },
  { code: 'gt', nameVi: 'Guatemala', nameEn: 'Guatemala', dialCode: '+502' },
  { code: 'hk', nameVi: 'Hồng Kông', nameEn: 'Hong Kong', dialCode: '+852' },
  { code: 'hu', nameVi: 'Hungary', nameEn: 'Hungary', dialCode: '+36' },
  { code: 'is', nameVi: 'Iceland', nameEn: 'Iceland', dialCode: '+354' },
  { code: 'ir', nameVi: 'Iran', nameEn: 'Iran', dialCode: '+98' },
  { code: 'iq', nameVi: 'Iraq', nameEn: 'Iraq', dialCode: '+964' },
  { code: 'ie', nameVi: 'Ireland', nameEn: 'Ireland', dialCode: '+353' },
  { code: 'il', nameVi: 'Israel', nameEn: 'Israel', dialCode: '+972' },
  { code: 'jm', nameVi: 'Jamaica', nameEn: 'Jamaica', dialCode: '+1876' },
  { code: 'jo', nameVi: 'Jordan', nameEn: 'Jordan', dialCode: '+962' },
  { code: 'kz', nameVi: 'Kazakhstan', nameEn: 'Kazakhstan', dialCode: '+7' },
  { code: 'ke', nameVi: 'Kenya', nameEn: 'Kenya', dialCode: '+254' },
  { code: 'kw', nameVi: 'Kuwait', nameEn: 'Kuwait', dialCode: '+965' },
  { code: 'kg', nameVi: 'Kyrgyzstan', nameEn: 'Kyrgyzstan', dialCode: '+996' },
  { code: 'la', nameVi: 'Lào', nameEn: 'Laos', dialCode: '+856' },
  { code: 'lv', nameVi: 'Latvia', nameEn: 'Latvia', dialCode: '+371' },
  { code: 'lb', nameVi: 'Liban', nameEn: 'Lebanon', dialCode: '+961' },
  { code: 'ly', nameVi: 'Libya', nameEn: 'Libya', dialCode: '+218' },
  { code: 'li', nameVi: 'Liechtenstein', nameEn: 'Liechtenstein', dialCode: '+423' },
  { code: 'lt', nameVi: 'Litva', nameEn: 'Lithuania', dialCode: '+370' },
  { code: 'lu', nameVi: 'Luxembourg', nameEn: 'Luxembourg', dialCode: '+352' },
  { code: 'mo', nameVi: 'Ma Cao', nameEn: 'Macau', dialCode: '+853' },
  { code: 'mg', nameVi: 'Madagascar', nameEn: 'Madagascar', dialCode: '+261' },
  { code: 'mv', nameVi: 'Maldives', nameEn: 'Maldives', dialCode: '+960' },
  { code: 'mt', nameVi: 'Malta', nameEn: 'Malta', dialCode: '+356' },
  { code: 'mx', nameVi: 'Mexico', nameEn: 'Mexico', dialCode: '+52' },
  { code: 'md', nameVi: 'Moldova', nameEn: 'Moldova', dialCode: '+373' },
  { code: 'mc', nameVi: 'Monaco', nameEn: 'Monaco', dialCode: '+377' },
  { code: 'mn', nameVi: 'Mông Cổ', nameEn: 'Mongolia', dialCode: '+976' },
  { code: 'me', nameVi: 'Montenegro', nameEn: 'Montenegro', dialCode: '+382' },
  { code: 'ma', nameVi: 'Ma-rốc', nameEn: 'Morocco', dialCode: '+212' },
  { code: 'mm', nameVi: 'Myanmar', nameEn: 'Myanmar', dialCode: '+95' },
  { code: 'np', nameVi: 'Nepal', nameEn: 'Nepal', dialCode: '+977' },
  { code: 'nz', nameVi: 'New Zealand', nameEn: 'New Zealand', dialCode: '+64' },
  { code: 'ng', nameVi: 'Nigeria', nameEn: 'Nigeria', dialCode: '+234' },
  { code: 'kp', nameVi: 'Triều Tiên', nameEn: 'North Korea', dialCode: '+850' },
  { code: 'mk', nameVi: 'Bắc Macedonia', nameEn: 'North Macedonia', dialCode: '+389' },
  { code: 'no', nameVi: 'Na Uy', nameEn: 'Norway', dialCode: '+47' },
  { code: 'om', nameVi: 'Oman', nameEn: 'Oman', dialCode: '+968' },
  { code: 'pk', nameVi: 'Pakistan', nameEn: 'Pakistan', dialCode: '+92' },
  { code: 'ps', nameVi: 'Palestine', nameEn: 'Palestine', dialCode: '+970' },
  { code: 'pa', nameVi: 'Panama', nameEn: 'Panama', dialCode: '+507' },
  { code: 'py', nameVi: 'Paraguay', nameEn: 'Paraguay', dialCode: '+595' },
  { code: 'pe', nameVi: 'Peru', nameEn: 'Peru', dialCode: '+51' },
  { code: 'pl', nameVi: 'Ba Lan', nameEn: 'Poland', dialCode: '+48' },
  { code: 'pt', nameVi: 'Bồ Đào Nha', nameEn: 'Portugal', dialCode: '+351' },
  { code: 'qa', nameVi: 'Qatar', nameEn: 'Qatar', dialCode: '+974' },
  { code: 'ro', nameVi: 'Romania', nameEn: 'Romania', dialCode: '+40' },
  { code: 'rw', nameVi: 'Rwanda', nameEn: 'Rwanda', dialCode: '+250' },
  { code: 'sa', nameVi: 'Ả Rập Xê Út', nameEn: 'Saudi Arabia', dialCode: '+966' },
  { code: 'sn', nameVi: 'Senegal', nameEn: 'Senegal', dialCode: '+221' },
  { code: 'rs', nameVi: 'Serbia', nameEn: 'Serbia', dialCode: '+381' },
  { code: 'sk', nameVi: 'Slovakia', nameEn: 'Slovakia', dialCode: '+421' },
  { code: 'si', nameVi: 'Slovenia', nameEn: 'Slovenia', dialCode: '+386' },
  { code: 'za', nameVi: 'Nam Phi', nameEn: 'South Africa', dialCode: '+27' },
  { code: 'lk', nameVi: 'Sri Lanka', nameEn: 'Sri Lanka', dialCode: '+94' },
  { code: 'sd', nameVi: 'Sudan', nameEn: 'Sudan', dialCode: '+249' },
  { code: 'sy', nameVi: 'Syria', nameEn: 'Syria', dialCode: '+963' },
  { code: 'tj', nameVi: 'Tajikistan', nameEn: 'Tajikistan', dialCode: '+992' },
  { code: 'tz', nameVi: 'Tanzania', nameEn: 'Tanzania', dialCode: '+255' },
  { code: 'tn', nameVi: 'Tunisia', nameEn: 'Tunisia', dialCode: '+216' },
  { code: 'tr', nameVi: 'Thổ Nhĩ Kỳ', nameEn: 'Turkey', dialCode: '+90' },
  { code: 'tm', nameVi: 'Turkmenistan', nameEn: 'Turkmenistan', dialCode: '+993' },
  { code: 'ug', nameVi: 'Uganda', nameEn: 'Uganda', dialCode: '+256' },
  { code: 'ua', nameVi: 'Ukraine', nameEn: 'Ukraine', dialCode: '+380' },
  { code: 'ae', nameVi: 'Các Tiểu vương quốc Ả Rập Thống nhất', nameEn: 'United Arab Emirates', dialCode: '+971' },
  { code: 'uy', nameVi: 'Uruguay', nameEn: 'Uruguay', dialCode: '+598' },
  { code: 'uz', nameVi: 'Uzbekistan', nameEn: 'Uzbekistan', dialCode: '+998' },
  { code: 've', nameVi: 'Venezuela', nameEn: 'Venezuela', dialCode: '+58' },
  { code: 'ye', nameVi: 'Yemen', nameEn: 'Yemen', dialCode: '+967' },
  { code: 'zm', nameVi: 'Zambia', nameEn: 'Zambia', dialCode: '+260' },
  { code: 'zw', nameVi: 'Zimbabwe', nameEn: 'Zimbabwe', dialCode: '+263' },
]

export const DEFAULT_COUNTRY = COUNTRIES[0]

const COUNTRIES_BY_DIAL_CODE_DESC = [...COUNTRIES].sort(
  (a, b) => b.dialCode.length - a.dialCode.length,
)

export function normalizeCountrySearch(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .trim()
}

export function findCountryByValue(value?: string | null): CountryOption | undefined {
  if (!value) return undefined
  const normalized = normalizeCountrySearch(value)
  if (!normalized) return undefined

  return COUNTRIES.find(
    (c) =>
      c.code === normalized ||
      normalizeCountrySearch(c.nameEn) === normalized ||
      normalizeCountrySearch(c.nameVi) === normalized,
  )
}

export function parsePhoneValue(
  value?: string | null,
  fallbackCountry?: CountryOption,
): { dialCountry: CountryOption; nationalNumber: string } {
  const defaultCountry = fallbackCountry ?? DEFAULT_COUNTRY
  const raw = (value ?? '').trim()

  if (!raw) {
    return { dialCountry: defaultCountry, nationalNumber: '' }
  }

  if (raw.startsWith('+')) {
    const compact = '+' + raw.slice(1).replace(/\D/g, '')

    // Prefer longest dialCode match; break ties in favor of fallbackCountry when it shares the same dialCode
    for (const candidate of COUNTRIES_BY_DIAL_CODE_DESC) {
      if (compact.startsWith(candidate.dialCode)) {
        const matched =
          fallbackCountry && fallbackCountry.dialCode === candidate.dialCode
            ? fallbackCountry
            : candidate
        const national = compact.slice(matched.dialCode.length)
        return {
          dialCountry: matched,
          nationalNumber: national,
        }
      }
    }
  }

  return {
    dialCountry: defaultCountry,
    nationalNumber: raw.replace(/[^\d\s-]/g, '').trim(),
  }
}

export function formatPhoneWithDialCode(dialCode: string, nationalNumber: string): string {
  const cleanedDigits = nationalNumber.replace(/\D/g, '').replace(/^0+/, '')
  if (!cleanedDigits) {
    return ''
  }
  return `${dialCode}${cleanedDigits}`
}

export function replacePhoneDialCode(
  currentPhoneValue: string,
  nextDialCode: string,
  previousFallbackCountry?: CountryOption,
): string {
  const { nationalNumber } = parsePhoneValue(currentPhoneValue, previousFallbackCountry)
  return formatPhoneWithDialCode(nextDialCode, nationalNumber)
}
