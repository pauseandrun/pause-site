# pause-site

Landing page for p.ause at https://pauseand.run, served by GitHub Pages from the `main` branch root.

- `index.html`, `machi.css`, `machi.js`: the page (the "Machi" design; pixel scenes are drawn on `<canvas>` by `machi.js`). No build step.
- The four requests in "The problem" (`.gate`) are in `index.html`, each with its answer without the check and with it. Each request sets off when its row comes into view: it gets a yes, then the missing check slides in and it gets a no. It plays once and never holds the page. Without JavaScript, or with reduced motion, both answers show.
- "p.ause at work" (`.scan`): `machi.js` goes through an invented app page by page as the visitor scrolls. The map copies the report of the client service: one square per page, grouped by area, with the same four results. Once it has been seen to the end it stays finished and the extra scroll distance is removed, so scrolling back is short. The counts in `index.html` must match `AREAS` and `FOUND` (38 pages).
- The invoice example (`.tries`) is in `index.html` with its answers. `machi.js` draws the people and gives the answers one by one as the section scrolls into view.
- The switches (`.switches`): `machi.js` draws a room for each (`ROOMS`) and writes the line under each one (`says`). The rules follow the product design: everything needs reading, and nothing is confirmed or fixed without the sealed copy.
- The last scene (`.ending`): code is written very fast and stops at a leak, the line is corrected, and the cursor grows into a pause sign. The code is already racing when the picture comes into view, so nothing waits; the rest plays once by itself. The lines beside the pointer become a little brighter.
- `fonts/`: self-hosted Inter and JetBrains Mono (latin subset, SIL Open Font License; licence texts alongside). No third-party requests. See "Fonts" below.
- `og.png`: link-preview image (1200x630), a still of the daytime street scene.
- Link previews: the `<head>` of `index.html` names just p.ause as title (browser tab, search results and shared links) and author, with the day the site first went online (2026-12-11) as publication date. The date is there three times (two `<meta>` tags and the JSON-LD block) because sites read different ones; keep them the same.
- `404.html`: not-found page. Uses absolute paths because GitHub Pages serves it at any missing URL.
- `.well-known/security.txt`: where to report a security issue (RFC 9116). Renew `Expires` before 2027-12-17.
- `CNAME`: custom domain for GitHub Pages.
- `openai-business-profile-*.html`: OpenAI business profile domain verification file. Do not edit or rename it.
- `.nojekyll`: serve files as-is.

## Speed

Most of the work of this page is redrawing its pictures, so keep these two rules in `machi.js`:

- A `loop` draws only when its picture changes. `draw` returns how many milliseconds the picture stays the same (the street 66, the rooms 125), and the page rests until then. For 0 it draws on every frame of the screen, which keeps a slow phone 70 to 90% busy.
- `paint` sends a pixel picture to its canvas in one step, and not at all if nothing changed. Colours must be written as `#rrggbb`.

## Fonts

Each font is two files. The first holds English letters and the usual signs. The `-more` file holds accents and rarer signs, and a browser fetches it only if a page uses one of them. The `unicode-range` lines in `machi.css` must match the files. Both were cut from the latin files in commit `7ed00c2`:

```sh
pip install fonttools brotli
pyftsubset inter-latin.woff2 --flavor=woff2 --name-IDs='*' --layout-features=kern,mark,mkmk,ccmp,locl,calt,tnum,pnum --unicodes="<the range from machi.css>" --output-file=fonts/inter-latin.woff2
pyftsubset jetbrains-mono-latin.woff2 --flavor=woff2 --name-IDs='*' --layout-features=mark,ccmp,locl --unicodes="<the range from machi.css>" --output-file=fonts/jetbrains-mono-latin.woff2
```

The code font has no ligatures, so `!=` stays two signs.

## Content Security Policy

`index.html` sets a CSP in a `<meta>` tag (GitHub Pages can't send headers). Everything loads from the site itself. The one inline script is allowed by its SHA-256 hash, so if you change that script, recompute the hash:

```sh
python3 -c "import hashlib,base64,re;s=open('index.html').read();m=re.search(r'<script>(.*?)</script>',s);print(base64.b64encode(hashlib.sha256(m.group(1).encode()).digest()).decode())"
```

Don't add inline `style="..."` attributes or `onload=` handlers; the policy blocks them.
