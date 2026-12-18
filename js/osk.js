/* On-screen keyboard, part 3 of 3 — the keys on screen. Global namespace: OSK
   A panel of keys opened under a text field (Search's), typing into it without the TV's own
   keyboard: the field never gets the DOM's focus, so the TV's keyboard never opens. The keys are
   ordinary .focusable items whose __go* hooks say where each arrow goes (Focus asks them first):
   along a row and round from its end to its start, up and down to the nearest key. Focus leaving
   the panel (to the field, the results, the top menu) closes it; BACK on a key does too, the text
   kept. The layout last used is remembered (stremiok.osk.layout). */
var OSK = (function () {
    'use strict';

    var STORE_KEY = 'stremiok.osk.layout';
    var KEY_STEP = 90;   // a key's width and the gap after it (css/osk.css), for a row's indent

    // The open keyboard: { o (open's options), panel, text (OSKText), layout (a letter layout's
    // id), page (what's shown: layout, or 'sym'), rows (each row's keys), side (the right column) }
    var _k = null;
    var _listening = false;

    // The letter layout to start with: the last one used, else the app's language's, else English.
    function startLayout() {
        var saved = U.store.get(STORE_KEY, '');
        if (saved && OSKLayouts.get(saved) && !OSKLayouts.get(saved).symbols) { return saved; }
        var lang = (typeof I18N !== 'undefined' && I18N.lang) ? I18N.lang() : 'en';
        return OSKLayouts.get(lang) && !OSKLayouts.get(lang).symbols ? lang : 'en';
    }

    // o: { field (the <input> it types into), after (the node the panel goes after), host
    // (optional: marked .osk-on while open, for the page's own layout), onChange(text),
    // onSubmit(query), down() (optional: where DOWN from the bottom row goes, or nothing),
    // onLeave(node) (optional: focus went to node, the panel closed) }
    function open(o) {
        if (_k) { close(); }
        listen();
        var panel = U.el('div', 'osk');
        o.after.parentNode.insertBefore(panel, o.after.nextSibling);
        if (o.host) { o.host.classList.add('osk-on'); }
        o.field.classList.add('osk-open');
        var layout = startLayout();
        _k = { o: o, panel: panel, text: OSKText.create(o.field.value), layout: layout, page: layout, rows: [], side: [] };
        draw(null);
    }

    function close() {
        if (!_k) { return; }
        var k = _k;
        _k = null;
        if (k.panel.parentNode) { k.panel.parentNode.removeChild(k.panel); }
        if (k.o.host) { k.o.host.classList.remove('osk-on'); }
        k.o.field.classList.remove('osk-open');
    }

    function isOpen() { return !!_k; }
    function onKey() { return !!_k && _k.panel.contains(Focus.current()); }

    // BACK on a key: the panel closed, focus on the field, the text kept. False when it isn't ours.
    function back() {
        if (!onKey()) { return false; }
        Focus.setFocus(_k.o.field);   // (focus leaving the panel closes it: listen)
        return true;
    }
    // A number key on the remote, on a key: typed. False when it isn't ours.
    function digit(n) {
        if (!onKey()) { return false; }
        type('' + n);
        return true;
    }

    // Focus anywhere outside the open panel closes it.
    function listen() {
        if (_listening) { return; }
        _listening = true;
        Focus.onFocus(function (node) {
            if (!_k || _k.panel.contains(node)) { return; }
            var leave = _k.o.onLeave;
            close();
            if (leave) { leave(node); }
        });
    }

    function changed() {
        _k.o.field.value = _k.text.value;
        if (_k.o.onChange) { _k.o.onChange(_k.text.value); }
    }
    function type(s) { _k.text.insert(s); changed(); }
    function submit() {
        var k = _k, q = k.text.query();
        Focus.setFocus(k.o.field);   // (closes the panel; results arriving take focus from the field)
        if (k.o.onSubmit) { k.o.onSubmit(q); }
    }

    function key(label, cls, fn) {
        var n = U.el('div', 'osk-key focusable' + (cls ? ' ' + cls : ''), label);
        n.__onselect = fn;
        return n;
    }

    // Draw the keys of the page shown; focus goes to `want` (a function picking a key from the
    // new rows/side), else the first key.
    function draw(want) {
        var k = _k, panel = k.panel;
        U.clear(panel);
        var main = U.el('div', 'osk-main'), side = U.el('div', 'osk-side');
        var def = OSKLayouts.get(k.page);
        k.rows = [];
        for (var r = 0; r < 3; r++) {
            var row = U.el('div', 'osk-row'), list = [];
            row.style.paddingLeft = Math.round(((def.offsets && def.offsets[r]) || 0) * KEY_STEP) + 'px';
            OSKLayouts.keys(k.page, r).forEach(function (ch) {
                var n = key(ch, '', function () { type(OSKLayouts.typed(k.page, ch)); });
                row.appendChild(n); list.push(n);
            });
            main.appendChild(row); k.rows.push(list);
        }
        // the bottom row: Space (drawn as a space bar: no words to translate), Clear
        var last = U.el('div', 'osk-row');
        var space = key('', 'osk-wide osk-space', function () { k.text.space(); changed(); });
        space.appendChild(U.el('span', 'osk-space-bar'));
        var clear = key(U.t('Clear'), 'osk-wide osk-fn', function () { k.text.clear(); changed(); });
        last.appendChild(space); last.appendChild(clear);
        main.appendChild(last); k.rows.push([space, clear]);
        // the right column: erase, digits ⇄ letters, the next language, Search
        var letters = OSKLayouts.get(k.layout);
        var sideKeys = [
            key('←', 'osk-fn osk-erase', function () { k.text.backspace(); changed(); }),
            key(k.page === 'sym' ? (letters.abc || letters.label) : OSKLayouts.get('sym').label, 'osk-fn osk-page', function () {
                k.page = k.page === 'sym' ? k.layout : 'sym';
                draw(function () { return k.side[1]; });
            }),
            key(OSKLayouts.get(OSKLayouts.next(k.layout)).label, 'osk-fn osk-lang', function () {
                k.layout = OSKLayouts.next(k.layout);
                k.page = k.layout;
                U.store.set(STORE_KEY, k.layout);
                draw(function () { return k.side[2]; });
            }),
            key(U.t('Search'), 'osk-fn osk-go', submit)
        ];
        sideKeys.forEach(function (n) { var row = U.el('div', 'osk-row'); row.appendChild(n); side.appendChild(row); });
        k.side = sideKeys;
        panel.appendChild(main); panel.appendChild(side);
        hooks(k);
        Focus.setFocus((want && want()) || k.rows[0][0]);
    }

    // The key in `list` nearest across to `from` (by their middles).
    function nearest(list, from) {
        var r = from.getBoundingClientRect(), x = r.left + r.width / 2, best = null, bd = Infinity;
        for (var i = 0; i < list.length; i++) {
            var b = list[i].getBoundingClientRect(), d = Math.abs(b.left + b.width / 2 - x);
            if (d < bd) { bd = d; best = list[i]; }
        }
        return best;
    }

    // Where each arrow goes from each key: a row (with its right-column key at the end) goes
    // round; UP from the top row to the field, DOWN from the bottom one to o.down() (or stays).
    function hooks(k) {
        k.rows.forEach(function (keys, r) {
            var seq = keys.concat([k.side[r]]);
            seq.forEach(function (n, i) {
                var inSide = i === seq.length - 1;
                n.__goLEFT = function () { return seq[(i - 1 + seq.length) % seq.length]; };
                n.__goRIGHT = function () { return seq[(i + 1) % seq.length]; };
                n.__goUP = function () {
                    if (r === 0) { return k.o.field; }
                    return inSide ? k.side[r - 1] : nearest(k.rows[r - 1], n);
                };
                n.__goDOWN = function () {
                    if (r === k.rows.length - 1) { return (k.o.down && k.o.down()) || false; }
                    return inSide ? k.side[r + 1] : nearest(k.rows[r + 1], n);
                };
            });
        });
    }

    return { open: open, close: close, isOpen: isOpen, back: back, digit: digit };
})();
