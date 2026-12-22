export const PAGE_HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>TSun OSS Telemetry</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; background: #fdfcf8; color: #1c1c1c; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
  main { max-width: 880px; margin: 0 auto; padding: 48px 20px 64px; }
  .brand { font-size: 13px; letter-spacing: .18em; text-transform: uppercase; border-bottom: 1px solid #1c1c1c; padding-bottom: 14px; }
  h1 { font-size: clamp(30px, 6vw, 52px); line-height: 1.05; margin: 36px 0 14px; font-weight: 700; }
  p { line-height: 1.6; max-width: 62ch; }
  .row { border-top: 1px solid #d8d5cc; padding: 22px 0; }
  label { display: block; font-size: 12px; letter-spacing: .14em; text-transform: uppercase; margin-bottom: 8px; }
  input { width: 100%; padding: 13px 14px; border: 1px solid #1c1c1c; border-radius: 0; background: #fff; color: #1c1c1c; font: inherit; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 18px; }
  @media (max-width: 640px) { .grid { grid-template-columns: 1fr; } }
  button { padding: 12px 18px; border: 1px solid #1c1c1c; border-radius: 0; background: #1c1c1c; color: #fdfcf8; font: inherit; cursor: pointer; }
  button.ghost { background: transparent; color: #1c1c1c; }
  img.preview { width: 100%; height: auto; display: block; border: 1px solid #d8d5cc; background: #08090c; }
  textarea { width: 100%; min-height: 150px; padding: 14px; border: 1px solid #1c1c1c; border-radius: 0; background: #fff; color: #1c1c1c; font: inherit; font-size: 13px; line-height: 1.55; }
  .actions { display: flex; gap: 12px; flex-wrap: wrap; margin-top: 14px; }
  footer { border-top: 1px solid #1c1c1c; padding-top: 14px; font-size: 13px; }
  a { color: inherit; }
</style>
</head>
<body>
<main>
  <div class="brand">TSun OSS Telemetry — Beta</div>
  <h1>Your open-source impact, one link in your README.</h1>
  <p>No script. No secrets. No workflow. Enter a GitHub username, copy the snippet, and the SVG keeps itself updated from public GitHub data.</p>

  <div class="row grid">
    <div>
      <label for="username">GitHub username</label>
      <input id="username" placeholder="your_username" autocomplete="off" spellcheck="false">
    </div>
    <div>
      <label for="exclude">Exclude owners (optional)</label>
      <input id="exclude" placeholder="your_org, another_org" autocomplete="off" spellcheck="false">
    </div>
  </div>

  <div class="row">
    <label>Preview</label>
    <img class="preview" id="preview" alt="Open Source Impact preview">
    <div class="actions">
      <button type="button" id="dark">Dark</button>
      <button type="button" id="light" class="ghost">Light</button>
    </div>
  </div>

  <div class="row">
    <label for="snippet">Paste into README.md</label>
    <textarea id="snippet" readonly></textarea>
    <div class="actions">
      <button type="button" id="copy">Copy snippet</button>
    </div>
  </div>

  <footer>Public data only in this beta. Counts refresh about every 6 hours; GitHub image caching can delay README updates.</footer>
</main>
<script>
  const username = document.getElementById('username');
  const exclude = document.getElementById('exclude');
  const preview = document.getElementById('preview');
  const snippet = document.getElementById('snippet');
  let theme = 'dark';
  function clean(value) { return value.trim().replace(/^@/, ''); }
  function svgUrl(forTheme) {
    const user = clean(username.value) || 'your_username';
    const params = new URLSearchParams({ theme: forTheme });
    if (exclude.value.trim()) params.set('exclude', exclude.value.trim());
    return location.origin + '/u/' + encodeURIComponent(user) + '.svg?' + params;
  }
  function update() {
    preview.src = svgUrl(theme);
    snippet.value = '<picture>\\n  <source media="(prefers-color-scheme: dark)" srcset="' + svgUrl('dark') + '">\\n  <source media="(prefers-color-scheme: light)" srcset="' + svgUrl('light') + '">\\n  <img alt="Open Source Impact" src="' + svgUrl('dark') + '">\\n</picture>';
  }
  username.addEventListener('input', update);
  exclude.addEventListener('input', update);
  document.getElementById('dark').addEventListener('click', () => { theme = 'dark'; update(); });
  document.getElementById('light').addEventListener('click', () => { theme = 'light'; update(); });
  document.getElementById('copy').addEventListener('click', async (event) => {
    await navigator.clipboard.writeText(snippet.value);
    event.target.textContent = 'Copied';
    setTimeout(() => { event.target.textContent = 'Copy snippet'; }, 1500);
  });
  update();
</script>
</body>
</html>
`;
