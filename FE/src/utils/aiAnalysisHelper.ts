import type { DocumentAnalysisResult } from '../api/aiApi'

const MAX_AI_SUMMARY_DB_LENGTH = 3950

interface StoredAiPayload {
  v: 1
  documentType?: string
  language?: string
  summary: string
  topics?: string[]
  keyPoints?: string[]
  risks?: string[]
}

export function serializeAiAnalysis(result: DocumentAnalysisResult): string {
  const payload: StoredAiPayload = {
    v: 1,
    documentType: result.documentType?.trim() || undefined,
    language: result.language?.trim() || undefined,
    summary: result.summary?.trim() || '',
    topics: result.topics?.filter(Boolean).slice(0, 8),
    keyPoints: result.keyPoints?.filter(Boolean).slice(0, 8),
    risks: result.risks?.filter(Boolean).slice(0, 6),
  }

  let json = JSON.stringify(payload)
  if (json.length <= MAX_AI_SUMMARY_DB_LENGTH) {
    return json
  }

  // Trim optional lists first so summary stays intact within DB HasMaxLength(4000)
  payload.risks = payload.risks?.slice(0, 3)
  payload.keyPoints = payload.keyPoints?.slice(0, 4)
  json = JSON.stringify(payload)
  if (json.length <= MAX_AI_SUMMARY_DB_LENGTH) {
    return json
  }

  payload.risks = undefined
  payload.keyPoints = undefined
  json = JSON.stringify(payload)
  if (json.length <= MAX_AI_SUMMARY_DB_LENGTH) {
    return json
  }

  const overhead = json.length - payload.summary.length
  const allowedSummary = Math.max(200, MAX_AI_SUMMARY_DB_LENGTH - overhead - 3)
  payload.summary = `${payload.summary.slice(0, allowedSummary)}...`
  return JSON.stringify(payload)
}

export function parseStoredAiSummary(raw?: string | null): DocumentAnalysisResult | null {
  if (!raw || !raw.trim()) return null
  const trimmed = raw.trim()

  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed) as Partial<StoredAiPayload>
      if (parsed && typeof parsed.summary === 'string') {
        return {
          documentType: typeof parsed.documentType === 'string' ? parsed.documentType : '',
          language: typeof parsed.language === 'string' ? parsed.language : '',
          summary: parsed.summary,
          topics: Array.isArray(parsed.topics) ? parsed.topics.filter((x): x is string => typeof x === 'string') : [],
          keyPoints: Array.isArray(parsed.keyPoints)
            ? parsed.keyPoints.filter((x): x is string => typeof x === 'string')
            : [],
          decisions: [],
          actionItems: [],
          risks: Array.isArray(parsed.risks) ? parsed.risks.filter((x): x is string => typeof x === 'string') : [],
        }
      }
    } catch {
      // Legacy plain text fallback below
    }
  }

  return {
    documentType: '',
    language: '',
    summary: trimmed,
    topics: [],
    keyPoints: [],
    decisions: [],
    actionItems: [],
    risks: [],
  }
}

export function formatAiAnalysisForCopy(analysis: DocumentAnalysisResult): string {
  const lines: string[] = []
  if (analysis.documentType || analysis.language) {
    const meta = [analysis.documentType, analysis.language].filter(Boolean).join(' · ')
    lines.push(`[${meta}]`)
  }
  if (analysis.summary) {
    lines.push(analysis.summary)
  }
  if (analysis.topics.length > 0) {
    lines.push(`\nChủ đề gợi ý: ${analysis.topics.join(', ')}`)
  }
  if (analysis.keyPoints.length > 0) {
    lines.push('\nÝ chính:')
    analysis.keyPoints.forEach((kp) => lines.push(`- ${kp}`))
  }
  if (analysis.risks.length > 0) {
    lines.push('\nLưu ý / Hạn chế:')
    analysis.risks.forEach((r) => lines.push(`- ${r}`))
  }
  return lines.join('\n')
}
