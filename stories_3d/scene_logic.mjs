export function turnAt(timeline, time) {
  return timeline.turns.find(turn => time >= turn.start && time < turn.end) ?? null;
}

export function shownTurnAt(timeline, time) {
  const active = turnAt(timeline, time);
  if (active) return active;
  for (let i = timeline.turns.length - 1; i >= 0; i--) {
    if (time >= timeline.turns[i].start) return timeline.turns[i];
  }
  return timeline.turns[0] ?? null;
}

export function activeWordIndex(turn, time) {
  if (!turn || !Array.isArray(turn.words) || !turn.words.length) return -1;
  const local = time - turn.start;
  if (local < 0 || local > turn.end - turn.start + 0.05) return -1;
  for (let i = 0; i < turn.words.length; i++) {
    const w = turn.words[i];
    const nextStart = i + 1 < turn.words.length ? turn.words[i + 1].start : w.end + 0.08;
    if (local >= w.start && local < Math.max(w.end, nextStart)) return i;
  }
  if (local >= turn.words[turn.words.length - 1].start && local <= turn.words[turn.words.length - 1].end + 0.08) {
    return turn.words.length - 1;
  }
  return -1;
}

export function mouthAt(turn, time, fps = 24) {
  if (!turn || !Array.isArray(turn.mouth_envelope) || !turn.mouth_envelope.length) return 0;
  const local = time - turn.start;
  if (local < 0) return 0;
  const idx = Math.floor(local * fps);
  if (idx < 0 || idx >= turn.mouth_envelope.length) return 0;
  return Math.max(0, Math.min(1, turn.mouth_envelope[idx]));
}

export function gestureAt(turn, time, fps = 24) {
  if (!turn) return 0;
  const env = turn.gesture_envelope ?? turn.mouth_envelope;
  if (!Array.isArray(env) || !env.length) return 0;
  const local = time - turn.start;
  if (local < 0) return 0;
  const exact = local * fps;
  const i0 = Math.floor(exact);
  if (i0 < 0 || i0 >= env.length) return 0;
  const i1 = Math.min(env.length - 1, i0 + 1);
  const frac = exact - i0;
  const val = env[i0] * (1 - frac) + env[i1] * frac;
  return Math.max(0, Math.min(1, val));
}

export function blinkAt(time, offset = 0) {
  const cycle = (time + offset * 1.37) % 4.1;
  if (cycle > 3.92) {
    const p = (cycle - 3.92) / 0.18;
    return Math.max(0.12, Math.abs(Math.cos(p * Math.PI)));
  }
  return 1;
}

export function barrierProgressAt(timeline, time) {
  const openTurn = timeline.turns.find(t => t.scene === 'border_open');
  if (!openTurn) return 0;
  const triggerStart = openTurn.start + 1.35;
  const triggerDuration = 2.1;
  if (time <= triggerStart) return 0;
  if (time >= triggerStart + triggerDuration) return 1;
  const x = (time - triggerStart) / triggerDuration;
  return x * x * (3 - 2 * x);
}

export const MIN_VOCAB_HOLD_SECONDS = 4.6;
export const MIN_CALLOUT_SWITCH_SECONDS = 3.2;

export const SAFE_ZONE = {
  // Normalized margins for 9:16 portrait (576x1024 -> 1080x1920)
  // Top >= 14% (Instagram Reels 14%, TikTok 12.5%)
  // Bottom >= 29.7% (y <= 720 on 1024px)
  // Left >= 6.6% (x >= 38 on 576px)
  // Right >= 11.1% above y=440, and >= 18.7% (x <= 468 on 576px) below y=440 to clear TikTok/Reels action rail
  topPx: 144,
  bottomMaxY: 724,
  leftPx: 38,
  upperRightMaxX: 520,
  lowerRightMaxX: 468,
  actionRailSplitY: 440,
};

export const BOOK_STRIP_ZONE = {
  // Persistent compact book/Amazon ribbon placed cleanly below lower-third panels
  // (y = 732..808 on 1024px = 1372..1515 on 1920px), clearing right action rail & bottom platform UI
  minY: 728,
  maxY: 814,
  leftPx: 38,
  rightMaxX: 468,
};

export function activeVocabCalloutAt(timeline, time) {
  let vocabSectionStart = Infinity;
  const scheduled = [];

  for (const turn of timeline.turns) {
    if ((turn.section === 'vocab' || turn.section === 'cta' || turn.section === 'book_promo') && turn.start < vocabSectionStart) {
      vocabSectionStart = turn.start;
    }
    const events = turn.vocab_events ?? (turn.highlight_vocab
      ? [{
          id: turn.highlight_vocab,
          term: turn.vocab_term,
          level: 'B1+',
          meaning_de: turn.vocab_meaning_de,
          trigger_time: turn.vocab_trigger_time ?? turn.start,
        }]
      : []);
    for (const ev of events) {
      scheduled.push({
        ...ev,
        rawTrig: ev.trigger_time ?? turn.start,
        turnEnd: turn.end,
        section: turn.section,
      });
    }
  }

  if (!scheduled.length) return null;
  scheduled.sort((a, b) => a.rawTrig - b.rawTrig);

  // Guarantee every Merkwort stays readable for at least MIN_CALLOUT_SWITCH_SECONDS (3.2s)
  // even when two target words occur close together in the same sentence.
  for (let i = 0; i < scheduled.length; i++) {
    const prev = i > 0 ? scheduled[i - 1] : null;
    const minStart = prev ? prev.effStart + MIN_CALLOUT_SWITCH_SECONDS : -Infinity;
    scheduled[i].effStart = Math.max(scheduled[i].rawTrig, minStart);
  }

  let activeIdx = -1;
  for (let i = 0; i < scheduled.length; i++) {
    if (scheduled[i].effStart - 0.06 <= time) {
      activeIdx = i;
    }
  }
  if (activeIdx < 0) return null;

  const latest = scheduled[activeIdx];
  const nextStart = activeIdx + 1 < scheduled.length ? scheduled[activeIdx + 1].effStart : Infinity;
  const naturalEnd = Math.max(latest.effStart + MIN_VOCAB_HOLD_SECONDS, latest.turnEnd + 0.85);
  const hardCap = Math.min(nextStart - 0.08, vocabSectionStart - 0.12);
  if (time <= Math.min(naturalEnd, hardCap)) {
    return latest;
  }
  return null;
}

export function isVocabCalloutVisible(turnOrTimeline, time) {
  if (turnOrTimeline && Array.isArray(turnOrTimeline.turns)) {
    return Boolean(activeVocabCalloutAt(turnOrTimeline, time));
  }
  const turn = turnOrTimeline;
  if (!turn || turn.section === 'vocab') return false;
  const events = turn.vocab_events ?? (turn.highlight_vocab
    ? [{trigger_time: turn.vocab_trigger_time ?? turn.start}]
    : []);
  if (!events.length) return false;
  const trigger = events[0].trigger_time ?? turn.start;
  return time >= trigger - 0.06 && time <= Math.max(trigger + MIN_VOCAB_HOLD_SECONDS, turn.end + 0.6);
}
