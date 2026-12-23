// TSun OSS Telemetry frontend: an instrument sheet, not a template.
// Paper, ink, hairlines, square corners, one orange signal colour.
// Patterns adapted from 21st.dev references (code block with copy,
// dev-tool landing structure, stats strip) rebuilt in zero-dependency
// server-rendered HTML/CSS/JS so every adapter serves the same page.

const CSS = `
  :root {
    --paper: #fdfcf8; --ink: #1c1c1c; --muted: #6f6a5e;
    --line: #ddd8cc; --line-strong: #1c1c1c;
    --signal: #ff5c00; --panel: #101014; --panel-ink: #f4f1e8;
  }
  * { box-sizing: border-box; }
  html { scroll-behavior: smooth; }
  body {
    margin: 0; background: var(--paper); color: var(--ink);
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    background-image:
      linear-gradient(to right, rgba(28,28,28,.035) 1px, transparent 1px),
      linear-gradient(to bottom, rgba(28,28,28,.035) 1px, transparent 1px);
    background-size: 72px 72px;
  }
  ::selection { background: var(--signal); color: #fff; }
  a { color: inherit; }
  .wrap { max-width: 1180px; margin: 0 auto; padding: 0 24px; }

  /* top bar */
  .topbar { border-bottom: 1px solid var(--line-strong); }
  .topbar .wrap { display: flex; align-items: center; gap: 12px 16px; min-height: 60px; flex-wrap: wrap; padding-top: 10px; padding-bottom: 10px; }
  .mark { width: 26px; height: 26px; flex: none; background: var(--ink); position: relative; }
  .mark::after { content: ""; position: absolute; inset: 7px; background: var(--signal); border-radius: 50%; }
  .brand { font-size: 13px; letter-spacing: .22em; text-transform: uppercase; font-weight: 700; }
  .brand small { display: block; font-size: 10px; letter-spacing: .3em; color: var(--muted); font-weight: 400; margin-top: 2px; }
  .topbar nav { margin-left: auto; display: flex; align-items: center; gap: 10px 22px; flex-wrap: wrap; min-width: 0; justify-content: flex-end; font-size: 12px; letter-spacing: .12em; text-transform: uppercase; }
  .topbar nav a { text-decoration: none; border-bottom: 1px solid transparent; padding-bottom: 2px; }
  .topbar nav a:hover { border-color: var(--signal); }
  .status { display: inline-flex; align-items: center; gap: 8px; color: var(--muted); }
  .topbar .user { max-width: 42vw; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .visually-hidden { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
  .status i { width: 8px; height: 8px; background: #1a9e4b; border-radius: 50%; animation: pulse 2.4s infinite; }
  @keyframes pulse { 0%,100% { opacity: 1; } 50% { opacity: .35; } }

  /* hero */
  .hero { display: grid; grid-template-columns: 1.05fr .95fr; gap: 56px; padding: 64px 0 56px; align-items: start; }
  @media (max-width: 900px) { .hero { grid-template-columns: 1fr; gap: 40px; padding-top: 40px; } }
  .kicker { font-size: 12px; letter-spacing: .3em; text-transform: uppercase; color: var(--signal); font-weight: 700; display: flex; align-items: center; gap: 12px; }
  .kicker::before { content: ""; width: 36px; height: 2px; background: var(--signal); }
  h1 {
    font-family: -apple-system, "Segoe UI", Inter, Roboto, Helvetica, Arial, sans-serif;
    font-size: clamp(42px, 6.2vw, 76px); line-height: .98; letter-spacing: -.03em;
    margin: 22px 0 20px; font-weight: 800;
  }
  h1 .accent { color: var(--signal); }
  h1 .outline { color: transparent; -webkit-text-stroke: 2px var(--ink); }
  .lede { font-size: 15px; line-height: 1.75; color: #3d3a33; max-width: 54ch; margin: 0; }
  .lede strong { color: var(--ink); }
  .stats { display: grid; grid-template-columns: repeat(3, 1fr); border: 1px solid var(--line-strong); margin-top: 36px; background: var(--paper); }
  .stat { padding: 18px 18px 16px; }
  .stat + .stat { border-left: 1px solid var(--line); }
  .stat b { display: block; font-family: -apple-system, "Segoe UI", Inter, sans-serif; font-size: 30px; letter-spacing: -.02em; }
  .stat b em { font-style: normal; color: var(--signal); }
  .stat span { font-size: 11px; letter-spacing: .14em; text-transform: uppercase; color: var(--muted); }
  .who { margin-top: 26px; font-size: 13px; color: var(--muted); }
  .who strong { color: var(--ink); }
  .who a { color: var(--signal); text-underline-offset: 3px; }

  /* instrument panel */
  .panel { border: 1px solid var(--line-strong); background: var(--paper); position: relative; }
  .panel::before, .panel::after { content: "+"; position: absolute; font-size: 14px; color: var(--muted); }
  .panel::before { top: -11px; left: -5px; }
  .panel::after { bottom: -12px; right: -5px; }
  .panel-head { display: flex; align-items: center; gap: 12px; padding: 12px 16px; border-bottom: 1px solid var(--line); font-size: 11px; letter-spacing: .22em; text-transform: uppercase; }
  .panel-head .dot { width: 8px; height: 8px; background: var(--signal); }
  .seg { margin-left: auto; display: inline-flex; border: 1px solid var(--line-strong); }
  .seg button { border: 0; background: transparent; color: var(--ink); font: inherit; font-size: 11px; letter-spacing: .14em; text-transform: uppercase; padding: 7px 14px; cursor: pointer; }
  .seg button.active { background: var(--ink); color: var(--paper); }
  .seg button + button { border-left: 1px solid var(--line-strong); }
  .preview-frame { background: var(--panel); padding: 18px; }
  img.preview { width: 100%; height: auto; display: block; }
  .panel-body { padding: 20px; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 18px; }
  @media (max-width: 640px) { .grid { grid-template-columns: 1fr; } }
  label { display: block; font-size: 11px; letter-spacing: .2em; text-transform: uppercase; color: var(--muted); margin-bottom: 8px; }
  input {
    width: 100%; padding: 13px 14px; border: 1px solid var(--line-strong);
    border-radius: 0; background: #fff; color: var(--ink); font: inherit; font-size: 14px;
  }
  input:focus, textarea:focus { outline: 2px solid var(--signal); outline-offset: -1px; }
  .panel-note { font-size: 12px; line-height: 1.7; color: var(--muted); margin: 16px 0 0; }

  .style-grid { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }
  .style-grid button { border: 1px solid var(--line-strong); background: var(--paper); color: var(--ink); font: inherit; font-size: 11px; letter-spacing: .12em; text-transform: uppercase; padding: 8px 12px; cursor: pointer; }
  .style-grid button.active { background: var(--ink); color: var(--paper); }
  .style-grid button:hover { border-color: var(--signal); }
  .check { display: flex; align-items: center; gap: 10px; margin-top: 18px; font-size: 12px; letter-spacing: .1em; text-transform: uppercase; cursor: pointer; }
  .check input { width: 18px; height: 18px; accent-color: var(--signal); }

  /* sections */
  section.block { border-top: 1px solid var(--line-strong); padding: 44px 0 52px; }
  .block-head { display: flex; align-items: baseline; gap: 18px; margin-bottom: 26px; flex-wrap: wrap; }
  .block-head .no { font-size: 13px; color: var(--signal); font-weight: 700; letter-spacing: .2em; }
  .block-head h2 {
    font-family: -apple-system, "Segoe UI", Inter, sans-serif;
    font-size: clamp(26px, 3.4vw, 38px); letter-spacing: -.02em; margin: 0; font-weight: 800;
  }
  .block-head p { margin: 0 0 0 auto; font-size: 12px; color: var(--muted); letter-spacing: .08em; text-transform: uppercase; }

  /* code panels */
  .code-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; align-items: start; }
  @media (max-width: 900px) { .code-grid { grid-template-columns: 1fr; } }
  .code { border: 1px solid var(--line-strong); background: var(--panel); color: var(--panel-ink); }
  .code.light { background: var(--paper); color: var(--ink); }
  .code-head { display: flex; align-items: center; gap: 10px; padding: 11px 14px; border-bottom: 1px solid rgba(128,128,128,.35); font-size: 11px; letter-spacing: .18em; text-transform: uppercase; }
  .code-head .file { opacity: .65; }
  .tag { margin-left: auto; border: 1px solid currentColor; padding: 3px 8px; font-size: 10px; letter-spacing: .16em; }
  .tag.signal { background: var(--signal); border-color: var(--signal); color: var(--ink); font-weight: 700; }
  .code textarea {
    width: 100%; min-height: 196px; padding: 16px; border: 0; border-radius: 0;
    background: transparent; color: inherit; font: inherit; font-size: 12.5px; line-height: 1.65;
    resize: vertical;
  }
  .code textarea:focus-visible { outline: 2px solid var(--signal); outline-offset: -2px; }
  .code-foot { display: flex; align-items: center; gap: 14px; padding: 12px 14px; border-top: 1px solid rgba(128,128,128,.35); }
  .code-foot span { font-size: 11px; opacity: .65; line-height: 1.5; }
  button.copy {
    margin-left: auto; flex: none; padding: 10px 18px; border: 1px solid var(--signal);
    background: var(--signal); color: var(--ink); font-weight: 700; font: inherit; font-size: 12px;
    letter-spacing: .14em; text-transform: uppercase; cursor: pointer;
  }
  button.copy:hover { background: var(--ink); border-color: var(--ink); color: var(--paper); }
  .notice { border: 1px solid var(--line-strong); border-left: 6px solid var(--signal); padding: 20px; background: var(--paper); line-height: 1.75; font-size: 14px; }
  .notice strong { text-transform: uppercase; letter-spacing: .08em; }

  /* steps */
  .steps { display: grid; grid-template-columns: repeat(3, 1fr); border: 1px solid var(--line-strong); background: var(--paper); }
  @media (max-width: 900px) { .steps { grid-template-columns: 1fr; } }
  .step { padding: 24px; }
  .step + .step { border-left: 1px solid var(--line); }
  @media (max-width: 900px) { .step + .step { border-left: 0; border-top: 1px solid var(--line); } }
  .step .n { font-size: 12px; letter-spacing: .24em; color: var(--signal); font-weight: 700; }
  .step h3 { font-family: -apple-system, "Segoe UI", Inter, sans-serif; font-size: 20px; letter-spacing: -.01em; margin: 12px 0 8px; }
  .step p { margin: 0; font-size: 13px; line-height: 1.75; color: #3d3a33; }
  .step code, .lede code, .notice code, .panel-note code { background: rgba(255,92,0,.12); padding: 1px 5px; }

  /* login */
  .login-panel { border: 1px solid var(--line-strong); background: var(--paper); }
  .login-body { padding: 26px; }
  .error { border: 1px solid var(--signal); border-left: 6px solid var(--signal); padding: 14px 16px; margin: 0 0 20px; font-size: 13px; line-height: 1.6; }
  button.primary, a.primary {
    display: flex; align-items: center; justify-content: center; gap: 12px; width: 100%;
    padding: 16px; border: 1px solid var(--ink); background: var(--ink); color: var(--paper);
    font: inherit; font-size: 14px; letter-spacing: .1em; text-transform: uppercase;
    cursor: pointer; text-decoration: none;
  }
  button.primary:hover, a.primary:hover { background: var(--signal); border-color: var(--signal); color: var(--ink); }
  .perms { margin: 20px 0 0; padding: 0; list-style: none; font-size: 12.5px; line-height: 1.6; color: #3d3a33; }
  .perms li { display: flex; gap: 12px; padding: 9px 0; border-top: 1px solid var(--line); }
  .perms code { flex: none; min-width: 92px; color: var(--signal); font-weight: 700; }
  .divider { display: flex; align-items: center; gap: 14px; margin: 26px 0; font-size: 11px; letter-spacing: .26em; text-transform: uppercase; color: var(--muted); }
  .divider::before, .divider::after { content: ""; flex: 1; height: 1px; background: var(--line); }
  .fine { font-size: 12px; line-height: 1.75; color: var(--muted); margin: 16px 0 0; }
  .demo-caption { display: flex; justify-content: space-between; font-size: 11px; letter-spacing: .18em; text-transform: uppercase; color: var(--muted); margin-top: 12px; }

  footer { border-top: 1px solid var(--line-strong); }
  footer .wrap { display: flex; gap: 18px; flex-wrap: wrap; padding-top: 20px; padding-bottom: 28px; font-size: 11px; letter-spacing: .16em; text-transform: uppercase; color: var(--muted); }
  footer .right { margin-left: auto; }
  footer b { color: var(--ink); }

  /* SVG showcase */
  .showcase { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; }
  @media (max-width: 900px) { .showcase { grid-template-columns: 1fr; } }
  .show-card { border: 1px solid var(--line-strong); }
  .show-card .frame { padding: 26px; }
  .show-card.dark .frame { background: var(--panel); }
  .show-card.light .frame { background: #fff; }
  .show-card img { width: 100%; height: auto; display: block; }
  .show-card figcaption { display: flex; justify-content: space-between; padding: 12px 16px; border-top: 1px solid var(--line); font-size: 11px; letter-spacing: .2em; text-transform: uppercase; color: var(--muted); background: var(--paper); }
  .show-card figcaption b { color: var(--ink); }
  .anatomy { display: grid; grid-template-columns: repeat(4, 1fr); border: 1px solid var(--line-strong); border-top: 0; background: var(--paper); }
  @media (max-width: 900px) { .anatomy { grid-template-columns: 1fr 1fr; } }
  .anatomy div { padding: 20px; }
  .anatomy div + div { border-left: 1px solid var(--line); }
  @media (max-width: 900px) { .anatomy div:nth-child(3) { border-left: 0; } .anatomy div:nth-child(n+3) { border-top: 1px solid var(--line); } }
  .anatomy .dot { width: 10px; height: 10px; padding: 0; margin-bottom: 12px; }
  .anatomy h3 { font-family: -apple-system, "Segoe UI", Inter, sans-serif; font-size: 17px; margin: 0 0 6px; letter-spacing: -.01em; }
  .anatomy p { margin: 0; font-size: 12.5px; line-height: 1.7; color: #3d3a33; }

  .reveal { animation: rise .7s cubic-bezier(.2,.7,.2,1) both; }
  .reveal.d1 { animation-delay: .08s; } .reveal.d2 { animation-delay: .16s; }
  @keyframes rise { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: none; } }
  @media (prefers-reduced-motion: reduce) { .reveal, .status i { animation: none; } }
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
<meta name="description" content="Your open-source impact, measured daily. One SVG link for your GitHub README, refreshed every 24 hours.">
<style>${CSS}</style>
</head>
<body>
${body}
</body>
</html>
`;
}

