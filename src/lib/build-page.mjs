import fs from 'node:fs';
import path from 'node:path';
import { parseDocument } from 'htmlparser2';
import { ROUTES, BY_FILE, rewriteLinks } from './routes.mjs';
import { applyContent } from './content.mjs';

const ROOT = process.cwd();
const RUNTIME_SRC = fs.readFileSync(path.join(ROOT, 'src/runtime/dc-runtime.js'), 'utf8');
const MEDIA = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/media.json'), 'utf8'));
// load the runtime into this Node process once (it attaches DC and DCLogic to globalThis)
if (!globalThis.DC) new Function(RUNTIME_SRC)();

export const SITE = (process.env.SITE_URL || 'https://themekanik.vercel.app').replace(/\/$/, '');

// htmlparser2 DOM -> compact AST: "text" | [tag, {attrs}, [children]]
function toAst(nodes) {
  const out = [];
  for (const n of nodes) {
    if (n.type === 'text') { if (n.data) out.push(n.data); continue; }
    if (n.type === 'tag' || n.type === 'script' || n.type === 'style') {
      out.push([n.name, { ...n.attribs }, toAst(n.children || [])]);
    }
  }
  return out;
}

function between(s, a, b, from = 0) {
  const i = s.indexOf(a, from);
  if (i < 0) return null;
  const j = s.indexOf(b, i + a.length);
  return j < 0 ? null : s.slice(i + a.length, j);
}

function jsonForScript(v) {
  return JSON.stringify(v).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
}
function safeScript(s) { return s.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--'); }
function escA(s) { return String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;'); }

// first big image on the page, for link previews
function firstImage(ast) {
  let found = null;
  const walk = (ns) => {
    for (const n of ns) {
      if (found || typeof n === 'string') continue;
      if (n[0] === 'img' && n[1].src && /^\/_blob\/[0-9a-f]{32}$/.test(n[1].src) && MEDIA[n[1].src.slice(7)] === 'jpg') { found = n[1].src; return; }
      if (n[0] === 'video' && n[1].poster && /^\/_blob\//.test(n[1].poster)) { found = n[1].poster; return; }
      walk(n[2] || []);
    }
  };
  walk(ast);
  return found;
}

// a template's parts: page title, <helmet> head markup, the page tree, and the page's script
export function readTemplate(file) {
  const src = fs.readFileSync(path.join(ROOT, 'src/dc', file + '.dc.html'), 'utf8');
  const xdc = between(src, '<x-dc>', '</x-dc>') || '';
  const template = xdc.slice(xdc.indexOf('</helmet>') + 9);
  const sm = /<script type="text\/x-dc"[^>]*>([\s\S]*?)<\/script>/.exec(src);
  return {
    title: (between(src, '<title>', '</title>') || 'the mekanik').replace(/&amp;/g, '&'),
    helmet: between(src, '<helmet>', '</helmet>') || '',
    ast: toAst(parseDocument(template, { lowerCaseAttributeNames: false, lowerCaseTags: false, recognizeSelfClosing: true, decodeEntities: true }).children),
    script: sm ? sm[1] : 'class Component extends DCLogic {}',
  };
}

export function buildPage(file, content, extra = {}) {
  const route = BY_FILE[file];
  let { title, helmet, ast, script } = readTemplate(file);

  // content from Sanity, when it is set up
  ({ ast, script } = applyContent(file, ast, script, content));

  // values worked out at build time (e.g. video covers), set before the page's logic runs
  for (const [k, v] of Object.entries(extra)) script = `var ${k} = ${JSON.stringify(v)};\n` + script;

  // internal links -> site routes
  const relink = (nodes) => nodes.map((n) => {
    if (typeof n === 'string') return n;
    const a = {};
    for (const k in n[1]) a[k] = /^(href|src)$/.test(k) ? rewriteLinks(n[1][k]) : n[1][k];
    return [n[0], a, relink(n[2] || [])];
  });
  ast = relink(ast);
  script = rewriteLinks(script);
  helmet = rewriteLinks(helmet);

  // dark-mode first paint: also apply the dark palette while <html> carries .pre-dark / .is-dark
  helmet = helmet.replace(/\.site\[data-theme="dark"\]([^{,]*)/g, (m, rest) => `:is(.site[data-theme="dark"],html.pre-dark .site)${rest}`)
    .replace(/body:has\(\.site\[data-theme="dark"\]\)/g, 'html.pre-dark body,html.is-dark body');

  // media this page uses: id -> file extension
  const media = {};
  const all = JSON.stringify(ast) + script + helmet;
  for (const id of new Set(all.match(/[0-9a-f]{32}/g) || [])) if (MEDIA[id]) media[id] = MEDIA[id];

  // prerender with the page's own logic, at its initial state
  let body = '';
  let Component;
  try {
    Component = new Function('DCLogic', `${script}\n;return Component;`)(globalThis.DCLogic);
    const vals = new Component({}).renderVals();
    body = globalThis.DC.toHTML(ast, vals, media);
  } catch (e) {
    throw new Error(`Prerender failed for ${file}: ${e.stack || e}`);
  }

  helmet = globalThis.DC.fixUrls(helmet, media);
  const desc = route.description || '';
  const url = SITE + (route.path === '/' ? '/' : route.path);
  const img = firstImage(ast);
  const ogImg = img ? SITE + globalThis.DC.fixUrls(img, media) : '';
  const head = `
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escA(route.title || title)}</title>
<meta name="description" content="${escA(desc)}">
<link rel="canonical" href="${escA(url)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="the mekanik">
<meta property="og:title" content="${escA(route.title || title)}">
<meta property="og:description" content="${escA(desc)}">
<meta property="og:url" content="${escA(url)}">
${ogImg ? `<meta property="og:image" content="${escA(ogImg)}">\n<meta name="twitter:card" content="summary_large_image">` : ''}
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<style>.site{overflow-x:clip}</style>
<script>try{var t=localStorage.getItem('mekanik-theme');if(t==='dark'||(!t&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('pre-dark')}catch(e){}</script>
${helmet}`;

  const tail = `
<script type="application/json" id="dc-ast">${jsonForScript(ast)}</script>
<script>window.__DC_MEDIA=${jsonForScript(media)};</script>
<script>${safeScript(RUNTIME_SRC)}</script>
<script>${safeScript(script)}
;(function(){var r=document.getElementById('dc-root');var a=JSON.parse(document.getElementById('dc-ast').textContent);DC.mount(r,a,Component);})();</script>`;

  return { head, body: `<div id="dc-root">${body}</div>${tail}` };
}

export { ROUTES };
