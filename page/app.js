const copy = {
  search: ['搜索模型…','Search models…'], noMatches: ['没有匹配的模型','No matching models'],
  title: ['模型指纹检测','Model fingerprint detection'],
  refresh: ['刷新模型','Refresh models'],
  provider: ['供应商','Provider'], model: ['模型','Model'],
  cost: ['通过 Magpie 网关发送 3 次请求，按供应商标准计费。','Three requests via Magpie Gateway. Provider charges may apply.'],
  route: ['路由组可能将请求分配给不同供应商。','A routing group may use different providers.'],
  run: ['开始检测','Run detection'], retry: ['重新检测','Run again'], cancel: ['取消检测','Cancel'],
  samples: ['采样进度','Sampling'], sample: ['样本','Sample'], result: ['检测结果','Results'],
  confidence: ['置信度','Confidence'], queued: ['等待中','Queued'], waiting: ['请求中','Requesting'],
  streaming: ['接收中','Receiving'], truncated: ['回复截断','Truncated'], failed: ['请求失败','Request failed'],
  complete: ['已完成','Complete'], cancelled: ['已取消','Cancelled'],
  valid: ['有效样本','Valid samples'], closest: ['最接近的模型','Closest match'],
  loading: ['正在获取模型…','Loading models…'], empty: ['未找到模型，请在 Magpie 中配置供应商后刷新。','Configure a provider in Magpie and refresh.'],
  gateway: ['无法获取模型，请检查网关地址与访问权限。','Check the gateway address and access permissions.'],
  error: ['检测中断，请检查网关连接和指纹库下载是否正常。','Check the gateway connection and reference bank download.'],
  busy: ['已有检测正在进行，请稍后重试。','A detection is already running. Try again later.'],
  unavailable: ['暂时无法判断','Inconclusive'],
  check: ['请检查网关认证及模型对 Chat Completions 的支持。','Check gateway authentication and Chat Completions support.'],
  notModel: ['回复的数字分布不符合参考模型特征，无法给出可靠排名。','The number distribution is unlike reference model outputs. No reliable ranking is available.'],
  insufficient: ['有效样本不足，请检查采样状态后重新检测。','Insufficient samples. Check the sample status and try again.'],
  partial: ['仅展示参考排名。需要 3 份有效样本才能计算置信度。','Preliminary ranking only. Confidence requires three valid samples.'],
  low: ['置信度较低，多个候选模型的特征可能相似。','Low confidence. Several candidates may have similar fingerprints.'],
  note: ['排名仅比较 Dubias 指纹库内的模型，不能单独证明模型身份。','Ranks compare models in the Dubias bank only and cannot establish identity.'],
  more: ['查看全部','Show all'], less: ['收起','Show fewer']
}
const $ = id => document.getElementById(id)
const t = key => copy[key][Number($('language').value === 'en')]
const provider = $('provider'), model = $('model')
const group = id => id.includes('/') ? id.split('/')[0] : 'Gateway'
const root = document.documentElement
root.style.colorScheme = new URLSearchParams(location.search).get('theme') || 'light dark'
if (location.hash) {
  const tokens = JSON.parse(decodeURIComponent(location.hash.slice(1)))
  for (const name of ['bg','card','fg','line','muted','accent','accent-fg','green','amber','font']) {
    if (tokens[name]) root.style.setProperty('--' + name, tokens[name])
  }
}
let models = [], states = [], result, controller, message, expanded, started
const percent = value => (value * 100).toFixed(1) + '%'

async function request(path, options) {
  const response = await fetch(new URL(path, location.href), {
    ...options, headers: { 'X-MagProbe': 'MAGPROBE_TOKEN' }
  })
  if (!response.ok) throw Error('Service unavailable')
  const data = await response.json()
  if (data.error) throw Error(data.error)
  return data
}

function showSteps() {
  $('samples').hidden = !states.length
  $('steps').replaceChildren(...states.map((state, i) => {
    const row = document.createElement('div')
    row.className = 'step ' + state
    row.innerHTML = '<i></i>' + t('sample') + ' ' + (i + 1) + '<span>' + t(state) + '</span>'
    return row
  }))
}

