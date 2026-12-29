<h1 align="center">MagProbe</h1>
<p align="center">Compare model fingerprints in Magpie and see which reference models most closely match the replies.</p>
<p align="center"><a href="README.md">简体中文</a> · <strong>English</strong></p>
<p align="center">
  <a href="https://github.com/Jov3c/MagProbe/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/Jov3c/MagProbe/actions/workflows/ci.yml/badge.svg?branch=main"></a>
  <a href="LICENSE"><img alt="MIT" src="https://img.shields.io/badge/License-MIT-278457?style=flat-square"></a>
  <a href="https://www.typescriptlang.org/"><img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&amp;logo=typescript&amp;logoColor=white"></a>
  <a href="https://bun.sh/"><img alt="Bun" src="https://img.shields.io/badge/Bun-171717?style=flat-square&amp;logo=bun&amp;logoColor=white"></a>
  <a href="https://nodejs.org/"><img alt="Node.js 24" src="https://img.shields.io/badge/Node.js-24-43853D?style=flat-square&amp;logo=nodedotjs&amp;logoColor=white"></a>
  <a href="https://esbuild.github.io/"><img alt="esbuild" src="https://img.shields.io/badge/esbuild-FFCF00?style=flat-square&amp;logo=esbuild&amp;logoColor=black"></a>
  <a href="https://playwright.dev/"><img alt="Playwright" src="https://img.shields.io/badge/Playwright-2E7852?style=flat-square"></a>
</p>

MagProbe adds a sidebar page to [Magpie](https://github.com/yetone/magpie). It sends sampling requests through your configured Magpie gateway, then ranks the replies locally against the [Dubias](https://github.com/Ikaleio/dubias) reference bank. You can use your existing providers without entering another API key.

## Installation

Run this command on a machine with Magpie installed.

```sh
magpie plugin add github:Jov3c/MagProbe
```

Alternatively, [download the repository ZIP](https://github.com/Jov3c/MagProbe/archive/refs/heads/main.zip), extract it and add the folder containing `package.json` as a local plugin in Magpie. The repository includes the runtime files. No build is required.

## Run a check

1. Enable the plugin and open **Plugins → MagProbe** in the sidebar. The page opens in Simplified Chinese by default. Select **English** in the upper right.
2. Choose a provider, search for a model and verify the full ID under **Target**, such as `demo/deepseek-v4.1-flash`. Routing groups can send samples to different backends.
3. Select **Run detection** to follow sampling progress. Review the closest match and compare the ranked candidates. Expand **Samples** to see the status of each request and any errors.

Models marked **Checked** have a recent report in the current page. Switch back to view it, or select **Run again** to request new samples. Reloading or closing the page clears these reports. If refreshing the list removes the current model, select another target before running a check.

Open **Bank** to search by model name or ID, filter by family and check sample counts and the bank update time. Try `hy4` for Hunyuan. Switching views keeps a running check active.

> Each round sends three sequential Chat Completions requests. Your provider may charge for them. Cancelling stops subsequent samples. Requests already sent may still incur charges.

![MagProbe showing the requested model, valid samples, confidence and candidate ranking](docs/preview.en.png)

*The screenshot uses simulated data to illustrate the results.*

## Interpreting results

| Result | Meaning |
| --- | --- |
| Ranking with confidence | Three samples are valid and calibration is available. The first eight candidates appear by default. Select **Show all** for the full ranking. |
| Ranking only | Fewer than three samples are valid, or calibration is unavailable. |
| Inconclusive | The replies differ too much from the reference bank, or there is too little evidence to rank candidates. |
| Request failed | Expand the sample details to check for access errors, rate limits, timeouts or refusals. |

**Confidence is relative to the models in the reference bank.** The 81.3% in the screenshot cannot establish which model the provider actually served. A model outside the bank may resemble a listed candidate.

## Network and privacy

- **Requests.** Opening the detection page or refreshing the list requests models from the local Magpie gateway. Starting a check sends the selected model ID and generated test prompts to the gateway, which forwards requests to the configured provider. Browsing the bank requires no provider requests. Both listing and sampling reject redirects.
- **Local scoring.** The plugin includes the reference bank and scores replies locally. MagProbe does not read agent sessions or save replies or gateway keys. The gateway and provider may keep their own logs.
- **Installation warnings.** Magpie may flag outbound requests and local file access. The plugin runs a local service that reads its UI and reference files. Changing the language saves only `zh-CN` or `en` in `magprobe/language` under the host user's configuration directory.

## Development

Use Node.js 24 and npm. Magpie loads the plugin with Bun. For standalone development, run it with Node.js.

```sh
npm ci --ignore-scripts
npm run check
npx playwright install chromium
npm run test:browser
npm start
```

Open the [local page](http://127.0.0.1:3497). The gateway defaults to `127.0.0.1:3425`. Magpie supplies `MAGPIE_ADDR` and `MAGPIE_KEY` in the plugin host. Tests use a mock gateway. Starting a check manually sends real requests to the selected provider.

Read the [development conventions](https://github.com/Jov3c/MagProbe/blob/main/AGENTS.md) and [CI guidelines](https://github.com/Jov3c/MagProbe/blob/main/.github/CI.md) before contributing.

## Credits and license

Thanks to [Magpie](https://github.com/yetone/magpie) for the plugin platform and gateway, and to [Dubias](https://github.com/Ikaleio/dubias) for the fingerprinting algorithm and reference data.

MagProbe uses the [MIT License](LICENSE) and retains the [original Dubias MIT license](https://github.com/Ikaleio/dubias/blob/main/LICENSE) and copyright notice, `Copyright (c) 2026 xqy2006`. See [THIRD_PARTY_NOTICES](THIRD_PARTY_NOTICES) for bundled dependencies and their licenses.
