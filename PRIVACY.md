# Privacy

HubMir SEO Toolkit processes the active page in your browser, on request. It uses no account, persistent report storage, background synchronization, analytics or telemetry.

| Action | Data and destination |
| --- | --- |
| Inspect page or change the report view | Current document metadata, text and URL information are inspected in the browser. The report is held in the popup. |
| Highlight headings or nofollow links | A fixed outline style is applied to the inspected page. **Clear highlights** removes it. |
| Export CSV | A file is downloaded locally. It can contain page text and URLs, including URL query strings from the inspected DOM. Review the file before sharing it. |
| Check robots.txt or sitemap.xml | An explicit same-origin GET to the corresponding path. Cookies and referrers are omitted, redirects are left unfollowed. |
| Check link statuses | Up to 20 explicit same-origin HEAD requests. URLs with query strings or credentials are excluded and fragments are removed. Cookies and referrers are omitted. |
| Open a Google site search | Google receives the displayed hostname or origin and path. The Toolkit removes the original query and fragment and rejects credentials. Choose the page search only for public paths. Google handles the resulting browser navigation. |
| Open the HubMir website | An ordinary link opens HubMir in a new tab. |

Browser permissions are `activeTab` and `scripting`. The browser grants temporary site access when you invoke the extension. The Toolkit requests no persistent host permissions and runs no background scripts. Network checks use the web page’s same-origin fetch context, so browser policies or a site service worker may affect what is returned.

Questions about this Toolkit’s privacy behavior can be sent to [orbit@hubmir.com](mailto:orbit@hubmir.com).
