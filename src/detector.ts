import { fileURLToPath } from 'node:url'
import { loadDetector, type DetectResult } from 'lmfpd-sdk'

export async function detect(baseUrl: string, apiKey: string, model: string, signal: AbortSignal, onProgress: (index: number, state: string) => void) {
  const detector = await loadDetector({ source: fileURLToPath(new URL('../dist/data/', import.meta.url)) })
  signal.throwIfAborted()
  return summarize(await detector.detect({
    baseUrl, apiKey, model, api: 'chat_completions', stream: false, parallel: 1
  }, { signal, onSample: (i, sample) => onProgress(i, sample.state) }))
}

export function summarize({ analysis, samples }: DetectResult) {
  const failed = samples.filter(s => s.state === 'failed').length
  const ranked = analysis && ['scored', 'partial'].includes(analysis.decision)
  return {
    decision: analysis?.decision,
    states: samples.map(s => s.state),
    status: ranked ? 'Ranked' : failed === 3 ? 'Request failed' : 'Inconclusive',
    used: analysis?.used_outputs ?? 0,
    failed,
    candidates: ranked ? analysis.results.map(r => ({
      name: r.display_name || r.model, family: r.family_name || '',
      probability: analysis.decision === 'scored' ? r.probability : null
    })) : []
  }
}
