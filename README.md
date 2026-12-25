# MagProbe

A [Magpie](https://github.com/yetone/magpie) sidebar page for comparing model
fingerprints with the [Dubias](https://github.com/Ikaleio/dubias) reference bank.

## Install

Extract the release ZIP and add the folder containing package.json as a local
plugin in Magpie. Enable it and open **Plugins → MagProbe**. When installing
from source, build first and keep the dist directory alongside page.

Select a provider and model, then choose **Run detection**. Each round sends
three sequential Chat Completions requests through the local gateway. Normal
provider charges apply. Cancellation cannot undo requests already sent.

The provider selector groups gateway model IDs by their first path segment.
Unqualified IDs appear under Gateway. Choose a provider-specific ID when
testing one endpoint. Routing groups can send samples to different backends.

## Results

Three valid responses can produce a calibrated ranking. The first eight candidates are visible by default. Partial results show ranks without probabilities.
Probabilities are relative to the reference bank. An unknown model can
resemble a listed one. Inconclusive results and request failures provide
no evidence of a model substitution.

The SDK downloads and caches its reference bank on first use. Scoring runs
locally. MagProbe does not save responses or gateway credentials. Magpie and
the provider may apply their own logging settings.

## Development

Use Node.js 24 or newer and npm. The first integration test needs network
access to download reference data unless it is already cached.

```sh
npm ci
npm run build
npm test
npm start
```

Open http://127.0.0.1:3497 for standalone testing. The gateway defaults to
127.0.0.1:3425. Magpie supplies MAGPIE_ADDR and MAGPIE_KEY in the plugin host.
The service uses the local gateway port and binds only to loopback.

The build bundles lmfpd-sdk under its MIT license. See THIRD_PARTY_NOTICES.
