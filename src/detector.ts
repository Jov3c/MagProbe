import { fileURLToPath } from 'node:url'
import { loadDetector, type DetectResult, type Sample } from 'lmfpd-sdk'

export async function detect(baseUrl: string, apiKey: string, model: string, signal: AbortSignal, onProgress: (index: number, state: string) => void) {
  const detector = await loadDetector({ source: fileURLToPath(new URL('../dist/data/', import.meta.url)) })
  signal.throwIfAborted()
  return summarize(await detector.detect({
    baseUrl, apiKey, model, api: 'chat_completions', stream: false, parallel: 1
  }, { signal, onSample: (i, sample) => onProgress(i, sample.state) }))
}

function sampleIssue({ state, error }: Sample) {
  if (state !== 'failed') return null
  const message = error ?? ''
  if (/^HTTP (401|403):/.test(message)) return 'auth'
  if (/^HTTP 429:/.test(message)) return 'rateLimit'
  if (/^(HTTP (408|504):|Timed out after)/.test(message)) return 'timeout'
  if (message.startsWith('The model refused')) return 'refused'
  if (/^(Too few valid numbers|The response did not complete|The server did not return valid JSON)/.test(message)) return 'invalid'
  if (/^(fetch failed|Unable to connect|Connection refused|NetworkError)/i.test(message)) return 'network'
  return 'upstream'
}

export function summarize({ analysis, samples }: DetectResult) {
  const failed = samples.filter(s => s.state === 'failed').length
  const used = analysis?.used_outputs ?? samples.filter(s => s.state === 'complete' || s.state === 'truncated').length
  const scoringError = !analysis && used > 0 && !samples.some(s => s.state === 'cancelled')
  const ranked = analysis && ['scored', 'partial'].includes(analysis.decision)
  return {
    decision: scoringError ? 'scoring_error' : analysis?.decision,
    states: samples.map(s => s.state),
    issues: samples.map(sampleIssue),
    status: ranked ? 'Ranked' : failed === 3 ? 'Request failed' : 'Inconclusive',
    used,
    failed,
    candidates: ranked ? analysis.results.map(r => ({
      name: r.display_name || r.model, family: r.family_name || '',
      probability: analysis.decision === 'scored' ? r.probability : null
    })) : []
  }
}
