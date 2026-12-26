/* the mekanik — page runtime.
 * Renders the page templates: {{holes}}, <sc-for>, <sc-if> and on* event bindings,
 * driven by each page's Component class (state + renderVals()).
 * Runs at build time (toHTML, for the prerendered page) and in the browser (mount).
 */
(function (G) {
  'use strict';
  var SVGNS = 'http://www.w3.org/2000/svg';
  var XLINK = 'http://www.w3.org/1999/xlink';
  var VOID = { area: 1, base: 1, br: 1, col: 1, embed: 1, hr: 1, img: 1, input: 1, link: 1, meta: 1, source: 1, track: 1, wbr: 1 };
  var RAW = { style: 1, script: 1 };
  var HOLE = /\{\{\s*([^}]*?)\s*\}\}/g;
  var ONE = /^\{\{\s*([^}]*?)\s*\}\}$/;

  function evalExpr(expr, scope) {
    if (expr === 'true') return true;
    if (expr === 'false') return false;
    if (expr === 'null' || expr === '') return null;
    if (/^-?\d+(\.\d+)?$/.test(expr)) return +expr;
    var q = /^(['"])(.*)\1$/.exec(expr);
    if (q) return q[2];
    var parts = expr.split('.');
    var v = scope ? scope[parts[0]] : undefined;
    for (var i = 1; i < parts.length; i++) {
      if (v == null) return undefined;
      v = v[parts[i]];
    }
    return v;
  }
  function str(v) { return v == null || v === false ? '' : String(v); }
  function interpText(s, scope) {
    return s.indexOf('{{') < 0 ? s : s.replace(HOLE, function (_, e) { return str(evalExpr(e, scope)); });
  }
  function truthy(v) { return !!v && v !== 'false'; }

  function fixUrls(s, media) {
    if (typeof s !== 'string' || s.indexOf('/_blob/') < 0) return s;
    media = media || G.__DC_MEDIA || {};
    return s.replace(/\/_blob\/([0-9a-f]{32})/g, function (m, id) {
      var ext = media[id];
      return ext ? '/media/' + id + '.' + ext : m;
    });
  }
  // value for an attribute, or null when it should be left off
  function attrVal(raw, scope, media) {
    var m = ONE.exec(raw), v;
    if (m) {
      v = evalExpr(m[1], scope);
      if (v === false || v == null) return null;
      if (v === true) return '';
      v = String(v);
    } else {
      v = interpText(raw, scope);
    }
    return fixUrls(v, media);
  }
  function isEvent(name, raw) { return /^on[a-z]/i.test(name) && ONE.test(raw); }

  // ---------- build time: template -> HTML string ----------
  function esc(s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function escA(s) { return s.replace(/&/g, '&amp;').replace(/"/g, '&quot;'); }

  function toHTML(nodes, scope, media, raw) {
    var out = '';
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      if (typeof n === 'string') { out += raw ? n : esc(interpText(n, scope)); continue; }
      var tag = n[0], a = n[1] || {}, kids = n[2] || [];
      if (tag === 'sc-for') {
        var list = evalExpr((ONE.exec(a.list || '') || [0, ''])[1], scope) || [];
        for (var j = 0; j < list.length; j++) {
          var cs = Object.create(scope); cs[a.as || 'item'] = list[j];
          out += toHTML(kids, cs, media);
        }
        continue;
      }
      if (tag === 'sc-if') {
        if (truthy(evalExpr((ONE.exec(a.value || '') || [0, ''])[1], scope))) out += toHTML(kids, scope, media);
        continue;
      }
      out += '<' + tag;
      for (var k in a) {
        if (k.indexOf('hint-') === 0 || isEvent(k, a[k])) continue;
        var v = attrVal(a[k], scope, media);
        if (v === null) continue;
        out += ' ' + k + (v === '' && !/^(alt|value|title|aria-|data-)/.test(k) ? '' : '="' + escA(v) + '"');
      }
      out += '>';
      if (VOID[tag]) continue;
      out += toHTML(kids, scope, media, RAW[tag]) + '</' + tag + '>';
    }
    return out;
  }

  // ---------- browser: template -> live DOM with bindings ----------
  function View(nodes, scope, svg) {
    var frag = document.createDocumentFragment();
    this.start = document.createComment('');
    this.end = document.createComment('');
    frag.appendChild(this.start);
    this.ups = [];
    for (var i = 0; i < nodes.length; i++) append(nodes[i], frag, this.ups, svg);
    frag.appendChild(this.end);
    this.frag = frag;
    this.update(scope);
  }
  View.prototype.update = function (scope) { for (var i = 0; i < this.ups.length; i++) this.ups[i](scope); };
  View.prototype.remove = function () {
    var n = this.start, p = n.parentNode, nx;
    while (n) { nx = n.nextSibling; p.removeChild(n); if (n === this.end) break; n = nx; }
  };

  function append(n, parent, ups, svg) {
    if (typeof n === 'string') {
      var tn = document.createTextNode(n.indexOf('{{') < 0 ? n : '');
      parent.appendChild(tn);
      if (n.indexOf('{{') >= 0) ups.push(function (s) { var v = interpText(n, s); if (tn.data !== v) tn.data = v; });
      return;
    }
    var tag = n[0], a = n[1] || {}, kids = n[2] || [];
    if (tag === 'sc-for') {
      var anchor = document.createComment('for'), views = [];
      var path = (ONE.exec(a.list || '') || [0, ''])[1], as = a.as || 'item';
      parent.appendChild(anchor);
      ups.push(function (s) {
        var list = evalExpr(path, s) || [];
        for (var i = 0; i < list.length; i++) {
          var cs = Object.create(s); cs[as] = list[i];
          if (views[i]) views[i].update(cs);
          else { views[i] = new View(kids, cs, svg); anchor.parentNode.insertBefore(views[i].frag, anchor); }
        }
        while (views.length > list.length) views.pop().remove();
      });
      return;
    }
    if (tag === 'sc-if') {
      var anc = document.createComment('if'), view = null;
      var vpath = (ONE.exec(a.value || '') || [0, ''])[1];
      parent.appendChild(anc);
      ups.push(function (s) {
        if (truthy(evalExpr(vpath, s))) {
          if (view) view.update(s);
          else { view = new View(kids, s, svg); anc.parentNode.insertBefore(view.frag, anc); }
        } else if (view) { view.remove(); view = null; }
      });
      return;
    }
    var inSvg = svg || tag === 'svg';
    var el = inSvg ? document.createElementNS(SVGNS, tag) : document.createElement(tag);
    var scopeRef = { s: null };
    Object.keys(a).forEach(function (k) {
      var raw = a[k];
      if (k.indexOf('hint-') === 0) return;
      if (isEvent(k, raw)) {
        var p = ONE.exec(raw)[1];
        el.addEventListener(k.slice(2).toLowerCase(), function (e) {
          var f = evalExpr(p, scopeRef.s);
          if (typeof f === 'function') f(e);
        });
        return;
      }
      var set = function (v) {
        if (v === null) { el.removeAttribute(k); return; }
        if (k.indexOf('xlink:') === 0) el.setAttributeNS(XLINK, k, v);
        else if (el.getAttribute(k) !== v) el.setAttribute(k, v);
        if (k === 'value' && 'value' in el && el.value !== v) el.value = v;
      };
      if (raw.indexOf('{{') < 0) set(fixUrls(raw));
      else ups.push(function (s) { set(attrVal(raw, s)); });
      if (k === 'muted' && tag === 'video') { el.muted = true; el.defaultMuted = true; }
    });
    ups.push(function (s) { scopeRef.s = s; });
    for (var i = 0; i < kids.length; i++) append(kids[i], el, ups, inSvg && tag !== 'foreignObject');
    parent.appendChild(el);
  }

  // ---------- component base ----------
  class DCLogic {
    constructor(props) { this.props = props || {}; this.state = {}; }
    setState(p) {
      var next = typeof p === 'function' ? p(this.state, this.props) : p;
      this.state = Object.assign({}, this.state, next);
      if (this.__dcSchedule) this.__dcSchedule();
    }
    forceUpdate() { if (this.__dcSchedule) this.__dcSchedule(); }
    renderVals() { return {}; }
  }

  function mount(root, ast, Component) {
    var inst = new Component({});
    var queued = false, view;
    function render() { queued = false; view.update(inst.renderVals()); }
    view = new View(ast, inst.renderVals(), false);
    inst.__dcSchedule = function () {
      if (queued) return; queued = true;
      (G.queueMicrotask || function (f) { Promise.resolve().then(f); })(render);
    };
    root.replaceChildren(view.frag);
    if (inst.componentDidMount) inst.componentDidMount();
    if (location.hash) {
      var t = document.getElementById(decodeURIComponent(location.hash.slice(1)));
      if (t && t.scrollIntoView) t.scrollIntoView();
    }
    // keep the dark-mode flag on <html> in step with the page's theme
    var sync = function () {
      var site = root.querySelector('[data-theme]');
      var dark = site && site.getAttribute('data-theme') === 'dark';
      document.documentElement.classList.toggle('is-dark', !!dark);
      document.documentElement.classList.remove('pre-dark');
    };
    var origRender = render;
    render = function () { origRender(); sync(); };
    Promise.resolve().then(sync);
    return inst;
  }

  G.DCLogic = DCLogic;
  G.DC = { toHTML: toHTML, mount: mount, evalExpr: evalExpr, fixUrls: fixUrls };
})(typeof globalThis !== 'undefined' ? globalThis : window);
