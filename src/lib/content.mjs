// Puts content from Sanity into the page templates.
// With no Sanity content, every page renders exactly as its template in src/dc.

const isEl = (n) => Array.isArray(n);
const clone = (n) => JSON.parse(JSON.stringify(n));

function find(n, pred) {
  if (!isEl(n)) return null;
  if (pred(n)) return n;
  for (const c of n[2] || []) { const r = find(c, pred); if (r) return r; }
  return null;
}
const isMedia = (n) => n[0] === 'img' || n[0] === 'video';

// the item elements of a gallery container: children that hold an image or a video
export function galleryItems(container) {
  return (container[2] || []).filter((c) => isEl(c) && find(c, isMedia));
}

// read a gallery back out of a template (used by the import script)
export function readItem(el) {
  const m = find(el, isMedia);
  const a = m[1];
  const cap = find(el, (n) => n[0] === 'figcaption') || find(el, (n) => n[0] === 'p' && n !== el);
  const capText = cap ? (cap[2] || []).filter((x) => typeof x === 'string').join('').trim() : '';
  return m[0] === 'video'
    ? { video: a.src, image: a.poster || '', alt: a['aria-label'] || '', caption: capText }
    : { image: a.src, alt: a.alt || '', caption: capText };
}

function fillItem(proto, item) {
  const el = clone(proto);
  const m = find(el, isMedia);
  if (m) {
    const a = m[1];
    if (m[0] === 'video') {
      if (item.video) a.src = item.video;
      if (item.image) a.poster = item.image; else delete a.poster;
      a['aria-label'] = item.alt || '';
    } else {
      a.src = item.image || a.src;
      a.alt = item.alt || '';
      delete a.srcset;
    }
  }
  const btn = find(el, (n) => n[0] === 'button' && /\bph-btn\b/.test(n[1].class || ''));
  if (btn && btn[1]['aria-label']) btn[1]['aria-label'] = btn[1]['aria-label'].replace(/:.*$/, ': ' + (item.alt || ''));
  const cap = find(el, (n) => n[0] === 'figcaption') || find(el, (n) => n[0] === 'p' && n !== el);
  if (cap) {
    const kids = cap[2] || [];
    const i = kids.findIndex((x) => typeof x === 'string');
    const text = item.caption || '';
    if (i >= 0) kids[i] = kids.slice(i + 1).some(isEl) ? text + ' ' : text; else kids.unshift(text);
    cap[2] = kids;
  }
  return el;
}

function applyGalleries(ast, galleries) {
  const walk = (nodes) => {
    for (const n of nodes) {
      if (!isEl(n)) continue;
      const key = n[1]['data-cms'];
      const items = key && galleries[key];
      if (items && items.length) {
        const kids = n[2] || [];
        const protos = galleryItems(n);
        if (protos.length) {
          const at = kids.indexOf(protos[0]);
          const rest = kids.filter((k) => !protos.includes(k));
          const made = items.map((it, i) => fillItem(protos[i % protos.length], it));
          rest.splice(Math.min(at, rest.length), 0, ...made);
          n[2] = rest;
        }
      }
      walk(n[2] || []);
    }
  };
  walk(ast);
}

// pages with a lightbox list every image as var PH = [[src, alt], ...]; keep it in step with the grid
function rebuildLightbox(ast, script) {
  if (!/^var PH = .*;$/m.test(script)) return script;
  const ph = [];
  const walk = (nodes) => {
    for (const n of nodes) {
      if (!isEl(n)) continue;
      if (n[0] === 'button' && /\bph-btn\b/.test(n[1].class || '') && /^\{\{open\d+\}\}$/.test(n[1].onClick || '')) {
        const img = find(n, (x) => x[0] === 'img');
        n[1].onClick = `{{open${ph.length}}}`;
        ph.push([img ? img[1].src : '', img ? img[1].alt || '' : '']);
      }
      walk(n[2] || []);
    }
  };
  walk(ast);
  return script.replace(/^var PH = .*;$/m, () => 'var PH = ' + JSON.stringify(ph) + ';');
}

function setVar(script, name, value, extra = '') {
  const line = `${name} = ${JSON.stringify(value)};${extra}\n`;
  return script.replace(/^class Component /m, () => line + 'class Component ');
}

// single editable spots: <img>/<video> get a new file, anything else gets new text
function applyFields(ast, fields) {
  const walk = (nodes) => {
    for (const n of nodes) {
      if (!isEl(n)) continue;
      const f = n[1]['data-cms-field'];
      if (f) {
        if (n[0] === 'img') {
          if (fields[f]) { n[1].src = fields[f]; delete n[1].srcset; }
          if (fields[f + 'Alt']) n[1].alt = fields[f + 'Alt'];
        } else if (n[0] === 'a') {
          if (fields[f]) n[1].href = fields[f];
        } else if (n[0] === 'video') {
          if (fields[f]) n[1].src = fields[f];
          if (fields[f + 'Still']) n[1].poster = fields[f + 'Still'];
        } else if (typeof fields[f] === 'string' && fields[f].trim()) {
          n[2] = [fields[f]];
          continue;
        }
      }
      walk(n[2] || []);
    }
  };
  walk(ast);
}

// the editable spots in a template, as { key: {tag, value, alt|still} } (used by the import script)
export function readFields(ast, out = {}) {
  for (const n of ast) {
    if (!isEl(n)) continue;
    const f = n[1]['data-cms-field'];
    if (f) {
      if (n[0] === 'img') out[f] = { tag: 'img', value: n[1].src, alt: n[1].alt || '' };
      else if (n[0] === 'video') out[f] = { tag: 'video', value: n[1].src, still: n[1].poster || '' };
      else out[f] = { tag: 'text', value: (n[2] || []).map((c) => (typeof c === 'string' ? c : (c[2] || []).filter((x) => typeof x === 'string').join(''))).join('').trim() };
    }
    readFields(n[2] || [], out);
  }
  return out;
}

export function applyContent(file, ast, script, content) {
  if (!content) return { ast, script };
  if (content.fields) applyFields(ast, content.fields);
  if (content.galleries) applyGalleries(ast, content.galleries);
  script = rebuildLightbox(ast, script);

  if (file === 'Where-ive-worked' && content.timeline && content.timeline.length) {
    script = setVar(script, 'ITEMS', content.timeline.map((e) => [
      e.kind || 'job', e.kindLabel || '', e.when || '', e.org || '', e.role || '', e.logo || '', e.initials || '',
      e.points || [], e.note || '', (e.links || []).map((l) => [l.label || '', l.href || '']),
    ]));
  }
  if (file === 'Work-video-short-form' && content.shortForm && content.shortForm.length) {
    script = setVar(script, 'GROUPS', content.shortForm.map((g) => [
      g.name || '', g.page || '', g.logo || '', g.logoAdapts ? 1 : 0, g.logoHeight || 0, g.background || '#111111', g.text || '#FFFFFF',
      g.through || '', g.note || '', (g.videos || []).map((v) => [v.title || '', v.views || '', v.url || '', '', v.thumbnail || '']),
    ]));
  }
  if (file === 'Off-the-clock' && content.strays && content.strays.length) {
    script = setVar(script, 'STRAYS', content.strays.map((s) => [s.photo || '', s.video || '', s.alt || '', s.line || '']));
  }
  return { ast, script };
}
