/* On-screen keyboard, part 2 of 3 — the layouts, as data. Global namespace: OSKLayouts
   A layout: { label (its key's name, shown on the key that switches to it), abc (a letter
   layout's name on the key back from the digits page), rows (strings, a
   character a key; up to 12 a row), offsets (each row's indent, in key widths, as on a real
   keyboard), insert (optional: a key's character -> what it types) }. Another language is
   another add(). The letter layouts take turns on the language key; 'sym' is the digits and
   symbols page, reached from any of them. */
var OSKLayouts = (function () {
    'use strict';

    var L = {}, ORDER = [];

    function add(id, def) {
        L[id] = def;
        if (!def.symbols && ORDER.indexOf(id) === -1) { ORDER.push(id); }
    }
    function get(id) { return L[id] || null; }
    // The letter layout after `id` on the language key (back to the first after the last).
    function next(id) { var i = ORDER.indexOf(id); return ORDER[(i + 1) % ORDER.length]; }
    function letters() { return ORDER.slice(); }
    // A key's characters: one a key (every character here is a single UTF-16 unit).
    function keys(id, row) { var d = L[id]; return d && d.rows[row] ? d.rows[row].split('') : []; }
    // What a key types: lower case (searches ignore case), or the layout's own choice.
    function typed(id, ch) {
        var d = L[id];
        if (d && d.insert && d.insert[ch] !== undefined) { return d.insert[ch]; }
        return d && d.symbols ? ch : ch.toLowerCase();
    }

    // Ukrainian ЙЦУКЕН (Ґ at the end of the middle row). Its apostrophe key shows ʼ and types
    // the plain ' that titles and addons' searches use.
    add('uk', { label: 'UA', abc: 'АБВ', rows: ['ЙЦУКЕНГШЩЗХЇ', 'ФІВАПРОЛДЖЄҐ', 'ЯЧСМИТЬБЮʼ'], offsets: [0, 0.25, 0.75],
        insert: { 'ʼ': '\'' } });
    add('en', { label: 'EN', abc: 'ABC', rows: ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM\'-'], offsets: [0, 0.25, 0.75] });
    add('sym', { label: '&123', symbols: true, rows: ['1234567890', '-\':!?&().,', '#+/"@%'], offsets: [0, 0.25, 0.75] });

    return { add: add, get: get, next: next, letters: letters, keys: keys, typed: typed };
})();
