// Runs on GitHub every hour: reads the channel's public feed and rebuilds the page when there is a new talk or reel.
// If YouTube does not answer, the page stays as it is.
import fs from 'node:fs';
import {write} from './site.mjs';

const CHANNEL = 'vnFptN54hs1aaawxA5N_bA', FEED = process.env.FEED_BASE || 'https://www.youtube.com/feeds/videos.xml?playlist_id=';
const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const text = (s) => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&(#x?[0-9a-f]+|amp|lt|gt|quot|apos);/gi, (m, e) => e[0] === '#' ? String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : +e.slice(1)) : {amp: '&', lt: '<', gt: '>', quot: '"', apos: "'"}[e.toLowerCase()]).replace(/\s+/g, ' ').trim();

const feed = async (kind) => { // UULF = full talks, UUSH = reels
  for (let n = 0; n < 4; n++) {
    try {
      const r = await fetch(FEED + kind + CHANNEL, {signal: AbortSignal.timeout(20000)}); if (!r.ok) throw Error('HTTP ' + r.status);
      const list = [...(await r.text()).matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map(([, e]) => ({id: e.match(/<yt:videoId>([\w-]{11})<\/yt:videoId>/)?.[1], title: text(e.match(/<title>([\s\S]*?)<\/title>/)?.[1] || ''), at: e.match(/<published>([^<]+)/)?.[1] || ''})).filter((v) => v.id && v.title);
      if (!list.length) throw Error('empty list');
      return list.sort((a, b) => b.at.localeCompare(a.at));
    } catch (e) { console.log(kind, 'attempt', n + 1, e.message); await new Promise((k) => setTimeout(k, process.env.FEED_BASE ? 10 : 4000 * (n + 1))); }
  }
};

const now = read('content.json'), own = read('own.json'), hidden = new Set(own.hide || []), shown = (v) => !hidden.has(v.id);
const [talks, reels] = await Promise.all([feed('UULF'), feed('UUSH')]);
const next = structuredClone(now);

const talk = talks?.find(shown);
if (talk) { // titles are written "subject | headline | speaker"
  const p = talk.title.split('|').map((s) => s.trim().replace(/[.\u200e\u200f]+$/, '')).filter(Boolean);
  next.latest = {id: talk.id, title: p[0], by: p.slice(1).join(' · '), ...own.talks?.[talk.id]};
}
if (reels) next.shorts = reels.filter(shown).slice(0, 10).map((v) => ({id: v.id, title: v.title.split('|')[0].trim(), ...own.reels?.[v.id]}));

const changed = JSON.stringify(next) !== JSON.stringify(now);
if (changed) fs.writeFileSync('content.json', JSON.stringify(next, null, 1) + '\n');
const owner = process.env.GITHUB_REPOSITORY_OWNER;
write('_site', next, owner ? `https://${owner.toLowerCase()}.github.io/` : '');
if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `changed=${changed}\n`);
console.log(changed ? 'new content' : 'nothing new', '| talk', next.latest.id, next.latest.title, '| reels', next.shorts.length);
