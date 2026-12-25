// Turns content.json into the page. Used by update.mjs (on GitHub, every hour) and by build.mjs (previews on this PC). Needs nothing but Node.
import fs from 'node:fs';
import path from 'node:path';
import {petalPath, starPath, cellPath, layout, rosettePath} from './pattern.mjs';

export const esc = (s) => String(s).replace(/[&<>"'`]/g, (c) => `&#${c.charCodeAt(0)};`);
const icons = JSON.parse(fs.readFileSync(new URL('icons.json', import.meta.url), 'utf8'));
const go = '<svg class="go" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 17 7 7M7 15V7h8"/></svg>';
const tri = '<svg width="20" height="20" viewBox="0 0 24 24" fill="#fff" aria-hidden="true"><path d="M8 5.2v13.6a1 1 0 0 0 1.5.86l11-6.8a1 1 0 0 0 0-1.72l-11-6.8A1 1 0 0 0 8 5.2z"/></svg>';

// lattice for the arch: the middle rosette is made of separate petals, so it can bloom on arrival
export const arch = () => {
  const S = 380, R = 104, mid = [S / 2, S / 2], {ros, cells} = layout(R, [0, 0, S, S], mid);
  const rest = ros.filter(([x, y]) => Math.hypot(x - mid[0], y - mid[1]) > 5).map(([x, y]) => `<use href="#r" x="${x}" y="${y}"/>`).join('') + cells.map(([x, y, d]) => `<use href="#${d > 0 ? 'a' : 'b'}" x="${x}" y="${y}"/>`).join('');
  const petals = Array.from({length: 12}, (_, i) => `<path class="petal" style="--i:${i}" d="${petalPath(i, R)}"/>`).join('') + `<path class="petal" style="--i:12" d="${starPath(R)}"/>`;
  const layers = [['rgba(0,0,0,.42)', 8.5, 2.4, 4.2], ['#2C1D0F', 8.6, 0, 0], ['url(#w)', 6.1, 0, 0]];
  return `<svg class="lattice" viewBox="0 0 ${S} ${S}" fill="none" stroke-linejoin="round"><defs><path id="r" d="${rosettePath(R)}"/><path id="a" d="${cellPath(R, 1)}"/><path id="b" d="${cellPath(R, -1)}"/><g id="e">${rest}</g><linearGradient id="w" gradientUnits="userSpaceOnUse" x1="0" y1="-190" x2="0" y2="380"><stop offset="0" stop-color="#D9B27F"/><stop offset=".45" stop-color="#B98A54"/><stop offset="1" stop-color="#805731"/></linearGradient></defs>`
    + layers.map(([s, w, dx, dy]) => `<g stroke="${s}" stroke-width="${w}" transform="translate(${dx} ${dy})"><use class="rest" href="#e"/><g transform="translate(${mid[0]} ${mid[1]})">${petals}</g></g>`).join('') + '</svg>';
};

export const FIXED = {font_ar: 'font-ar.woff2', font_la: 'font-la.woff2', logo: 'logo.webp', marble: 'marble.webp', cast: 'cast.webp'};
export const used = (c) => [...Object.values(FIXED), 'share.jpg', c.latest.picture, c.latest.clip, ...c.shorts.map((s) => s.picture)].filter(Boolean);

// c: {latest:{id,title,by,length?,picture?,clip?}, shorts:[{id,title,picture?}]}; pictures left out come from YouTube
export const page = (c, {url = (f) => 'a/' + f, base = ''} = {}) => {
  const L = c.latest, v = Object.fromEntries(Object.entries(FIXED).map(([k, f]) => [k, url(f)]));
  Object.assign(v, {
    lattice: arch(), go, ig: icons.instagram, tt: icons.tiktok, wa: icons.whatsapp, clip_wait: 2400,
    share: base ? `<meta property="og:url" content="${esc(base)}">\n<meta property="og:image" content="${esc(base)}a/share.jpg">\n<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">\n<meta name="twitter:card" content="summary_large_image">\n<link rel="canonical" href="${esc(base)}">` : '',
    video_id: L.id, video_title: esc(L.title), video_by: esc(L.by), clip: L.clip ? url(L.clip) : '',
    video_len: L.length ? `<span class="len" dir="ltr">${esc(L.length)}</span>` : '',
    latest: L.picture ? url(L.picture) : `https://i.ytimg.com/vi/${L.id}/maxresdefault.jpg" onerror="this.onerror=null;this.src='https://i.ytimg.com/vi/${L.id}/hqdefault.jpg'`,
    shorts: c.shorts.map((s) => `<a class="short" href="https://www.youtube.com/shorts/${s.id}" target="_blank" rel="noopener" aria-label="${esc(s.title)}">`
      + (s.picture ? `<img src="${url(s.picture)}" width="344" height="430" alt="" loading="lazy">` : `<img class="wide" src="https://i.ytimg.com/vi/${s.id}/hq720.jpg" width="1280" height="720" alt="" loading="lazy">`) + tri + '</a>').join(''),
  });
  return fs.readFileSync(new URL('template.html', import.meta.url), 'utf8').replace(/\{\{(\w+)\}\}/g, (m, k) => { if (!(k in v)) throw Error('missing ' + k); return v[k]; });
};

export const write = (dir, c, base) => {
  fs.rmSync(dir, {recursive: true, force: true}); fs.mkdirSync(path.join(dir, 'a'), {recursive: true});
  for (const f of new Set(used(c))) fs.copyFileSync(new URL('assets/' + f, import.meta.url), path.join(dir, 'a', f));
  fs.writeFileSync(path.join(dir, 'index.html'), page(c, {base})); fs.writeFileSync(path.join(dir, '.nojekyll'), '');
};
