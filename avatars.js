// Draws a family member from a few small numbers, so nothing but indexes is ever stored.
const SKIN = ['#ffe0c7','#f6c6a0','#e2a272','#c07f50','#8f5835','#5e3a26'];
const HAIR = ['#2a1d18','#6b3f22','#a8652c','#e2b04a','#c8452a','#b9b9bd','#f2f0ea','#d8539b'];
const TOPS = ['#e5483a','#f29b1d','#ffd23c','#2f9e58','#1696a6','#2f62d0','#7f4cc7','#e85a9c'];
const FUR  = ['#8a5a34','#d9a45b','#3a3230','#efe6d8','#9a9ca3','#c96f35'];
const STYLES = ['Short','Curly','Long','Bob','Bun','Spiky','Bald','Headscarf'];
const EXTRAS = ['None','Glasses','Beard','Beanie','Sun hat'];
const KINDSOF = ['Grown-up','Child','Dog','Cat'];
const pick = (a, i) => a[Number.isInteger(i) && i >= 0 && i < a.length ? i : 0];
function avatar(l = {}) {
  const kind = pick([0,1,2,3], l.kind), top = pick(TOPS, l.top);
  let s, face;
  if (kind > 1) {
    const f = pick(FUR, l.fur), body = `<path d="M14 73c0-15 7-23 18-23s18 8 18 23Z" fill="${f}"/>`;
    const ears = kind === 2 ? `<path d="M18 20c-9-1-12 8-9 19 5 1 9-3 10-9ZM46 20c9-1 12 8 9 19-5 1-9-3-10-9Z" fill="${f}" class="dk"/>` : `<path d="M16 28 15 8l13 9ZM48 28 49 8 36 17Z" fill="${f}"/>`;
    s = body + (kind === 3 ? ears : '') + `<ellipse cx="32" cy="33" rx="18" ry="17" fill="${f}"/>` + (kind === 2 ? ears : '') + `<path d="M18 51c8 5 20 5 28 0l1 5c-9 5-21 5-30 0Z" fill="${top}"/>`;
    face = `<ellipse cx="32" cy="39" rx="9" ry="7" fill="#fff" opacity=".75"/><circle cx="25" cy="31" r="2.3"/><circle cx="39" cy="31" r="2.3"/><path d="M28.5 35h7l-3.5 3.500Z"/><path d="M32 38v2m0 0c-1.5 3-5 2.5-5.5 1m5.5-1c1.5 3 5 2.5 5.5 1" fill="none" stroke="#2a1d18" stroke-width="1.5" stroke-linecap="round"/>` + (kind === 3 ? '<path d="M14 36l8 1M14 42l8-2M50 36l-8 1M50 42l-8-2" stroke="#2a1d18" opacity=".5"/>' : '');
  } else {
    const k = pick(SKIN, l.skin), h = pick(HAIR, l.hair), st = pick(STYLES, l.style), ex = pick(EXTRAS, l.extra);
    const H = d => `<path d="${d}" fill="${h}"/>`;
    const cap = H('M16 31C12 8 52 8 48 31c-2-6-6-9-9-10-6 3-15 3-18 1-3 2-4 5-5 9Z');
    const back = {Long:H('M14 30C10 4 54 4 50 30l3 27H11Z'), Bob:H('M14 28C10 5 54 5 50 28l2 18c-10 4-30 4-40 0Z'), Bun:`<circle cx="32" cy="8" r="7" fill="${h}"/>`, Curly:[[16,24],[20,15],[29,10],[39,11],[46,18],[49,27],[15,33],[50,35]].map(([x,y]) => `<circle cx="${x}" cy="${y}" r="7.5" fill="${h}"/>`).join('')}[st] || '';
    const front = {Bald:'', Spiky:H('M15 30 12 17l7 2 1-9 7 5 5-9 5 9 7-5 1 9 7-2-3 13c-3-7-7-9-10-9H25c-4 0-8 3-10 9Z'), Headscarf:`<path d="M32 9C10 9 13 34 15 44c2 8 6 12 17 12s15-4 17-12c2-10 5-35-17-35Zm0 11c10 0 13 7 13 14s-5 14-13 14-13-7-13-14 3-14 13-14Z" fill="${h}" fill-rule="evenodd"/>`}[st] ?? cap;
    const hat = ex === 'Beanie' ? `<path d="M14 25C13 3 51 3 50 25Z" fill="${top}"/><rect x="12" y="21" width="40" height="7" rx="3.5" fill="#fff"/><circle cx="32" cy="6" r="4" fill="#fff"/>` : ex === 'Sun hat' ? `<path d="M19 22C18 4 46 4 45 22Z" fill="#f3cf7a"/><path d="M19 18h26v4H19Z" fill="${top}"/><ellipse cx="32" cy="23" rx="25" ry="4.5" fill="#f3cf7a"/>` : '';
    s = back + `<path d="M9 73c0-14 9-20 23-20s23 6 23 20Z" fill="${top}"/><path d="M26 44h12v9c-2 5-10 5-12 0Z" fill="${k}" class="dk"/><circle cx="16" cy="34" r="3.5" fill="${k}"/><circle cx="48" cy="34" r="3.5" fill="${k}"/><path d="M16 30c0-24 32-24 32 0 0 12-6 20-16 20s-16-8-16-20Z" fill="${k}"/>`
      + (ex === 'Beard' ? H('M16 33c1 24 31 24 32 0-2 5-6 6-10 5-3-1-9-1-12 0-4 1-8 0-10-5Z') : '') + front + hat;
    face = `<circle cx="26" cy="33" r="2.2"/><circle cx="38" cy="33" r="2.2"/><path d="M27 41c2.5 3 7.5 3 10 0" fill="none" stroke="${ex === 'Beard' ? '#fff' : '#2a1d18'}" stroke-width="2" stroke-linecap="round"/><g fill="#e5483a" opacity=".22"><circle cx="21.5" cy="38" r="3"/><circle cx="42.5" cy="38" r="3"/></g>`
      + (ex === 'Glasses' ? '<g fill="#fff" fill-opacity=".35" stroke="#2a1d18" stroke-width="1.8"><circle cx="25.5" cy="33" r="5.5"/><circle cx="38.5" cy="33" r="5.5"/><path d="M31 33h2"/></g>' : '');
  }
  const g = kind === 1 ? 'transform="translate(5.5 13) scale(.83)"' : kind > 1 ? 'transform="translate(4 9.5) scale(.88)"' : '';
  return `<svg class="av" viewBox="-3 -3 70 76" aria-hidden="true"><g ${g}><g class="edge">${s}</g>${s}<g fill="#2a1d18">${face}</g></g></svg>`;
}
