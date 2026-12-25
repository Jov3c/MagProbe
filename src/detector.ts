import { loadDetector, type DetectResult } from 'lmfpd-sdk'

export async function detect(baseUrl: string, apiKey: string, model: string, signal: AbortSignal) {
  const detector = await loadDetector()
  signal.throwIfAborted()
  return summarize(await detector.detect({
    baseUrl, apiKey, model, api: 'chat_completions', stream: false, parallel: 1
  }, { signal }))
}

export function summarize({ analysis, samples }: DetectResult) {
  const failed = samples.filter(s => s.state === 'failed').length
  const scored = analysis?.decision === 'scored'
  return {
    status: scored ? 'Ranked' : failed === 3 ? 'Request failed' : 'Inconclusive',
    used: analysis?.used_outputs ?? 0,
    failed,
    candidates: scored ? analysis.results.slice(0, 5).map(r => ({
      name: r.display_name || r.model, probability: r.probability
    })) : []
  }
}
