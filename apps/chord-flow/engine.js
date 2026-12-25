// Chord Flow engine: reads chord names and picks the smoothest right-hand voicings.
// No screen code in here, so it can be tested on its own with Node.
(function (root) {
  'use strict';
  const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
  const LETTER_PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const FLAT = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];
  const SHARP = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
  const mod = n => ((n % 12) + 12) % 12;
  const pcOf = name => mod(LETTER_PC[name[0]] + (name[1] === '♯' ? 1 : name[1] === '♭' ? -1 : 0));

  // Name a chord tone from its degree, so the 3rd of D♭ is F and the 7th of C7 is B♭ (not A♯).
  function spell(rootName, degree, semi) {
    const letter = LETTERS[(LETTERS.indexOf(rootName[0]) + degree - 1) % 7];
    const pc = mod(pcOf(rootName) + semi);
    const acc = mod(pc - LETTER_PC[letter] + 6) - 6;
    if (acc === 0) return letter;
    if (acc === 1) return letter + '♯';
    if (acc === -1) return letter + '♭';
    return FLAT[pc]; // avoid double sharps and double flats
  }

  /* ---------- reading chord names ---------- */

  function parseQuality(q) {
    let s = q.replace(/[(),\s]/g, '').replace(/♯/g, '#').replace(/♭/g, 'b')
      .replace(/[Δ△^](?!\d)/g, 'maj7').replace(/[Δ△^]/g, 'maj')
      .replace(/[øØ]7?/g, 'm7b5').replace(/[°º]/g, 'dim').replace(/^o/, 'dim')
      .replace(/M(?![a-zA-Z])/g, 'maj').toLowerCase()
      .replace(/^-/, 'm').replace(/^mi(n(or)?)?/, 'm').replace(/^major/, 'maj')
      .replace(/ma(?!j)/g, 'maj').replace(/^dom/, '')
      .replace(/^\+/, 'aug').replace(/\+/g, '#').replace(/-(?=5|9)/g, 'b');
    const t = { 1: 0, 3: 4, 5: 7 };
    let maj7 = false, dim = false, first = true;
    while (s) {
      let m;
      if ((m = /^maj(?=7|9|11|13)/.exec(s))) maj7 = true;
      else if ((m = /^maj/.exec(s)) && first) { /* plain major */ }
      else if (first && (m = /^m/.exec(s))) t[3] = 3;
      else if (first && (m = /^dim/.exec(s))) { t[3] = 3; t[5] = 6; dim = true; }
      else if ((m = /^aug/.exec(s))) t[5] = 8;
      else if ((m = /^sus([24]?)/.exec(s))) {
        delete t[3];
        if (m[1] === '2') t[2] = 2; else t[4] = 5;
      } else if ((m = /^alt/.exec(s))) {
        delete t[5]; t[7] = 10; t[9] = 15; t[13] = 20;
      } else if ((m = /^add([b#]?)(2|4|6|9|11|13)/.exec(s))) {
        const d = { 2: 9, 4: 11, 6: 6, 9: 9, 11: 11, 13: 13 }[m[2]];
        t[d] = { 6: 9, 9: 14, 11: 17, 13: 21 }[d] + (m[1] === 'b' ? -1 : m[1] === '#' ? 1 : 0);
      } else if ((m = /^(?:no|omit)([135])/.exec(s))) delete t[m[1]];
      else if ((m = /^([b#])(5|6|9|11|13)/.exec(s))) {
        const d = m[2] === '6' ? 13 : +m[2];
        t[d] = { 5: 7, 9: 14, 11: 17, 13: 21 }[d] + (m[1] === 'b' ? -1 : 1);
      } else if ((m = /^6\/?9/.exec(s))) { t[6] = 9; t[9] = 14; }
      else if ((m = /^(13|11|9|7|6|5|4|2)/.exec(s))) {
        const n = +m[1];
        if (n >= 7) t[7] = maj7 ? 11 : dim ? 9 : 10;
        if (n >= 9 && t[9] === undefined) t[9] = 14;
        if (n === 11) { t[11] = 17; if (t[3] === 4) delete t[3]; } // 11 clashes with a major 3rd
        if (n === 13) t[13] = 21;
        if (n === 6) t[6] = 9;
        if (n === 5) delete t[3];
        if (n === 4) { delete t[3]; t[4] = 5; }
        if (n === 2) t[9] = 14;
      } else return null;
      s = s.slice(m[0].length);
      first = false;
    }
    return t;
  }

  function parseChord(token) {
    const m = /^([A-Ga-g])([#♯b♭]?)(.*)$/.exec(token.trim());
    if (!m) return null;
    const norm = (l, a) => l.toUpperCase() + (a ? (/[#♯]/.test(a) ? '♯' : '♭') : '');
    let quality = m[3], bass = null;
    const b = /\/([A-Ga-g])([#♯b♭]?)$/.exec(quality);
    if (b) { bass = norm(b[1], b[2]); quality = quality.slice(0, b.index); }
    const tones = parseQuality(quality);
    if (!tones) return null;
    return { root: norm(m[1], m[2]), quality, bass, tones };
  }

  function parseSequence(text) {
    const chords = [], errors = [];
    text = text.replace(/\([^)]*\)/g, m => m.replace(/[\s,]/g, '')).replace(/[–—→>|;\n\r\t]/g, ' ').replace(/,\s|,(?=[A-G])/g, ' ')
      .replace(/([A-Ga-g][#♯b♭]?)\s+(?=(maj|min|dim|aug|sus|add)\d*)/g, '$1');
    for (const raw of text.split(/\s+/)) {
      if (!raw || /^[-:./x\d]+$/.test(raw)) continue; // loose dashes, repeat signs, counts
      if (raw === '%') { if (chords.length) chords.push({ ...chords[chords.length - 1] }); continue; }
      const c = parseChord(raw);
      if (c) { chords.push(c); continue; }
      const parts = raw.split('-').map(parseChord); // "C-F-G"
      if (parts.length > 1 && parts.every(Boolean)) chords.push(...parts);
      else errors.push(raw);
    }
    return { chords, errors };
  }

  const pretty = q => q.replace(/#/g, '♯').replace(/b(?=\d)/g, '♭');
  const chordName = c => c.root + pretty(c.quality) + (c.bass ? '/' + c.bass : '');

  // Move every chord by a number of half steps and pick sharps or flats, whichever reads easier.
  function transpose(chords, by) {
    if (!mod(by)) return chords;
    const build = names => chords.map(c => ({
      ...c, root: names[mod(pcOf(c.root) + by)],
      bass: c.bass && names[mod(pcOf(c.bass) + by)]
    }));
    const cost = list => list.reduce((sum, c) => sum + Object.entries(c.tones).reduce((s, [d, semi]) => {
      const n = spell(c.root, +d, semi);
      return s + (n.length > 1 ? 1 : 0) + (/^(C♭|F♭|E♯|B♯)$/.test(n) ? 2 : 0);
    }, 0), 0);
    const f = build(FLAT), s = build(SHARP);
    return cost(s) < cost(f) ? s : f;
  }

  /* ---------- which notes go in the right hand ---------- */

  function rightHandTones(chord, next, style, leftHandOn) {
    const t = { ...chord.tones };
    const has = d => t[d] !== undefined;
    if (style === 'rootless' && (has(7) || has(6)) && t[3] !== undefined && !chord.bass) {
      const plain = Object.keys(t).every(d => +d <= 7) && t[5] === 7;
      const dominant = t[3] === 4 && t[7] === 10;
      if (plain) {
        if (dominant) {
          // Going to a minor chord a 4th up, the darker ♭9 and ♭13 lead there more naturally.
          const toMinor = next && mod(pcOf(next.root) - pcOf(chord.root)) === 5 && next.tones[3] === 3;
          delete t[5]; t[9] = toMinor ? 13 : 14; t[13] = toMinor ? 20 : 21;
        } else t[9] = 14;
        delete t[1];
      }
    }
    // More than four notes is too many for one hand. The left hand has the root, so that goes first.
    const drop = (leftHandOn || style === 'rootless') && !chord.bass ? [1, 5, 9, 11] : [5, 1, 9, 11];
    for (const d of drop) {
      if (Object.keys(t).length <= 4) break;
      if (d === 5 && t[5] !== 7) continue; // an altered 5th is there for a reason
      if ((d === 9 && t[9] !== 14) || (d === 11 && t[11] !== 17)) continue;
      delete t[d];
    }
    return Object.entries(t).map(([d, semi]) => ({
      degree: +d, pc: mod(pcOf(chord.root) + semi), name: spell(chord.root, +d, semi)
    }));
  }

  function leftHand(chord, mode) {
    if (mode === 'off') return [];
    const rootPc = pcOf(chord.bass || chord.root);
    const low = mode === 'root' ? 41 : 36; // start on F2, or C2 when more notes go on top
    const midi = low + mod(rootPc - low);
    const out = [{ midi, name: chord.bass || chord.root }];
    if (chord.bass) return out;
    const t = chord.tones;
    const d = mode === 'shell' ? (t[7] !== undefined ? 7 : t[6] !== undefined ? 6 : 5) : mode === 'fifth' ? 5 : 0;
    if (d && t[d] !== undefined) out.push({ midi: midi + t[d], name: spell(chord.root, d, t[d]) });
    return out;
  }

  /* ---------- finding the smoothest path ---------- */

  const LOW = 55, HIGH = 79; // right hand stays between G3 and G5

  function voicings(tones, lh) {
    const floor = lh.length ? Math.max(LOW, lh[lh.length - 1].midi + 1) : LOW;
    const out = [];
    for (let low = floor; low <= HIGH; low++) {
      const bottom = tones.find(t => t.pc === mod(low));
      if (!bottom) continue;
      const notes = tones.map(t => ({ ...t, midi: low + mod(t.pc - low) })).sort((a, b) => a.midi - b.midi);
      if (notes[notes.length - 1].midi <= HIGH) out.push({ notes, bottom: bottom.degree });
    }
    return out;
  }

  // How good a voicing sounds on its own: not muddy, not harsh, in a comfortable place.
  function staticCost(v, style) {
    const m = v.notes.map(n => n.midi);
    let c = 0.5 * Math.max(0, Math.abs(m.reduce((a, b) => a + b, 0) / m.length - 65.5) - 3);
    for (let i = 1; i < m.length; i++) {
      const gap = m[i] - m[i - 1];
      if (gap <= 2 && m[i - 1] < 57) c += 1.5;
      if (gap === 1 && i === m.length - 1) c += 2.5; // half step under the melody note
    }
    if (style === 'rootless' && !v.notes.some(n => n.degree === 1) && v.bottom !== 3 && v.bottom !== 7) c += 2;
    return c;
  }

  // Pair up the notes of two chords so the fingers travel as little as possible.
  function movement(a, b) {
    const flip = a.length > b.length;
    const S = flip ? b : a, L = flip ? a : b;
    let best = { cost: Infinity };
    (function walk(i, from, cost, pairs) {
      if (cost >= best.cost) return;
      if (i === S.length) {
        const used = new Set(pairs.map(p => p[1]));
        let extra = 0;
        L.forEach((x, k) => {
          if (!used.has(k)) extra += 0.5 + 0.5 * Math.min(...S.map(y => Math.abs(y.midi - x.midi)));
        });
        if (cost + extra < best.cost) best = { cost: cost + extra, travel: cost, pairs };
        return;
      }
      for (let k = from; k <= L.length - (S.length - i); k++)
        walk(i + 1, k + 1, cost + Math.abs(S[i].midi - L[k].midi), pairs.concat([[i, k]]));
    })(0, 0, 0, []);
    return {
      cost: best.cost, travel: best.travel,
      pairs: best.pairs.map(([s, l]) => (flip ? [L[l], S[s]] : [S[s], L[l]]))
    };
  }

  function stepCost(a, b, lhA, lhB) {
    const topA = a.notes[a.notes.length - 1].midi, topB = b.notes[b.notes.length - 1].midi;
    let c = movement(a.notes, b.notes).cost;
    c += 0.5 * Math.max(0, Math.abs(topB - topA) - 2);                       // calm melody on top
    c += 0.3 * Math.max(0, Math.abs(b.notes[0].midi - a.notes[0].midi) - 2); // calm thumb
    if (lhA.length && lhB.length) {
      const move = lhB[0].midi - lhA[0].midi, gap = mod(topB - lhB[0].midi);
      if (move && Math.sign(move) === Math.sign(topB - topA) && (gap === 0 || gap === 7) &&
          gap === mod(topA - lhA[0].midi)) c += 0.75;                        // hollow parallel octaves or 5ths
    }
    return c;
  }

  // Looks at the whole progression at once, not chord by chord, and returns the cheapest path.
  function bestPath(cands, first, step, loop) {
    const n = cands.length;
    const run = start => {
      let cost = cands[0].map((v, i) => (start === null || start === i ? first(0, v) : Infinity));
      const back = [];
      for (let i = 1; i < n; i++) {
        const nextCost = [], from = [];
        cands[i].forEach((v, k) => {
          let bc = Infinity, bi = 0;
          cands[i - 1].forEach((u, j) => {
            if (cost[j] === Infinity) return;
            const c = cost[j] + step(i, u, v);
            if (c < bc) { bc = c; bi = j; }
          });
          nextCost[k] = bc + first(i, v); from[k] = bi;
        });
        back.push(from); cost = nextCost;
      }
      if (start !== null) cost = cost.map((c, j) => c + step(0, cands[n - 1][j], cands[0][start]));
      let k = cost.indexOf(Math.min(...cost));
      const total = cost[k], path = [k];
      for (let i = back.length - 1; i >= 0; i--) path.unshift((k = back[i][k]));
      return { total, path: path.map((p, i) => cands[i][p]) };
    };
    if (!loop || n < 2) return run(null);
    return cands[0].map((_, i) => run(i)).reduce((a, b) => (b.total < a.total ? b : a));
  }

  /* ---------- fingering ---------- */

  const REACH = [0, 0, 3, 5, 6.5, 8.5]; // comfortable distance of each finger from the thumb, in half steps
  const FINGER_SETS = { 1: [[1]], 2: [], 3: [], 4: [] };
  for (let mask = 1; mask < 32; mask++) {
    const f = [1, 2, 3, 4, 5].filter(x => mask & (1 << (x - 1)));
    if (f.length > 1 && f.length < 5) FINGER_SETS[f.length].push(f);
  }
  function fingerCost(notes, f) {
    let c = f[0] === 1 ? 0 : 3;
    if (f[f.length - 1] !== 5 && notes.length > 2) c += 1.5;
    for (let i = 1; i < f.length; i++)
      c += Math.abs(notes[i].midi - notes[i - 1].midi - (REACH[f[i]] - REACH[f[i - 1]]));
    if (f.length === 3 && f[1] !== 3) c += 0.8;
    return c;
  }
  function addFingering(path) {
    const cands = path.map(v => FINGER_SETS[v.notes.length].map(f => ({ v, f })));
    bestPath(cands, (_, s) => fingerCost(s.v.notes, s.f), (_, a, b) => {
      let c = 0;
      a.v.notes.forEach((n, i) => {
        const k = b.v.notes.findIndex(x => x.midi === n.midi);
        if (k >= 0 && a.f[i] !== b.f[k]) c += 1.5; // held note should keep its finger
      });
      return c;
    }, false).path.forEach((s, i) => { path[i] = { ...s.v, fingers: s.f }; });
    return path;
  }

  function solve(chords, opts) {
    const { style = 'full', left = 'root', loop = false, locks = {} } = opts || {};
    if (!chords.length) return { steps: [], travel: 0, plainTravel: 0 };
    const lhs = chords.map(c => leftHand(c, left));
    const all = chords.map((c, i) => {
      const next = chords[i + 1] || (loop ? chords[0] : null);
      return voicings(rightHandTones(c, next, style, left !== 'off'), lhs[i]);
    });
    const search = cands => bestPath(cands, (_, v) => staticCost(v, style),
      (i, a, b) => stepCost(a, b, lhs[(i - 1 + chords.length) % chords.length], lhs[i]), loop).path;
    const travelOf = path => {
      let sum = 0;
      for (let i = 1; i < path.length; i++) sum += movement(path[i - 1].notes, path[i].notes).travel;
      if (loop && path.length > 1) sum += movement(path[path.length - 1].notes, path[0].notes).travel;
      return sum;
    };
    const only = (list, bottom) => { const f = list.filter(v => v.bottom === bottom); return f.length ? f : list; };
    const path = addFingering(search(all.map((l, i) => (locks[i] === undefined ? l : only(l, locks[i])))));
    // Comparison: the same notes, but always starting from the chord's lowest basic note.
    const lowest = l => Math.min(...l[0].notes.map(n => n.degree));
    const plain = search(all.map(l => only(l, lowest(l))));
    return {
      travel: travelOf(path), plainTravel: travelOf(plain),
      steps: path.map((v, i) => ({
        chord: chords[i], name: chordName(chords[i]), right: v.notes, left: lhs[i], fingers: v.fingers,
        bottom: v.bottom, label: positionLabel(v), locked: locks[i] !== undefined,
        options: [...new Set(all[i].map(x => x.bottom))].sort((a, b) => a - b).map(d => {
          const w = all[i].find(x => x.bottom === d);
          return { bottom: d, label: positionLabel(w), name: w.notes[0].name };
        }),
        move: i ? movement(path[i - 1].notes, v.notes)
          : loop && path.length > 1 ? movement(path[path.length - 1].notes, v.notes) : null
      }))
    };
  }

  function positionLabel(v) {
    const ds = v.notes.map(n => n.degree).sort((a, b) => a - b);
    if (ds[0] === 1 && ds.length > 2 && ds.every(d => d <= 7))
      return ['Root position', '1st inversion', '2nd inversion', '3rd inversion'][ds.indexOf(v.bottom)];
    return v.notes[0].name + ' at the bottom';
  }

  /* ---------- key and Roman numerals ---------- */

  const SCALE = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10] };
  const NUMERALS = {
    major: ['I', '♭II', 'II', '♭III', 'III', 'IV', '♯IV', 'V', '♭VI', 'VI', '♭VII', 'VII'],
    minor: ['I', '♭II', 'II', 'III', '♯III', 'IV', '♯IV', 'V', 'VI', '♯VI', 'VII', '♯VII']
  };
  const MAJOR_KEYS = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];
  const MINOR_KEYS = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'B♭', 'B'];
  const isDominant = c => c.tones[3] === 4 && c.tones[7] === 10;
  const isMinor = c => c.tones[3] === 3;
  const keyName = k => (k.mode === 'major' ? MAJOR_KEYS : MINOR_KEYS)[k.pc] + ' ' + k.mode;

  // Score all 24 keys: how many chord tones fit, plus the clues a musician uses (cadences, first and last chord).
  function detectKey(chords, loop) {
    let best = null;
    for (const mode of ['major', 'minor']) for (let pc = 0; pc < 12; pc++) {
      let fit = 0, clues = 0;
      const home = c => mod(pcOf(c.root) - pc) === 0 && isMinor(c) === (mode === 'minor') && c.tones[5] !== 6;
      chords.forEach((c, i) => {
        const deg = mod(pcOf(c.root) - pc), tones = Object.values(c.tones);
        const inKey = x => SCALE[mode].includes(x) || (mode === 'minor' && x === 11 && (deg === 7 || deg === 11));
        fit += tones.filter(x => inKey(mod(deg + x))).length / tones.length;
        const next = chords[i + 1] || (loop ? chords[0] : null);
        if (isDominant(c) && deg === 7) clues += next && home(next) ? 0.8 : 0.25;
      });
      // Blues: I7, IV7 and V7 are all dominant chords, so the home chord is a 7 as well.
      const sevenths = chords.filter(isDominant).map(c => mod(pcOf(c.root) - pc));
      if (mode === 'major' && [0, 5, 7].every(d => sevenths.includes(d))) clues += 3;
      const score = 6 * fit / chords.length + Math.min(clues, 3) +
        (home(chords[0]) ? 0.6 : 0) + (home(chords[chords.length - 1]) ? 0.8 : 0) + (mode === 'major' ? 0.05 : 0);
      if (!best || score > best.score) best = { pc, mode, score };
    }
    return { pc: best.pc, mode: best.mode };
  }

  function numeral(chord, next, key) {
    const base = c => {
      const d = mod(pcOf(c.root) - key.pc);
      let n = NUMERALS[key.mode][d];
      // Passing diminished chords read as raised steps, unless they lead down
      const down = next && [1, 2].includes(mod(pcOf(c.root) - pcOf(next.root)));
      if (c === chord && c.tones[3] === 3 && c.tones[5] === 6 && c.tones[7] !== 10 && n[0] === '♭' && !down)
        n = { 1: '♯I', 3: '♯II', 8: '♯V', 10: '♯VI' }[d];
      return isMinor(c) ? n.replace(/[IV]+/, x => x.toLowerCase()) : n;
    };
    const deg = mod(pcOf(chord.root) - key.pc), t = chord.tones;
    let suffix = pretty(chord.quality);
    if (t[3] === 3 && t[5] === 6 && t[7] === 10 && t[9] === undefined) suffix = 'ø7';
    else if (t[3] === 3 && t[5] === 6 && /^(dim|°|º|o)/i.test(suffix)) suffix = suffix.replace(/^(dim|°|º|o)/i, '°');
    else if (isMinor(chord)) suffix = suffix.replace(/^(minor|min|mi|m(?!aj)|-)/i, '');
    if (chord.bass) suffix += '/' + chord.bass;
    // A dominant borrowed to lead into another chord of the key, such as A7 to Dm7 in C: V7/ii
    if (isDominant(chord) && deg !== 7 && next && mod(pcOf(next.root) - pcOf(chord.root)) === 5 &&
        !SCALE[key.mode].includes(mod(deg + 4)) && SCALE[key.mode].includes(mod(deg + 5)) && !chord.bass)
      return 'V' + suffix + '/' + base(next);
    return base(chord) + suffix;
  }

  const api = { detectKey, numeral, keyName, parseChord, parseSequence, transpose, chordName, solve, movement, staticCost, stepCost, voicings, rightHandTones, leftHand, bestPath, spell };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ChordEngine = api;
})(this);
