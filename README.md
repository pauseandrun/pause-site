# pause-site

Landing page for p.ause at https://pauseand.run, served by GitHub Pages from the `main` branch root.

- `index.html`, `machi.css`, `machi.js`: the page (the "Machi" design; pixel scenes are drawn on `<canvas>` by `machi.js`). No build step.
- The six cases in "The problem" are listed in `index.html` (`.cases`) and drawn by `machi.js` (`CASES`), in the same order.
- Details open in side panels: a link with class `more` opens the `<dialog class="panel">` with the same id. Without JavaScript they open through `:target`.
- The example table and its report are invented and labelled as an example. Their numbers must add up (38 pages).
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
