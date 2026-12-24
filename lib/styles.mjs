// Extra SVG card styles. One layout engine, distinct design tokens and
// decorations per style — small, clean, readable at README size.
// Every style works in dark and light; `mecha` (the original) lives in
// templates.mjs and stays the default.

export const STYLES = [
  "mecha",
  "minimal",
  "terminal",
  "blueprint",
  "brutal",
  "pastel",
  "editorial",
  "neon",
  "carbon",
  "ledger",
  "ocean",
  "sunset",
  "mono",
];

export function isValidStyle(style) {
  return STYLES.includes(style);
}

const SANS = "Inter,Segoe UI,Arial,sans-serif";
const MONO = "ui-monospace,SFMono-Regular,Menlo,Consolas,monospace";
const SERIF = "Georgia,'Times New Roman',serif";

// bg, panel, ink, muted, accent, line, metric colours, font, radius, deco
const TOKENS = {
  minimal: {
    dark: { card: "#1d1b16", bg: "#141310", ink: "#f4f1e8", muted: "#9a958a", accent: "#ff5c00", line: "#3a382f", metrics: ["#f4f1e8", "#f4f1e8", "#f4f1e8", "#f4f1e8"], font: MONO, radius: 0, deco: "rule" },
    light: { card: "none", bg: "#fdfcf8", ink: "#1c1c1c", muted: "#6f6a5e", accent: "#ff5c00", line: "#ddd8cc", metrics: ["#1c1c1c", "#1c1c1c", "#1c1c1c", "#1c1c1c"], font: MONO, radius: 0, deco: "rule" },
  },
  terminal: {
    dark: { card: "#0e1a0e", bg: "#0a0f0a", ink: "#c8f7c5", muted: "#5f8f5a", accent: "#33ff66", line: "#1e3a1e", metrics: ["#33ff66", "#ffe45e", "#4dd0e1", "#ff7edb"], font: MONO, radius: 10, deco: "window" },
    light: { card: "#ffffff", bg: "#f2f7f0", ink: "#14301a", muted: "#5f7a63", accent: "#128a2e", line: "#c4d8c6", metrics: ["#128a2e", "#b8860b", "#0277bd", "#ad1457"], font: MONO, radius: 10, deco: "window" },
  },
  blueprint: {
    dark: { card: "#11479e", bg: "#0b3d91", ink: "#ffffff", muted: "#a9c8f5", accent: "#ffd166", line: "#2a5dab", metrics: ["#ffffff", "#ffd166", "#8be9c9", "#ffb3c7"], font: MONO, radius: 0, deco: "grid" },
    light: { card: "#ffffff", bg: "#eaf2fd", ink: "#0b3d91", muted: "#4a6fa5", accent: "#e8590c", line: "#b9d2f2", metrics: ["#0b3d91", "#d97706", "#0f766e", "#be185d"], font: MONO, radius: 0, deco: "grid" },
  },
  brutal: {
    dark: { card: "#1a1a1a", bg: "#111111", ink: "#ffffff", muted: "#d6d6d6", accent: "#ffe600", line: "#ffffff", metrics: ["#ffe600", "#ff5c00", "#4ade80", "#38bdf8"], font: SANS, radius: 0, deco: "brutal" },
    light: { card: "#fff8bf", bg: "#ffe600", ink: "#111111", muted: "#333333", accent: "#ff5c00", line: "#111111", metrics: ["#111111", "#c2410c", "#166534", "#1d4ed8"], font: SANS, radius: 0, deco: "brutal" },
  },
  pastel: {
    dark: { card: "#2e2742", bg: "#221c2e", ink: "#f6efff", muted: "#b8a9d9", accent: "#ffb3c7", line: "#453a63", metrics: ["#a5d8ff", "#ffe08a", "#b2f2bb", "#ffc9d6"], font: SANS, radius: 28, deco: "dots" },
    light: { card: "#ffffff", bg: "#fff7f0", ink: "#3d2c3f", muted: "#8a7391", accent: "#e64980", line: "#f3d9e2", metrics: ["#1971c2", "#e67700", "#2b8a3e", "#c2255c"], font: SANS, radius: 28, deco: "dots" },
  },
  editorial: {
    dark: { card: "#201c16", bg: "#171512", ink: "#f2ead9", muted: "#a89c83", accent: "#d9480f", line: "#4a4232", metrics: ["#f2ead9", "#e8b84b", "#9ec49a", "#d99ab5"], font: SERIF, radius: 0, deco: "news" },
    light: { card: "#fffdf6", bg: "#faf6ec", ink: "#1f1a12", muted: "#7a6f57", accent: "#c2410c", line: "#d8cdb2", metrics: ["#1f1a12", "#b45309", "#3f6212", "#9d174d"], font: SERIF, radius: 0, deco: "news" },
  },
  neon: {
    dark: { card: "#10102e", bg: "#070714", ink: "#e8f6ff", muted: "#7d8fc9", accent: "#00e5ff", line: "#23235c", metrics: ["#00e5ff", "#ffe600", "#39ff88", "#ff2fb3"], font: SANS, radius: 18, deco: "neon" },
    light: { card: "#ffffff", bg: "#f4f7ff", ink: "#14143c", muted: "#5a6396", accent: "#0077cc", line: "#c9d4ff", metrics: ["#0077cc", "#b8860b", "#0a8a4a", "#c2188f"], font: SANS, radius: 18, deco: "neon" },
  },
  carbon: {
    dark: { card: "#1b1b1e", bg: "#101012", ink: "#f5f5f4", muted: "#a1a1aa", accent: "#ff5c00", line: "#2c2c30", metrics: ["#38bdf8", "#facc15", "#4ade80", "#c084fc"], font: SANS, radius: 14, deco: "carbon" },
    light: { card: "#ffffff", bg: "#f4f4f5", ink: "#18181b", muted: "#63636b", accent: "#ea580c", line: "#d4d4d8", metrics: ["#0284c7", "#d97706", "#16a34a", "#7c3aed"], font: SANS, radius: 14, deco: "carbon" },
  },
  ledger: {
    dark: { card: "#221e16", bg: "#191612", ink: "#efe6d0", muted: "#a3987d", accent: "#e8b84b", line: "#453d2c", metrics: ["#efe6d0", "#e8b84b", "#a9c49a", "#d99ab5"], font: MONO, radius: 0, deco: "ledger" },
    light: { card: "#fffef9", bg: "#fffdf4", ink: "#29241a", muted: "#857a5f", accent: "#b45309", line: "#e2d9bf", metrics: ["#29241a", "#b45309", "#3f6212", "#9d174d"], font: MONO, radius: 0, deco: "ledger" },
  },
  ocean: {
    dark: { card: "#07303f", bg: "#04222e", ink: "#e6fbff", muted: "#7fb6c4", accent: "#2dd4bf", line: "#0e4256", metrics: ["#38bdf8", "#fde68a", "#34d399", "#f9a8d4"], font: SANS, radius: 22, deco: "waves" },
    light: { card: "#ffffff", bg: "#ecfeff", ink: "#083344", muted: "#4d7c8c", accent: "#0d9488", line: "#bde6ee", metrics: ["#0284c7", "#d97706", "#059669", "#db2777"], font: SANS, radius: 22, deco: "waves" },
  },
  sunset: {
    dark: { card: "#3a1c0a", bg: "#2b1408", ink: "#fff1e0", muted: "#d9a97e", accent: "#ff7a1a", line: "#5c3317", metrics: ["#ffb35c", "#ffd166", "#a7d97c", "#ff8fab"], font: SANS, radius: 20, deco: "sun" },
    light: { card: "#fffdf8", bg: "#fff4e5", ink: "#431407", muted: "#9a6a4a", accent: "#ea580c", line: "#f2d5b8", metrics: ["#c2410c", "#b45309", "#4d7c0f", "#be185d"], font: SANS, radius: 20, deco: "sun" },
  },
  mono: {
    dark: { card: "#161616", bg: "#0c0c0c", ink: "#fafafa", muted: "#8a8a8a", accent: "#fafafa", line: "#2e2e2e", metrics: ["#fafafa", "#fafafa", "#fafafa", "#fafafa"], font: SANS, radius: 0, deco: "swiss" },
    light: { card: "#fafafa", bg: "#ffffff", ink: "#0c0c0c", muted: "#737373", accent: "#0c0c0c", line: "#e5e5e5", metrics: ["#0c0c0c", "#0c0c0c", "#0c0c0c", "#0c0c0c"], font: SANS, radius: 0, deco: "swiss" },
  },
};

