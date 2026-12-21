import dns from 'node:dns/promises';
import net from 'node:net';

// never let the server fetch private or internal addresses
const blocked = new net.BlockList();
[['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16],
  ['172.16.0.0', 12], ['192.168.0.0', 16]].forEach(([ip, bits]) => blocked.addSubnet(ip, bits));

async function safeFetch(url, hops = 0) {
  const { protocol, hostname } = new URL(url);
  const { address, family } = await dns.lookup(hostname, { family: 4 });
  if (!/^https?:$/.test(protocol) || blocked.check(address, `ipv${family}`)) throw new Error('Blocked address');
  const res = await fetch(url, {
    redirect: 'manual',
    signal: AbortSignal.timeout(6000),
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; BlogPreview/1.0)' },
  });
  const next = res.headers.get('location');
  if (res.status >= 300 && res.status < 400 && next && hops < 4) return safeFetch(new URL(next, url).href, hops + 1);
  return { res, url };
}

async function readStart(res, max = 600_000) {
  let text = '';
  const decoder = new TextDecoder();
  for await (const chunk of res.body) {
    text += decoder.decode(chunk, { stream: true });
    if (text.length > max) break;
  }
  return text;
}

// turns whatever link was pasted into something the page can display
export async function resolveMedia({ mediaUrl, mediaType }) {
  const keep = { mediaUrl, mediaType };
  if (mediaType === 'url') return keep;
  try {
    let u = new URL(mediaUrl);
    const inner = u.pathname === '/imgres' && u.searchParams.get('imgurl'); // Google Images
    if (inner) u = new URL(inner);
    const drive = u.hostname === 'drive.google.com' && u.pathname.match(/\/file\/d\/([\w-]+)/);
    if (drive) return { mediaUrl: `https://drive.google.com/thumbnail?id=${drive[1]}&sz=w1600`, mediaType: 'image' };
    if (/(^|\.)(youtube\.com|youtu\.be)$/.test(u.hostname)) return { mediaUrl: u.href, mediaType: 'video' };
    if (u.hostname.endsWith('dropbox.com')) { u.searchParams.delete('dl'); u.searchParams.set('raw', '1'); }

    const { res, url } = await safeFetch(u.href);
    const type = res.headers.get('content-type') || '';
    if (type.startsWith('image/')) return { mediaUrl: u.href, mediaType: type.includes('gif') ? 'gif' : 'image' };
    if (type.startsWith('video/')) return { mediaUrl: u.href, mediaType: 'video' };
    if (type.includes('text/html')) {
      const tags = (await readStart(res)).match(/<meta\s[^>]*>/gi) || [];
      const tag = tags.find((t) => /(property|name)=["'](og:image|twitter:image)["']/i.test(t));
      const found = tag?.match(/content=["']([^"']+)["']/i)?.[1].replaceAll('&amp;', '&');
      if (found) return { mediaUrl: new URL(found, url).href, mediaType: /\.gif(\?|$)/i.test(found) ? 'gif' : 'image' };
      return { mediaUrl, mediaType: 'url' };
    }
    return { mediaUrl: u.href, mediaType };
  } catch {
    return keep; // site unreachable or refused: save the link as pasted
  }
}