function topbar(right) {
  return `<header class="topbar"><div class="wrap">
  <div class="mark" aria-hidden="true"></div>
  <div class="brand">TSun OSS Telemetry<small>Open-source impact, measured</small></div>
  <nav>${right}</nav>
</div></header>`;
}

function footer(note) {
  return `<footer><div class="wrap">
  <span><b>TSun</b> OSS Telemetry</span>
  <span>${note}</span>
  <span class="right">Counts refresh every 24 hours</span>
</div></footer>`;
}

const STATS = `<div class="stats">
  <div class="stat"><b>24<em>h</em></b><span>Auto refresh</span></div>
  <div class="stat"><b>1<em> link</em></b><span>For your README</span></div>
  <div class="stat"><b>0</b><span>Database / tracking</span></div>
</div>`;

export function renderLogin({ error = "", oauthReady = false, sessionReady = false } = {}) {
  return shell("Login — TSun OSS Telemetry", `
${topbar(`<span class="status"><i></i>Live</span><a href="https://github.com/SaeedX302/TSun-OSS-Telemetry">GitHub</a>`)}
<main class="wrap">
  <div class="hero">
    <div class="reveal">
      <div class="kicker">README telemetry</div>
      <h1>Your open-source <span class="accent">impact,</span><br><span class="outline">measured</span> daily.</h1>
      <p class="lede">One SVG link in your README shows your merged PRs, upstream stars and projects — <strong>refreshed every 24 hours</strong>, no script, no workflow, no secrets on your side. Login so your card can include complete data, private-repo PRs too.</p>
      ${STATS}
      <div class="preview-frame" style="margin-top:28px">
        <img class="preview" src="/u/SaeedX302.svg?theme=dark&exclude=ahnaf-lab" alt="Live TSun OSS Telemetry card for SaeedX302">
      </div>
      <div class="demo-caption"><span>Live sample</span><span>@SaeedX302</span></div>
    </div>
    <div class="login-panel reveal d1">
      <div class="panel-head"><span class="dot"></span>Generator access<span class="tag">Login required</span></div>
      <div class="login-body">
        ${error ? `<p class="error"><strong>${escapeHtml(error)}</strong></p>` : ""}
        ${oauthReady
          ? `<a class="primary" href="/auth/github"><svg width="20" height="20" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z"/></svg>Login with GitHub</a>
             <ul class="perms">
               <li><code>read:user</code><span>Who you are</span></li>
               <li><code>repo</code><span>Complete PR data, private repos included</span></li>
               <li><code>read:org</code><span>Private organisation repos you can access</span></li>
             </ul>
             <p class="fine">Read-only use: this app never writes to your account. Your token lives only inside encrypted cookies and links — never in a database, never logged.</p>`
          : `<p class="error"><strong>GitHub login is not configured on this server yet</strong> (missing GITHUB_CLIENT_ID / GITHUB_CLIENT_SECRET).</p>`}
        <div class="divider">or token</div>
        ${sessionReady ? `
        <form method="post" action="/auth/token">
          <label for="token">Login with a GitHub token (ghp_…)</label>
          <input id="token" name="token" type="password" placeholder="ghp_YOUR_TOKEN" autocomplete="off" spellcheck="false" required>
          <div style="margin-top:14px"><button class="primary" type="submit">Login with token</button></div>
        </form>
        <p class="fine">Use a classic token with <code>repo</code> + <code>read:org</code> + <code>read:user</code> scopes for complete data. Revoking it on GitHub stops new data fetches; an already-cached README image can keep showing the old counts for up to about an hour.</p>`
        : `<p class="error"><strong>Token login is not configured on this server yet</strong> (missing SESSION_SECRET).</p>`}
      </div>
    </div>
  </div>

  <section class="block">
    <div class="block-head">
      <span class="no">01</span><h2>The card people see</h2>
      <p>13 styles · dark / light · optional top-4 collaborations</p>
    </div>
    <div class="showcase">
      <figure class="show-card dark" style="margin:0">
        <div class="frame"><img src="/u/SaeedX302.svg?theme=dark&exclude=ahnaf-lab" alt="TSun OSS Telemetry dark card for SaeedX302"></div>
        <figcaption><b>Dark</b><span>Live data</span></figcaption>
      </figure>
      <figure class="show-card light" style="margin:0">
        <div class="frame"><img src="/u/SaeedX302.svg?theme=light&exclude=ahnaf-lab" alt="TSun OSS Telemetry light card for SaeedX302"></div>
        <figcaption><b>Light</b><span>Live data</span></figcaption>
      </figure>
    </div>
    <div class="anatomy">
      <div><div class="dot" style="background:#38bdf8"></div><h3>Merged PRs</h3><p>Pull requests merged into other people's projects. Your real upstream impact.</p></div>
      <div><div class="dot" style="background:#facc15"></div><h3>Upstream stars</h3><p>Combined stars of the repos you contributed to. Proof your work lands in projects people use.</p></div>
      <div><div class="dot" style="background:#4ade80"></div><h3>Projects</h3><p>Distinct upstream repos you have PRs in. Breadth, not just volume.</p></div>
      <div><div class="dot" style="background:#c084fc"></div><h3>In review</h3><p>Open PRs waiting on maintainers right now. Refreshed daily; if GitHub hiccups, the last counts stay up.</p></div>
    </div>
  </section>

  <section class="block">
    <div class="block-head">
      <span class="no">02</span><h2>What we do for you</h2>
      <p>You paste one link. We handle the rest.</p>
    </div>
    <div class="steps">
      <div class="step"><div class="n">STEP 01</div><h3>We count it</h3><p>Your merged and open upstream PRs are searched directly from GitHub — past 1,000 PRs included, private repos too when you login.</p></div>
      <div class="step"><div class="n">STEP 02</div><h3>We render it</h3><p>Counts become a sharp dark/light SVG card, served from one permanent link that works in any README.</p></div>
      <div class="step"><div class="n">STEP 03</div><h3>We refresh it</h3><p>Every 24 hours the card revalidates itself. No script, no workflow, no secrets on your side — ever.</p></div>
    </div>
  </section>
</main>
${footer("Public SVG links in READMEs work without login")}`);
}

