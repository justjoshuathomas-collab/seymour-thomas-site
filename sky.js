// Night sky decorations. Everything is placed around the text, never behind it.
(function(){
  let seed = 7;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const between = (a, b) => a + rand() * (b - a);
  const COLORS = ['#FFFFFF','#FFFFFF','#FFD76A','#8FB8FF','#FF9EC4','#B9A3FF','#5FE0CF'];
  const pick = () => COLORS[Math.floor(rand() * COLORS.length)];

  const ball = (c, r) => `<circle cx="50" cy="50" r="${r}" fill="${c}"/><circle cx="39" cy="39" r="${r/3}" fill="#fff" opacity="0.2"/>`;
  const PLANETS = {
    saturn: '<ellipse cx="50" cy="52" rx="46" ry="12" fill="none" stroke="#E3C88A" stroke-width="3" opacity="0.6" transform="rotate(-16 50 52)"/>' + ball('#E3C88A', 24),
    violet: ball('#8E7CF6', 36), mars: ball('#C1440E', 36), earth: ball('#5B8DBE', 36),
    neptune: ball('#5C7CFA', 36), sun: ball('#F2994A', 36)
  };
  // the dot swirl: grey dots with a few cyan ones
  const SWIRL = Array.from({length: 34}, (_, i) => {
    const a = i * 0.42, r = 7 + i * 2.6;
    const teal = [25, 29, 32].includes(i);
    return `<circle cx="${(100 + r*Math.cos(a)).toFixed(1)}" cy="${(100 + r*Math.sin(a)).toFixed(1)}" r="${teal ? 4.5 : 3.4}" fill="${teal ? '#2DD4BF' : '#6B6B75'}"/>`;
  }).join('');

  // boxes around every line of text, image, card and control in a section
  function blocked(section, pad){
    const base = section.getBoundingClientRect(), boxes = [];
    const push = (r, p) => { if (r.width && r.height) boxes.push({l: r.left-base.left-p, t: r.top-base.top-p, r: r.right-base.left+p, b: r.bottom-base.top+p}); };
    const walker = document.createTreeWalker(section, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    let node;
    while ((node = walker.nextNode())){
      if (!node.textContent.trim() || node.parentElement.closest('.sky, svg, script')) continue;
      range.selectNodeContents(node);
      Array.from(range.getClientRects()).forEach(r => push(r, pad));
    }
    section.querySelectorAll('img, iframe, input, button, table, .work-card, .report-frame, .badge')
      .forEach(el => { if (!el.closest('.sky')) push(el.getBoundingClientRect(), pad); });
    return boxes;
  }
  const hits = (boxes, l, t, r, b) => boxes.some(o => l < o.r && r > o.l && t < o.b && b > o.t);

  // Find an empty w-by-h spot. Nothing may touch text or anything already placed.
  function spot(area, w, h, gap, zone){
    const z = zone || {x0: 0, x1: area.W, y0: 0, y1: area.H};
    const x0 = Math.max(12, z.x0), x1 = Math.min(area.W - 12, z.x1) - w;
    const y0 = Math.max(12, z.y0), y1 = Math.min(area.H - 12, z.y1) - h;
    if (x1 < x0 || y1 < y0) return null;
    for (let n = 0; n < 400; n++){
      const x = between(x0, x1), y = between(y0, y1);
      if (hits(area.text, x-gap, y-gap, x+w+gap, y+h+gap)) continue;
      if (hits(area.used, x-gap, y-gap, x+w+gap, y+h+gap)) continue;
      area.used.push({l: x, t: y, r: x+w, b: y+h});
      return {x, y};
    }
    return null;
  }
  function add(sky, tag, cls, style, html){
    const el = document.createElement(tag);
    el.className = cls; el.style.cssText = style;
    if (html) el.innerHTML = html;
    sky.appendChild(el);
    return el;
  }
  const timing = (lo, hi) => { const d = between(lo, hi); return `animation-duration:${d}s;animation-delay:${-rand()*d}s;`; };

  function swirl(area, size, zone){
    const p = spot(area, size, size, 16, zone);
    if (p) add(area.sky, 'div', 'sky-swirl', `left:${p.x}px;top:${p.y}px;width:${size}px;height:${size}px;${timing(22, 30)}`,
      `<svg viewBox="0 0 200 200">${SWIRL}</svg>`);
  }
  function planet(area, name, size, zone){
    const p = spot(area, size, size, 24, zone);   // gap covers its slow drift
    if (p) add(area.sky, 'div', 'sky-planet', `left:${p.x}px;top:${p.y}px;width:${size}px;height:${size}px;${timing(40, 56)}`,
      `<svg viewBox="0 0 100 100">${PLANETS[name]}</svg>`);
  }
  // the cloud picture has empty space around the drawing, so reserve only the drawn part
  const ART = {x: 0.000000, y: 0.162000, w: 1.000000, h: 0.626000};
  function cloud(area, visible, zone){
    const width = visible / ART.w, height = width * ART.h;
    const p = spot(area, visible, height, 24, zone);
    if (!p) return;
    const c = add(area.sky, 'img', 'sky-cloud', `left:${p.x - width*ART.x}px;top:${p.y - width*ART.y}px;width:${width}px;${timing(26, 36)}`);
    c.src = 'assets/dotted-cloud.png'; c.alt = '';
  }
  function meteor(area, color, delay, every, zone){
    const tail = 120, travel = 220, ux = -0.883, uy = 0.469;
    const z = zone || {x0: area.W * 0.2, x1: area.W - 10, y0: 10, y1: area.H - 60};
    for (let n = 0; n < 500; n++){
      const x = between(z.x0, z.x1), y = between(z.y0, z.y1);
      const lane = [];
      let clear = true;
      for (let d = 0; d <= tail + travel && clear; d += 10){
        const px = x + ux*d, py = y + uy*d;
        clear = px > 0 && py < area.H && !hits(area.text, px-14, py-14, px+14, py+14) && !hits(area.used, px-14, py-14, px+14, py+14);
        lane.push({l: px-12, t: py-12, r: px+12, b: py+12});
      }
      if (!clear) continue;
      area.used.push(...lane);   // keep the whole flight path empty
      add(area.sky, 'span', 'meteor', `left:${x}px;top:${y}px;`,
        `<i style="--c:${color};animation-delay:${delay}s;animation-duration:${every}s"></i>`);
      return;
    }
  }
  function stars(area, count, zone){
    for (let made = 0; made < count; made++){
      const sparkle = rand() < 0.16;
      const size = sparkle ? between(8, 13) : between(1.5, 3.5);
      const p = spot(area, size, size, 12, zone);
      if (p) add(area.sky, 'span', sparkle ? 'star sparkle' : 'star',
        `left:${p.x}px;top:${p.y}px;width:${size}px;height:${size}px;--c:${pick()};${timing(12, 22)}`);
    }
  }

  function build(){
    document.querySelectorAll('.sky').forEach(el => el.remove());
    seed = 7;
    const phone = window.innerWidth < 680;
    document.querySelectorAll('main > .section').forEach((section, k) => {
      if (section.id === 'report') return;
      const hero = section.id === 'intro';
      const sky = document.createElement('div');
      sky.className = 'sky'; sky.setAttribute('aria-hidden', 'true');
      section.prepend(sky);
      const W = section.clientWidth, H = section.clientHeight;
      const area = {sky, W, H, text: blocked(section, hero && !phone ? 44 : 28), used: []};
      const share = Math.min(1, (W * H) / (1300 * 800));

      if (hero){
        // leave room for the big cloud drawn in the top-right corner
        const corner = document.querySelector('.corner-cloud'), bar = document.querySelector('.topbar');
        if (corner && corner.getBoundingClientRect().width){
          const c = corner.getBoundingClientRect();
          area.used.push({l: W - c.width - 10, t: 0, r: W, b: c.height - bar.offsetHeight + 14});
        }
        if (phone){
          swirl(area, 64);
          stars(area, Math.round(75 * share));
        } else {
          // the busy band above and beside the greeting
          const greet = section.querySelector('.eyebrow').getBoundingClientRect().top - section.getBoundingClientRect().top;
          const above = {x0: W*0.20, x1: W*0.88, y0: 0, y1: greet - 10};
          const beside = {x0: W*0.54, x1: W*0.84, y0: greet - 60, y1: greet + 210};
          meteor(area, '#FFD76A', 2, 17, {x0: W*0.55, x1: W*0.75, y0: 14, y1: Math.max(20, greet*0.4)});
          planet(area, 'saturn', 72, above); planet(area, 'violet', 36, above); planet(area, 'neptune', 24, beside);
          swirl(area, 92, above);
          [58, 44].forEach(w => cloud(area, w, above));
          [52, 40].forEach(w => cloud(area, w, beside));
          stars(area, 30, above); stars(area, 16, beside);
          // the rest of the page
          meteor(area, '#8FB8FF', 7, 21); meteor(area, '#FF9EC4', 12, 19);
          [['earth',44],['mars',26],['sun',20]].forEach(p => planet(area, ...p));
          swirl(area, 84);
          [56, 46, 38].forEach(w => cloud(area, w));
          stars(area, Math.round(45 * share));
        }
      } else {
        if (!phone){
          if (section.id === 'works' || section.id === 'contact' || section.id === 'memo-top') meteor(area, pick(), 4 + k*2, 20 + k);
          swirl(area, 56);
          cloud(area, between(36, 52));
          if (k % 2 === 0) planet(area, ['violet','earth','saturn','mars'][k % 4], 28);
        }
        stars(area, Math.round(26 * share));
      }
    });
  }

  // the corner cloud belongs to the top of the page, so it fades once you scroll
  const bar = document.querySelector('.has-corner-cloud');
  if (bar){
    const fade = () => bar.classList.toggle('scrolled', window.scrollY > 30);
    window.addEventListener('scroll', fade, {passive: true}); fade();
  }

  let width = window.innerWidth, timer;
  const start = () => (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => setTimeout(build, 300));
  if (document.readyState === 'complete') start(); else window.addEventListener('load', start);
  window.addEventListener('resize', () => {
    if (window.innerWidth === width) return;
    width = window.innerWidth; clearTimeout(timer); timer = setTimeout(build, 250);
  });
})();