function esc(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function short(n) {
  if (n >= 10000) return `${Math.round(n / 1000)}k`;
  if (n >= 1000) return `${(n / 1000).toFixed(1).replace(/\.0$/, "")}k`;
  return String(n);
}

function truncate(text, max) {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

// Animated styles get SMIL background motion (works inside README
// <img> tags); the rest stay straight/static by design. ?anim=0 turns
// motion off for any style.
export const ANIMATED_STYLES = [
  "mecha", "terminal", "blueprint", "pastel", "neon", "carbon", "ocean", "sunset",
];

function deco(t, w, h, anim) {
  switch (t.deco) {
    case "rule":
      return `<rect x="0" y="0" width="${w}" height="5" fill="${t.accent}"/>`;
    case "window":
      return (anim ? `<rect x="40" y="96" width="${w - 80}" height="46" fill="${t.accent}" opacity=".06"><animate attributeName="y" values="96;${h - 150};96" dur="7s" repeatCount="indefinite"/></rect>` : "") +
        `<circle cx="${w - 128}" cy="56" r="8" fill="#ff5f57"/><circle cx="${w - 100}" cy="56" r="8" fill="#febc2e"/><circle cx="${w - 72}" cy="56" r="8" fill="#28c840"/>`;
    case "grid": {
      let lines = "";
      for (let x = 60; x < w; x += 60) lines += `<line x1="${x}" y1="0" x2="${x}" y2="${h}" stroke="${t.line}" stroke-width="1" opacity=".55"/>`;
      for (let y = 60; y < h; y += 60) lines += `<line x1="0" y1="${y}" x2="${w}" y2="${y}" stroke="${t.line}" stroke-width="1" opacity=".55"/>`;
      return lines + `<circle cx="${w - 84}" cy="${h - 72}" r="34" fill="none" stroke="${t.accent}" stroke-width="2" stroke-dasharray="5 6">${anim ? `<animateTransform attributeName="transform" type="rotate" from="0 ${w - 84} ${h - 72}" to="360 ${w - 84} ${h - 72}" dur="24s" repeatCount="indefinite"/>` : ""}</circle>`;
    }
    case "brutal":
      return `<rect x="14" y="14" width="${w - 28}" height="${h - 28}" fill="none" stroke="${t.line}" stroke-width="6"/><rect x="56" y="82" width="180" height="8" fill="${t.accent}"/>`;
    case "dots": {
      let dots = "";
      for (let i = 0; i < 5; i++) dots += `<circle cx="${w - 220 + i * 34}" cy="${h - 60}" r="9" fill="${t.metrics[i % 4]}" opacity=".85">${anim ? `<animate attributeName="cy" values="${h - 60};${h - 76};${h - 60}" dur="${2.6 + i * 0.4}s" repeatCount="indefinite"/>` : ""}</circle>`;
      return dots;
    }
    case "news":
      return `<line x1="56" y1="82" x2="${w - 56}" y2="82" stroke="${t.ink}" stroke-width="3"/><line x1="56" y1="88" x2="${w - 56}" y2="88" stroke="${t.ink}" stroke-width="1"/>`;
    case "neon":
      return (anim ? `<rect x="18" y="18" width="${w - 36}" height="${h - 36}" rx="14" fill="none" stroke="${t.accent}" stroke-width="6" opacity=".18"><animate attributeName="opacity" values=".08;.3;.08" dur="3.2s" repeatCount="indefinite"/></rect>` : "") +
        `<rect x="18" y="18" width="${w - 36}" height="${h - 36}" rx="14" fill="none" stroke="${t.accent}" stroke-width="2" opacity=".8"/><rect x="26" y="26" width="${w - 52}" height="${h - 52}" rx="10" fill="none" stroke="${t.metrics[3]}" stroke-width="1.5" opacity=".55"/>`;
    case "carbon": {
      let dots = "";
      for (let x = 30; x < w; x += 26) for (let y = 24; y < h; y += 26) dots += `<circle cx="${x}" cy="${y}" r="2.2" fill="${t.line}"/>`;
      return dots + `<rect x="0" y="0" width="10" height="${h}" fill="${t.accent}"/>` +
        (anim ? `<rect x="-220" y="0" width="180" height="${h}" fill="#ffffff" opacity=".05" transform="skewX(-18)"><animate attributeName="x" values="-220;${w + 220}" dur="6s" repeatCount="indefinite"/></rect>` : "");
    }
    case "ledger": {
      let lines = "";
      for (let y = 120; y < h - 20; y += 44) lines += `<line x1="56" y1="${y}" x2="${w - 56}" y2="${y}" stroke="${t.line}" stroke-width="1.5" stroke-dasharray="7 7"/>`;
      return lines;
    }
    case "waves":
      return (anim ? `<g><animateTransform attributeName="transform" type="translate" values="-60 0;60 0;-60 0" dur="9s" repeatCount="indefinite"/>` : "") +
        `<path d="M-120 ${h - 52} Q 30 ${h - 92} 180 ${h - 52} T 480 ${h - 52} T 780 ${h - 52} T 1080 ${h - 52} T 1380 ${h - 52} V ${h} H -120 Z" fill="${t.accent}" opacity=".18"/><path d="M0 ${h - 34} Q 150 ${h - 70} 300 ${h - 34} T 600 ${h - 34} T 900 ${h - 34} T 1320 ${h - 34} V ${h} H -120 Z" fill="${t.accent}" opacity=".22"/>` + (anim ? `</g>` : "");
    case "sun":
      return `<circle cx="${w - 120}" cy="60" r="34" fill="${t.accent}">${anim ? `<animate attributeName="r" values="32;37;32" dur="4.5s" repeatCount="indefinite"/>` : ""}</circle><circle cx="${w - 120}" cy="60" r="48" fill="none" stroke="${t.accent}" stroke-width="2" stroke-dasharray="4 10" opacity=".6">${anim ? `<animateTransform attributeName="transform" type="rotate" from="0 ${w - 120} 60" to="360 ${w - 120} 60" dur="30s" repeatCount="indefinite"/>` : ""}</circle>`;
    case "swiss":
      return `<rect x="56" y="26" width="14" height="14" fill="${t.accent}"/><line x1="56" y1="88" x2="${w - 56}" y2="88" stroke="${t.line}" stroke-width="2"/>`;
    default:
      return "";
  }
}

const LABELS = ["Merged PRs", "Repo Stars", "Collaborations", "In Review"];

export function renderStyledSvg(counts, theme, style, showTop = false, anim = true) {
  const t = (TOKENS[style] || TOKENS.minimal)[theme === "light" ? "light" : "dark"];
  const top = showTop ? (counts.topRepos || []).slice(0, 4) : [];
  const w = 1200;
  const h = top.length ? 404 : 300;
  const values = [
    String(counts.merged),
    `${short(counts.stars)}+`,
    String(counts.projects),
    String(counts.open),
  ];
  const headerY = 64;
  const cardY = headerY + 38;
  const cardH = 143;
  const colW = (w - 112 - 72) / 4;
  const flat = style === "minimal";
  let metrics = "";
  for (let i = 0; i < 4; i++) {
    const x = 56 + i * (colW + 24);
    if (!flat) {
      metrics += `<rect x="${x}" y="${cardY}" width="${colW}" height="${cardH}" rx="${Math.min(t.radius, 16)}" fill="${t.card}" stroke="${t.line}" stroke-width="1.2"/>`;
      metrics += `<rect x="${x + 20}" y="${cardY}" width="48" height="3" fill="${t.metrics[i]}"/>`;
    }
    const tx = flat ? x : x + 20;
    metrics += `<text x="${tx}" y="${cardY + 76}" fill="${t.metrics[i]}" font-family="${t.font}" font-size="46" font-weight="800" letter-spacing="-1">${esc(values[i])}</text>`;
    metrics += `<text x="${tx}" y="${cardY + 108}" fill="${t.muted}" font-family="${t.font}" font-size="14.5" font-weight="650" letter-spacing="1.2">${LABELS[i].toUpperCase()}</text>`;
  }
  const topRepo = (counts.topRepos || [])[0];
  const chipX = t.deco === "sun" ? w - 240 : t.deco === "window" ? w - 190 : w - 56;
  const topChip = topRepo && !top.length
    ? `<text x="${chipX}" y="${headerY}" text-anchor="end" fill="${t.muted}" font-family="${t.font}" font-size="15">★ top: <tspan fill="${t.accent}" font-weight="700">${esc(truncate(topRepo.name, 28))}</tspan> ${short(topRepo.stars)}</text>`
    : "";
  let topStrip = "";
  if (top.length) {
    const y = cardY + cardH + 44;
    topStrip = `<text x="56" y="${y}" fill="${t.accent}" font-family="${t.font}" font-size="14" font-weight="700" letter-spacing="3">TOP COLLABORATIONS</text>`;
    top.forEach((repo, i) => {
      const x = 56 + i * (colW + 24);
      if (!flat) {
        topStrip += `<rect x="${x}" y="${y + 16}" width="${colW}" height="72" rx="${Math.min(t.radius, 14)}" fill="${t.card}" stroke="${t.line}" stroke-width="1.2"/>`;
        topStrip += `<rect x="${x}" y="${y + 16}" width="4" height="72" fill="${t.metrics[i]}"/>`;
      }
      const tx = flat ? x : x + 16;
      topStrip += `<text x="${tx}" y="${y + 48}" fill="${t.ink}" font-family="${t.font}" font-size="17" font-weight="700">${esc(truncate(repo.name, 24))}</text>`;
      topStrip += `<text x="${tx}" y="${y + 74}" fill="${t.muted}" font-family="${t.font}" font-size="15">★ ${short(repo.stars)} · ${repo.prs} merged PR${repo.prs === 1 ? "" : "s"}</text>`;
    });
  }
  const prompt = t.deco === "window" ? `<tspan fill="${t.accent}">$ </tspan>` : "";
  const cursor = t.deco === "window" && anim
    ? ` <tspan fill="${t.accent}">▋<animate attributeName="opacity" values="1;0;1" dur="1.1s" repeatCount="indefinite"/></tspan>`
    : "";
  const footerY = h - 30;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img">
<title>Open Source Impact - @${esc(counts.username)}</title>
<defs><linearGradient id="base-${style}-${theme}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${t.bg}"/><stop offset="1" stop-color="${t.card === "none" ? t.bg : t.card}"/></linearGradient></defs>
<rect width="${w}" height="${h}" rx="${t.radius}" fill="url(#base-${style}-${theme})"/>
${deco(t, w, h, anim && ANIMATED_STYLES.includes(style))}
<text x="56" y="${headerY}" fill="${t.ink}" font-family="${t.font}" font-size="26" font-weight="800">${prompt}Open Source Impact <tspan fill="${t.accent}">@${esc(counts.username)}</tspan>${cursor}</text>
${topChip}
<line x1="56" y1="${headerY + 24}" x2="${w - 56}" y2="${headerY + 24}" stroke="${t.line}" stroke-width="1"/>
${metrics}
${topStrip}
<line x1="56" y1="${footerY}" x2="${w - 56}" y2="${footerY}" stroke="${t.line}" stroke-width="1"/>
<rect x="56" y="${footerY - 1}" width="56" height="3" fill="${t.accent}"/>
</svg>
`;
}

// Mecha + optional top-collaborations strip appended under the card.
export function appendTopStrip(svg, counts, theme) {
  const top = (counts.topRepos || []).slice(0, 4);
  if (!top.length) return svg;
  const dark = theme !== "light";
  const ink = dark ? "#f7f8fa" : "#0f172a";
  const muted = dark ? "#bec5cf" : "#475569";
  const bg = dark ? "#0c1017" : "#f6f8fa";
  const card = dark ? "#151a22" : "#ffffff";
  const line = dark ? "#39414c" : "#cbd5e1";
  const accents = ["#36b8ff", "#ffbd20", "#35dc75", "#bd50ff"];
  const colW = (1200 - 112 - 72) / 4;
  let strip = `<rect x="0" y="300" width="1200" height="104" fill="${bg}"/>`;
  strip += `<text x="56" y="330" fill="#ff8618" font-family="${SANS}" font-size="14" font-weight="700" letter-spacing="3">TOP COLLABORATIONS</text>`;
  top.forEach((repo, i) => {
    const x = 56 + i * (colW + 24);
    strip += `<rect x="${x}" y="342" width="${colW}" height="52" rx="10" fill="${card}" stroke="${line}" stroke-width="1.1"/>`;
    strip += `<rect x="${x}" y="342" width="4" height="52" fill="${accents[i]}"/>`;
    strip += `<text x="${x + 16}" y="366" fill="${ink}" font-family="${SANS}" font-size="16" font-weight="700">${esc(truncate(repo.name, 24))}</text>`;
    strip += `<text x="${x + 16}" y="386" fill="${muted}" font-family="${SANS}" font-size="14">★ ${short(repo.stars)} · ${repo.prs} merged PR${repo.prs === 1 ? "" : "s"}</text>`;
  });
  return svg
    .replace('height="300" viewBox="0 0 1200 300"', 'height="404" viewBox="0 0 1200 404"')
    .replace("</svg>", `${strip}</svg>`);
}
