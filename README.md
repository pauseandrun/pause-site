# pause-site

Landing page for p.ause at https://pauseand.run, served by GitHub Pages from the `main` branch root.

- `index.html`, `machi.css`, `machi.js`: the page (the "Machi" design; pixel scenes are drawn on `<canvas>` by `machi.js`). No build step.
- The four requests in "The problem" (`.gate`) are in `index.html`, each with its answer without the check and with it. `machi.js` ties them to the scroll position: first every request gets a yes, then the checks slide in. The heading and the diagram (`.stage`) stay on the screen together while that happens, on screens tall enough for both. Without JavaScript, or with reduced motion, both answers show.
- "p.ause at work" (`.scan`): `machi.js` goes through an invented app page by page as the visitor scrolls. The map copies the report of the client service: one square per page, grouped by area, with the same four results. The counts in `index.html` must match `AREAS` and `FOUND` (38 pages).
- The invoice example (`.tries`) is in `index.html` with its answers. `machi.js` draws the people and gives the answers one by one as the section scrolls into view.
- The switches (`.switches`): `machi.js` draws a room for each (`ROOMS`) and writes the line under each one (`says`). The rules follow the product design: everything needs reading, and nothing is confirmed or fixed without the sealed copy.
- The last scene (`.ending`): code is written very fast and stops at a leak, the line is corrected, and the cursor grows into a pause sign. It plays once by itself, does not follow the scroll, and the lines beside the pointer become a little brighter.
- `fonts/`: self-hosted Inter and JetBrains Mono (latin subset, SIL Open Font License; licence texts alongside). No third-party requests.
- `og.png`: link-preview image (1200x630), a still of the daytime street scene.
- `404.html`: not-found page. Uses absolute paths because GitHub Pages serves it at any missing URL.
- `.well-known/security.txt`: where to report a security issue (RFC 9116). Renew `Expires` before 2027-12-17.
- `CNAME`: custom domain for GitHub Pages.
- `openai-business-profile-*.html`: OpenAI business profile domain verification file. Do not edit or rename it.
- `.nojekyll`: serve files as-is.


## Content Security Policy

`index.html` sets a CSP in a `<meta>` tag (GitHub Pages can't send headers). Everything loads from the site itself. The one inline script is allowed by its SHA-256 hash, so if you change that script, recompute the hash:

```sh
python3 -c "import hashlib,base64,re;s=open('index.html').read();m=re.search(r'<script>(.*?)</script>',s);print(base64.b64encode(hashlib.sha256(m.group(1).encode()).digest()).decode())"
```

Don't add inline `style="..."` attributes or `onload=` handlers; the policy blocks them.