export function renderPage({ login, privateBlob, complete = false }) {
  const safeLogin = escapeHtml(login);
  return shell("TSun OSS Telemetry", `
${topbar(`<span class="status"><i></i>Live</span><span class="user">@${safeLogin}</span><a href="/auth/logout">Logout</a>`)}
<main class="wrap">
  <div class="hero">
    <div class="reveal">
      <div class="kicker">Your telemetry card</div>
      <h1>Impact,<br><span class="accent">on the</span><br><span class="outline">record.</span></h1>
      <p class="lede">Logged in as <strong>@${safeLogin}</strong>. Tune the card, copy one snippet into your README, and it keeps itself current — <strong>refreshed every 24 hours</strong> with almost no GitHub rate-limit cost.</p>
      ${STATS}
      <p class="who">Data: <strong>${complete ? "complete, incl. private repos" : "public only"}</strong> · Counts refresh: <strong>every 24h</strong> · Link cache: <strong>${complete ? "1h (private)" : "24h (public)"}</strong> · Cost: <strong>~2 search calls/day</strong></p>
    </div>
    <div class="panel reveal d1">
      <div class="panel-head"><span class="dot"></span>Live preview
        <span class="seg" role="group" aria-label="Preview theme">
          <button type="button" id="dark" class="active" aria-pressed="true">Dark</button><button type="button" id="light" aria-pressed="false">Light</button>
        </span>
      </div>
      <div class="preview-frame">
        <img class="preview" id="preview" alt="Open Source Impact preview">
      </div>
      <div class="panel-body">
        <div class="grid">
          <div>
            <label for="username">GitHub username</label>
            <input id="username" value="${safeLogin}" autocomplete="off" spellcheck="false">
          </div>
          <div>
            <label for="exclude">Exclude owners (optional)</label>
            <input id="exclude" placeholder="your_org, another_org" autocomplete="off" spellcheck="false">
          </div>
        </div>
        <label style="margin-top:20px">Card style · 13 designs</label>
        <div class="style-grid" id="styles" role="group" aria-label="Card style"></div>
        <label class="check"><input type="checkbox" id="top"> Show top 4 collaborations</label>
        <label class="check"><input type="checkbox" id="anim" checked> Background animation (animated styles)</label>
        <p class="panel-note">Top collaborations adds your 4 most-starred upstream repos to the card. On a complete-data link that can include private repo names — only enable it if you are happy sharing those. Preview shows ${complete ? "complete data, incl. private" : "public data"}. Excluded owners never count toward your totals — use it for your own orgs.</p>
      </div>
    </div>
  </div>

  <section class="block reveal d2">
    <div class="block-head">
      <span class="no">01</span><h2>Copy. Paste. Done.</h2>
      <p>Dark / light auto-switch included</p>
    </div>
    <div class="code-grid">
      ${complete ? `<div class="code">
        <div class="code-head"><span>Complete data</span><span class="file">README.md</span><span class="tag signal">Private link</span></div>
        <label for="snippet" class="visually-hidden">Complete-data snippet for README.md (private link — anyone with it sees the counts)</label>
        <textarea id="snippet" readonly spellcheck="false"></textarea>
        <div class="code-foot"><span>Anyone with this link sees the counts. Nothing else.</span><button type="button" class="copy" id="copy" aria-label="Copy complete-data snippet">Copy complete</button></div>
      </div>` : `<div class="notice">
        <strong>Complete-data link unavailable.</strong> This credential does not show the <code>repo</code> scope, so private-repository access cannot be verified. You still get the public-data snippet. Log in with GitHub (granting <code>repo</code>) or use a classic token with <code>repo</code> + <code>read:org</code> + <code>read:user</code> for complete data.
      </div>`}
      <div class="code light">
        <div class="code-head"><span>Public data</span><span class="file">README.md</span><span class="tag">Any username</span></div>
        <label for="public-snippet" class="visually-hidden">Public-data snippet (no login data, works for any username)</label>
        <textarea id="public-snippet" readonly spellcheck="false"></textarea>
        <div class="code-foot"><span>No login data. Works for any GitHub username.</span><button type="button" class="copy" id="copy-public" aria-label="Copy public-data snippet">Copy public</button></div>
      </div>
    </div>
  </section>

  <section class="block">
    <div class="block-head">
      <span class="no">02</span><h2>How it stays current</h2>
      <p>No workflow on your side</p>
    </div>
    <div class="steps">
      <div class="step"><div class="n">STEP 01</div><h3>GitHub counts it</h3><p>Merged and open upstream PRs are searched directly from GitHub — past 1,000 PRs included, with a created-date cursor.</p></div>
      <div class="step"><div class="n">STEP 02</div><h3>Cached for a day</h3><p>Browser, CDN and GitHub's image cache hold the SVG for 24 hours, so thousands of README views cost almost no API calls.</p></div>
      <div class="step"><div class="n">STEP 03</div><h3>Refreshes itself</h3><p>After 24 hours the next view revalidates and the card updates in place. Stale counts stay up if GitHub hiccups.</p></div>
    </div>
  </section>
</main>
${footer("Built by TSun Studio")}
<script>
  const username = document.getElementById('username');
  const exclude = document.getElementById('exclude');
  const preview = document.getElementById('preview');
  const snippet = document.getElementById('snippet');
  const publicSnippet = document.getElementById('public-snippet');
  const privateBlob = ${JSON.stringify(privateBlob || null)};
  let theme = 'dark';
  let style = 'mecha';
  const STYLES = ['mecha','minimal','terminal','blueprint','brutal','pastel','editorial','neon','carbon','ledger','ocean','sunset','mono'];
  const stylesEl = document.getElementById('styles');
  const topEl = document.getElementById('top');
  for (const name of STYLES) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = name;
    b.dataset.style = name;
    b.setAttribute('aria-pressed', String(name === style));
    if (name === style) b.classList.add('active');
    b.addEventListener('click', () => {
      style = name;
      for (const other of stylesEl.children) {
        other.classList.toggle('active', other.dataset.style === name);
        other.setAttribute('aria-pressed', String(other.dataset.style === name));
      }
      update();
    });
    stylesEl.appendChild(b);
  }
  topEl.addEventListener('change', update);
  const animEl = document.getElementById('anim');
  animEl.addEventListener('change', update);
  function clean(value) { return value.trim().replace(/^@/, ''); }
  function params(forTheme) {
    const p = new URLSearchParams({ theme: forTheme });
    if (style !== 'mecha') p.set('style', style);
    if (topEl.checked) p.set('top', '1');
    if (!animEl.checked) p.set('anim', '0');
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
  function setTheme(next) {
    theme = next;
    for (const id of ['dark', 'light']) {
      const b = document.getElementById(id);
      b.classList.toggle('active', next === id);
      b.setAttribute('aria-pressed', String(next === id));
    }
    update();
  }
  username.addEventListener('input', update);
  exclude.addEventListener('input', update);
  document.getElementById('dark').addEventListener('click', () => setTheme('dark'));
  document.getElementById('light').addEventListener('click', () => setTheme('light'));
  async function copyFrom(area, button) {
    if (!button.dataset.label) button.dataset.label = button.textContent;
    let ok = false;
    try {
      await navigator.clipboard.writeText(area.value);
      ok = true;
    } catch {
      area.focus();
      area.select();
      try { ok = document.execCommand('copy'); } catch { ok = false; }
    }
    button.textContent = ok ? 'Copied' : 'Selected — press Ctrl+C';
    clearTimeout(button._copyTimer);
    button._copyTimer = setTimeout(() => { button.textContent = button.dataset.label; }, 1800);
  }
  const copyButton = document.getElementById('copy');
  if (copyButton) copyButton.addEventListener('click', (e) => copyFrom(snippet, e.target));
  document.getElementById('copy-public').addEventListener('click', (e) => copyFrom(publicSnippet, e.target));
  update();
</script>`);
}
