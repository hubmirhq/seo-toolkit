# Install locally

Build the ZIPs with `python3 scripts/build.py dist` or download them from the Toolkit’s [GitHub Releases](https://github.com/hubmirhq/seo-toolkit/releases). Compare their SHA-256 hashes with `SHA256SUMS.txt`. For example, use `sha256sum -c SHA256SUMS.txt` from the directory holding all three files, or use `Get-FileHash -Algorithm SHA256` on each ZIP in Windows PowerShell.

## Chrome or Edge

1. Extract `seo-toolkit-chromium.zip`.
2. Open the browser’s extensions page and enable **Developer mode**.
3. Select **Load unpacked** and choose the directory with `manifest.json`.
4. Pin **HubMir SEO Toolkit** from the toolbar and use it on a normal web page.

## Firefox desktop

Use Firefox 140 or later. In `about:debugging#/runtime/this-firefox`, select **Load Temporary Add-on** and choose the Firefox ZIP. It is unsigned and is removed when Firefox restarts. Normal permanent distribution requires Mozilla signing. See [Mozilla’s temporary installation guide](https://extensionworkshop.com/documentation/develop/temporary-installation-in-firefox/).

## Firefox for Android

The popup adapts to narrow screens. Android compatibility and device installation still require validation. For development testing, follow [Mozilla’s Android workflow](https://extensionworkshop.com/documentation/develop/developing-extensions-for-firefox-for-android/) using an Android device or emulator, Firefox and `web-ext` over ADB. Start from the extracted Firefox ZIP and use a test profile. The unsigned ZIP is intended for development testing.
