<img src="assets/toolkit-128.png" alt="" width="50">

# HubMir SEO Toolkit

Inspect technical on-page SEO directly in Chrome, Edge or Firefox. The Toolkit works on the active tab and runs with no account or runtime dependencies.

## Install version 1.0.0 locally

Download the browser ZIP for [v1.0.0](https://github.com/hubmirhq/seo-toolkit/releases/tag/v1.0.0), or generate it from this repository with `python3 scripts/build.py dist`.

| Browser | Local installation |
| --- | --- |
| Chrome | Extract `seo-toolkit-chromium.zip`. Open `chrome://extensions`, enable **Developer mode**, choose **Load unpacked**, and select the folder containing `manifest.json`. |
| Edge | Extract the same Chromium ZIP. Open `edge://extensions`, enable **Developer mode**, choose **Load unpacked**, and select the folder containing `manifest.json`. |
| Firefox desktop | Open `about:debugging#/runtime/this-firefox` and use **Load Temporary Add-on** to select `seo-toolkit-firefox.zip`. Firefox removes this unsigned add-on on restart. |

Open an HTTP or HTTPS page and choose **HubMir SEO Toolkit → Inspect page** from the browser toolbar. See the [installation guide](docs/installation.md) for the Firefox Android development path and checksum verification.

## What you can inspect

| Area | Tools |
| --- | --- |
| Search snippet and markup | Titles and description lengths, canonical URLs, robots meta directives, hreflang, page metadata and JSON-LD syntax and types |
| Social previews | Text previews for Open Graph and X, with image URLs displayed as text |
| On-page content | H1–H6 outline and highlighting, internal/external link filters, nofollow inspection and highlighting, image dimensions and alt text |
| CSV | Export filtered links or collected images to a local file |
| Site checks | Read robots.txt and sitemap.xml, check HTTP responses for eligible same-origin links, and open a Google site search for the domain or page |

![HubMir SEO Toolkit inspecting the fictional Trail Notes website](assets/toolkit-inspection.png)

For example, open [the Trail Notes demo](examples/trail-notes.html) via the local [demo server](docs/tools.md#try-the-demo). Look for the skipped heading level in **Content**, filter for nofollow links and export the result. Use **Site checks** to inspect the demo’s robots.txt and sitemap.xml or see a simulated 404 link response.

## Privacy and scope

Inspection and CSV generation stay in the browser. A click on a site check requests the inspected site. A click on a search opens Google with the query shown in the popup. Read the [privacy details](PRIVACY.md) and [tool limits](docs/tools.md) for request behavior and coverage.

[Advanced website analytics and integrations](https://hubmir.com/) are available in the separate HubMir platform. The Toolkit omits HubMir accounts, report sync, server audits, TLS certificate diagnostics and WHOIS/RDAP.

## Develop

Use Python 3.9+ to build and Node.js 22+ for tests and the demo. The [development guide](docs/development.md) covers the modules, reproducible builds and browser tests. See [Contributing](CONTRIBUTING.md), [Security](SECURITY.md), [License](LICENSE) and [Trademarks](TRADEMARKS.md).
