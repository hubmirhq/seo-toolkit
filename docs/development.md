# Develop and test

The project uses JavaScript ES modules, HTML, CSS, the browser’s WebExtension API and the Python standard library for packaging. It builds without installing dependencies.

| Module | Purpose |
| --- | --- |
| `src/tools/snapshot.mjs` | Serializable DOM capture for the active tab’s isolated world |
| `src/tools/metadata.mjs` | Metadata, language references, robots, social preview and JSON-LD |
| `src/tools/content.mjs` | Heading structure, links and image alt states |
| `src/tools/urls.mjs` | HTTP URL validation, same-origin request targets and search URLs |
| `src/tools/network.mjs` | Same-origin checks and local parsing of crawl file responses |
| `src/tools/csv.mjs` | CSV quoting and protection for formula-like cells |
| `src/extension/` | Popup, browser permissions, highlighting and report rendering |
| `manifests/` | Browser-specific MV3 manifests |

Pass a snapshot to the pure inspection functions or use the [demo page](../examples/trail-notes.html) as an input. Extend the fixture and tests when changing reported behavior.

## Reproducible builds

Run `python3 scripts/build.py dist`. Both ZIPs are built from an explicit file list with fixed ZIP headers and timestamps. Repeating the command from the same source gives the same hashes. The Chromium manifest pins a public development key for a stable unpacked ID. The Firefox manifest uses its own Gecko ID.

## Tests

Run `npm test` with Node.js 22 or newer. To exercise the complete packaged extension in a recent Chrome for Testing or Chromium build that supports `Extensions.triggerAction`, pass an extracted Chromium ZIP and browser binary:

```sh
node tests/chromium.mjs /path/to/chrome /path/to/unpacked
```

The test starts a local synthetic site and a temporary browser profile. External DNS resolution is disabled for the test browser. Provide an optional third path for a screenshot of the popup. On Linux with an X11 display, set TOOLKIT_XDOTOOL to the xdotool executable to drive the default toolbar keyboard shortcut in a visible browser. Run the Firefox smoke test with a recent GeckoDriver that supports temporary add-on installation and a local Firefox binary:

```sh
node tests/firefox.mjs /path/to/geckodriver /path/to/firefox dist/seo-toolkit-firefox.zip
```

This test uses a temporary headless profile. GeckoDriver’s system access is used to open the toolbar popup and drive its DOM in a test-only in-process extension context.

For a manual check in any desktop browser, install locally, open the demo and run each section from the toolbar. Inspect Network or a local capture to check that only requested site checks go to the demo.
