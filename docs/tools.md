# Use the tools

## Metadata

Open **Metadata** to inspect the title, descriptions, canonical declarations, robots tags, hreflang and full metadata captured from the current document. Lengths are counts, since snippets depend on the search engine and display. JSON-LD inspection checks JSON syntax and reads declared types. The preview presents Open Graph and X text and displays any image URL without loading it.

## Content

Open **Content** for the heading outline, links and images. A level skip indicates a jump of more than one level in source order. Internal links share the exact origin, including scheme and port, with the inspected page. Links that use other protocols appear as **Other**. The images table distinguishes missing, empty, whitespace-only and filled alt attributes. Empty alt text may be appropriate for decorative images.

Choose **Highlight headings** or **Highlight nofollow** to mark entries in the current document. Use **Clear highlights** or reload the webpage to remove them. Use the links filter before exporting a filtered links CSV.

## Site checks

- **Robots.txt** shows directive lines from the root file.
- **Sitemap.xml** reads the root sitemap or sitemap index. It lists locations and checks URL syntax. External entities, child sitemaps and listed URLs are left unloaded.
- **Link statuses** sends HEAD to at most 20 deduplicated, query-free, same-origin links. A redirect result shows that a redirect was returned. Some sites handle HEAD and GET differently or require authentication. Requests time out after four seconds each.
- **Google site search** opens the exact displayed domain or page search. It is an exploratory search, with no guarantee that a returned or absent result reflects indexing status.

Inspection covers the top-level rendered document. Counts show DOM totals. The report collects up to 500 entries per category and displays up to 50 table rows at once. The CSV keeps all collected rows for the active filter. Individual values are bounded. JSON-LD parsing is limited to 16 Ki characters per block, and downloaded crawl files to 512 KiB. Browser restrictions can prevent inspection or site checks on some pages.

## Try the demo

From the source root, run `npm run demo` and open the printed local URL. The fictional Trail Notes page includes a skipped heading level, three alt-text states, a nofollow external link, one missing internal link and a redirect. The demo returns robots.txt and sitemap.xml from the same origin. Use a regular public hostname when you want to try the Google search options.