function showResult() {
  const { candidates, used, decision, failed } = result
  const top = candidates[0]
  const scored = top?.probability != null
  $('meta').textContent = t('valid') + ' ' + used + '/3'
  $('caption').textContent = top ? t('closest') : model.value
  $('top').textContent = top?.name || t(failed === 3 ? 'failed' : 'unavailable')
  $('family').textContent = top?.family || ''
  $('score').hidden = !scored
  $('list').hidden = !top
  const notice = $('notice')
  const low = scored && top.probability < 0.75
  notice.classList.toggle('warn', !scored || low)
  if (!top) {
    notice.textContent = t(failed === 3 ? 'check' : decision === 'not_model' ? 'notModel' : 'insufficient')
    return
  }
  notice.textContent = scored ? (low ? t('low') + ' ' : '') + t('note') : t('partial')
  $('percent').textContent = scored ? percent(top.probability) : ''
  $('more').hidden = candidates.length <= 8
  $('more').textContent = expanded ? t('less') : t('more') + ' (' + candidates.length + ')'
  const list = document.querySelector('ol')
  list.classList.toggle('partial', !scored)
  list.replaceChildren(...candidates.slice(0, expanded ? candidates.length : 8).map((item, index) => {
    const row = document.createElement('li')
    row.innerHTML = (index + 1) + '<b></b><span></span>'
    row.querySelector('b').textContent = item.name
    row.querySelector('span').textContent = item.family
    if (scored) {
      row.insertAdjacentHTML('beforeend','<div class="track"><div class="fill"></div></div><em></em>')
      row.querySelector('.fill').style.width = item.probability * 100 + '%'
      row.querySelector('em').textContent = item.probability == null ? '—' : percent(item.probability)
    }
    return row
  }))
}

function render() {
  root.lang = $('language').value
  document.querySelectorAll('[data-t]').forEach(node => node.textContent = t(node.dataset.t))
  $('message').textContent = message ? t(message) : ''
  $('route').hidden = provider.value !== 'group'
  $('run').textContent = t(controller ? 'cancel' : result ? 'retry' : 'run')
  $('run').disabled = !model.value
  $('selected').textContent = model.value || '—'
  $('search').placeholder = t('search')
  for (const control of [provider, model, $('refresh')]) control.disabled = !!controller || message === 'loading'
  showSteps()
  $('results').hidden = !result
  if (result) showResult()
}

function reset() {
  states = []
  result = message = null
  render()
}

function selectModels(previous) {
  model.value = models.find(id => group(id) === provider.value) || ''
  if (models.includes(previous)) model.value = previous
  reset()
}

async function refresh() {
  const previous = model.value
  provider.replaceChildren()
  model.value = ''
  states = []
  result = null
  message = 'loading'
  render()
  try {
    models = (await request('models')).models
    provider.replaceChildren(...Array.from(new Set(models.map(group)), name => new Option(name)))
    if (models.includes(previous)) provider.value = group(previous)
    selectModels(previous)
    if (!models.length) message = 'empty'
  } catch {
    message = 'gateway'
  }
  render()
}

function elapsed() {
  const seconds = Math.floor((Date.now() - started) / 1000)
  document.querySelector('time').textContent = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')
}

$('run').onclick = async () => {
  if (controller) return controller.abort()
  controller = new AbortController()
  const { signal } = controller
  started = Date.now()
  message = result = null
  expanded = false
  states = ['queued','queued','queued']
  render()
  elapsed()
  const timer = setInterval(elapsed, 1000)
  async function poll() {
    if (controller?.signal !== signal || signal.aborted) return
    try {
      const progress = await request('progress', { signal })
      if (controller?.signal !== signal || signal.aborted) return
      states = progress.states
      showSteps()
      setTimeout(poll, 850)
    } catch {
      // The final response still includes all sample states.
    }
  }
  setTimeout(poll, 400)
  try {
    result = await request('detect?model=' + encodeURIComponent(model.value), { method: 'POST', signal })
    states = result.states
  } catch (error) {
    message = signal.aborted ? 'cancelled' : error.message.startsWith('Another') ? 'busy' : 'error'
    states = []
  } finally {
    clearInterval(timer)
    elapsed()
    controller = null
    render()
  }
}
$('language').onchange = render
$('more').onclick = () => { expanded = !expanded; showResult() }
$('refresh').onclick = refresh
provider.onchange = () => selectModels()

refresh()

const menu = $('menu'), search = $('search'), choices = $('choices')
function filterModels() {
  const query = search.value.trim().toLowerCase()
  const matches = models.filter(id => group(id) === provider.value && id.toLowerCase().includes(query))
  choices.replaceChildren(...matches.map(id => {
    const option = document.createElement('button')
    option.textContent = id
    option.setAttribute('aria-pressed', String(model.value === id))
    option.onclick = () => {
      menu.hidePopover()
      if (model.value !== id) {
        model.value = id
        reset()
      }
      model.focus()
    }
    return option
  }))
  if (!matches.length) choices.textContent = t('noMatches')
}

menu.ontoggle = () => {
  if (!menu.matches(':popover-open')) return
  const rect = model.getBoundingClientRect()
  const width = Math.min(innerWidth - 16, Math.max(280, rect.width))
  menu.style.width = width + 'px'
  menu.style.left = Math.min(rect.left, innerWidth - width - 8) + 'px'
  menu.style.top = rect.bottom + 4 + 'px'
  search.value = ''
  filterModels()
  search.focus()
}
search.oninput = filterModels
menu.onkeydown = event => {
  const current = document.activeElement
  if (event.key === 'Enter' && current === search) choices.querySelector('button')?.click()
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault()
    if (event.key === 'ArrowDown') (current === search ? choices.firstElementChild : current.nextElementSibling)?.focus()
    else (current.previousElementSibling || search).focus()
  }
}
