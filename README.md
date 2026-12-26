# MagProbe

A [Magpie](https://github.com/yetone/magpie) sidebar page for comparing model
fingerprints with the [Dubias](https://github.com/Ikaleio/dubias) reference bank.

## Install

Extract the release ZIP and add the folder containing package.json as a local
plugin in Magpie. Enable it and open **Plugins → MagProbe**. A checkout
already includes the runtime in `dist/`. Keep it alongside `page/`.

When the repository is accessible to Magpie, install the default branch with
`magpie plugin add github:Jov3c/MagProbe`. If the installer cannot access
the private repository, use the extracted ZIP.

Select a provider and model, then choose **开始检测** (Run detection). The
language selector switches between Simplified Chinese and English. Each round sends
three sequential Chat Completions requests through the local gateway. Normal
provider charges apply. Cancellation cannot undo requests already sent.

Changing language saves only `zh-CN` or `en` in `magprobe/language` under the
host user's configuration directory (XDG_CONFIG_HOME, APPDATA or ~/.config).
All windows using that host profile share the preference.

The provider selector groups gateway model IDs by their first path segment.
Unqualified IDs appear under Gateway. Choose a provider-specific ID when
testing one endpoint. Routing groups can send samples to different backends.

## Results

Three valid responses can produce a calibrated ranking. The first eight
candidates are visible by default. Partial results show ranks without
probabilities. Expand the result header to inspect individual samples.
The report names the exact gateway ID requested. Authentication, throttling,
timeouts, refusals, invalid responses and local scoring errors are displayed
separately. Raw gateway errors and replies stay out of the UI.
Refreshing the list keeps the latest result if the model ID is unchanged.
Probabilities are relative to the reference bank. An unknown model can
resemble a listed one. Inconclusive results and request failures provide
no evidence of a model substitution.

The ZIP includes a pinned Dubias reference bank. Scoring runs
locally. MagProbe does not save responses or gateway credentials. Magpie and
the provider may apply their own logging settings.

## Installation warnings

Magpie may flag network requests in the bundled SDK. The plugin serves its
page on loopback, lists gateway models and sends generated challenges through
the local gateway. Magpie forwards them to the selected provider. The plugin
uses the bundled reference directory and does not need the SDK download path.
Both model listing and sampling reject redirects. Sample progress and the
result share one response, so the page does not poll a separate endpoint.
The host grants local service code filesystem access. MagProbe reads its UI
and reference files and does not request agent conversations.

Install the extracted CI artifact. A source checkout also contains test
clients and development files that Magpie can flag during installation.

## Development

Use Node.js 24 and npm. See [CI guidelines](https://github.com/Jov3c/MagProbe/blob/main/.github/CI.md).

```sh
npm ci
npm run check
npx playwright install chromium
npm run test:browser
npm start
```

Open http://127.0.0.1:3497 for standalone testing. The gateway defaults to
127.0.0.1:3425. Magpie supplies MAGPIE_ADDR and MAGPIE_KEY in the plugin host.
The service uses the local gateway port and binds only to loopback.

The build bundles lmfpd-sdk and lmfpd-data under their MIT licenses. See THIRD_PARTY_NOTICES.
