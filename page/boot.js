magpie.ready.then(async theme => {
  const { port } = await magpie.options.get()
  const url = new URL(magpie.service || 'http://127.0.0.1:' + (port || 3497))
  url.searchParams.set('theme', theme.dark ? 'dark' : 'light')
  location.replace(url)
}).catch(() => {
  document.querySelector('p').textContent = 'Could not start MagProbe. Re-enable the plugin and retry.'
})
