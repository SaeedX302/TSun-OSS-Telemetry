const CSS = `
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
`;

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function shell(title, body) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<style>${CSS}</style>
</head>
<body>
<main>
${body}
</main>
</body>
</html>
`;
}

export function renderLogin({ error = "", oauthReady = false, sessionReady = false } = {}) {
  return shell("Login — TSun OSS Telemetry", `
  <div class="brand">TSun OSS Telemetry — Beta</div>
  <h1>Login with GitHub.</h1>
  <p>The generator is for logged-in users only, so your SVG can include complete data — private-repo PRs too, not just public ones. README image links themselves stay public, or GitHub could not render them.</p>
  ${error ? `<p><strong>${escapeHtml(error)}</strong></p>` : ""}
  <div class="row">
    ${oauthReady
      ? `<a href="/auth/github"><button type="button">Login with GitHub</button></a>
         <p>Permissions requested: <code>read:user</code> (who you are), <code>repo</code> (complete PR data incl. private repos), <code>read:org</code> (private organisation repos you can access). Read-only use: this app never writes to your account.</p>`
      : `<p><strong>GitHub login is not configured on this server yet</strong> (missing GITHUB_CLIENT_ID / GITHUB_CLIENT_SECRET).</p>`}
  </div>
  <div class="row">
    <label for="token">Or login with a GitHub token (ghp_…)</label>
    ${sessionReady ? `
    <form method="post" action="/auth/token">
      <input id="token" name="token" type="password" placeholder="ghp_YOUR_TOKEN" autocomplete="off" spellcheck="false" required>
      <div class="actions"><button type="submit">Login with token</button></div>
    </form>
    <p>Use a token with <code>repo</code> + <code>read:org</code> + <code>read:user</code> scopes for complete data. Your token is kept only inside encrypted cookies/links on your side — it is not stored in a database and never logged. Revoking it on GitHub stops new data fetches; an already-cached README image can keep showing the old counts for up to about an hour.</p>`
    : `<p><strong>Token login is not configured on this server yet</strong> (missing SESSION_SECRET).</p>`}
  </div>
  <footer>Public SVG links already in READMEs keep working without login.</footer>`);
}

export function renderPage({ login, privateBlob, complete = false }) {
  return shell("TSun OSS Telemetry", `
  <div class="brand">TSun OSS Telemetry — Beta</div>
  <h1>Your open-source impact, one link in your README.</h1>
  <p>Logged in as <strong>@${escapeHtml(login)}</strong>. <a href="/auth/logout">Logout</a></p>

  <div class="row grid">
    <div>
      <label for="username">GitHub username</label>
      <input id="username" value="${escapeHtml(login)}" autocomplete="off" spellcheck="false">
    </div>
    <div>
      <label for="exclude">Exclude owners (optional)</label>
      <input id="exclude" placeholder="your_org, another_org" autocomplete="off" spellcheck="false">
    </div>
  </div>

  <div class="row">
    <label>Preview (${complete ? "complete data, incl. private" : "public data"})</label>
    <img class="preview" id="preview" alt="Open Source Impact preview">
    <div class="actions">
      <button type="button" id="dark">Dark</button>
      <button type="button" id="light" class="ghost">Light</button>
    </div>
  </div>

  ${complete ? `<div class="row">
    <label for="snippet">Complete-data snippet for README.md (private link — anyone with it sees the counts)</label>
    <textarea id="snippet" readonly></textarea>
    <div class="actions"><button type="button" id="copy">Copy snippet</button></div>
  </div>` : `<div class="row">
    <p><strong>Complete-data link unavailable:</strong> this credential does not show the <code>repo</code> scope, so private-repository access cannot be verified. You still get the public-data snippet below. Log in with GitHub (granting <code>repo</code>) or use a classic token with <code>repo</code> + <code>read:org</code> + <code>read:user</code> for complete data.</p>
  </div>`}

  <div class="row">
    <label for="public-snippet">Public-data snippet (no login data, works for any username)</label>
    <textarea id="public-snippet" readonly></textarea>
    <div class="actions"><button type="button" id="copy-public" class="ghost">Copy public snippet</button></div>
  </div>

  <footer>Counts refresh about every 24 hours; GitHub image caching can delay README updates a little.</footer>
<script>
  const username = document.getElementById('username');
  const exclude = document.getElementById('exclude');
  const preview = document.getElementById('preview');
  const snippet = document.getElementById('snippet');
  const publicSnippet = document.getElementById('public-snippet');
  const privateBlob = ${JSON.stringify(privateBlob || null)};
  let theme = 'dark';
  function clean(value) { return value.trim().replace(/^@/, ''); }
  function params(forTheme) {
    const p = new URLSearchParams({ theme: forTheme });
    if (exclude.value.trim()) p.set('exclude', exclude.value.trim());
    return p;
  }
  function privateUrl(forTheme) { return location.origin + '/p/' + privateBlob + '.svg?' + params(forTheme); }
  function publicUrl(forTheme) {
    const user = clean(username.value) || 'your_username';
    return location.origin + '/u/' + encodeURIComponent(user) + '.svg?' + params(forTheme);
  }
  function picture(urlFor) {
    return '<picture>\\n  <source media="(prefers-color-scheme: dark)" srcset="' + urlFor('dark') + '">\\n  <source media="(prefers-color-scheme: light)" srcset="' + urlFor('light') + '">\\n  <img alt="Open Source Impact" src="' + urlFor('dark') + '">\\n</picture>';
  }
  function update() {
    preview.src = privateBlob ? privateUrl(theme) : publicUrl(theme);
    if (snippet) snippet.value = picture(privateUrl);
    publicSnippet.value = picture(publicUrl);
  }
  username.addEventListener('input', update);
  exclude.addEventListener('input', update);
  document.getElementById('dark').addEventListener('click', () => { theme = 'dark'; update(); });
  document.getElementById('light').addEventListener('click', () => { theme = 'light'; update(); });
  async function copyFrom(area, button) {
    await navigator.clipboard.writeText(area.value);
    button.textContent = 'Copied';
    setTimeout(() => { button.textContent = button.id === 'copy' ? 'Copy snippet' : 'Copy public snippet'; }, 1500);
  }
  const copyButton = document.getElementById('copy');
  if (copyButton) copyButton.addEventListener('click', (e) => copyFrom(snippet, e.target));
  document.getElementById('copy-public').addEventListener('click', (e) => copyFrom(publicSnippet, e.target));
  update();
</script>`);
}
