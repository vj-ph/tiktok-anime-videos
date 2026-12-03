import test from 'node:test';
import assert from 'node:assert/strict';
import {
  turnAt,
  shownTurnAt,
  activeWordIndex,
  mouthAt,
  blinkAt,
  barrierProgressAt,
  activeVocabCalloutAt,
  isVocabCalloutVisible,
  MIN_VOCAB_HOLD_SECONDS,
  BOOK_STRIP_ZONE,
  SAFE_ZONE,
} from './scene_logic.mjs';

const sampleTimeline = {
  fps: 24,
  duration: 20,
  turns: [
    {
      id: 't1',
      section: 'story',
      scene: 'living_closeup',
      start: 0.5,
      end: 3.5,
      vocab_events: [
        {
          id: 'unverzueglich',
          term: 'unverzüglich',
          level: 'B2',
          meaning_de: 'sofort, ohne Wartezeit',
          meaning_en: 'immediately',
          trigger_time: 2.2,
        },
      ],
      mouth_envelope: [0.1, 0.5, 0.9, 0.3],
      words: [
        {word: 'Ab', start: 0.0, end: 0.5},
        {word: 'sofort,', start: 0.5, end: 1.5},
        {word: 'unverzüglich!', start: 1.7, end: 2.8, highlight: true},
      ],
    },
    {
      id: 't2',
      section: 'story',
      scene: 'border_open',
      start: 4.5,
      end: 8.5,
      vocab_events: [
        {
          id: 'schlagbaum',
          term: 'der Schlagbaum',
          level: 'B2',
          meaning_de: 'rot-weißer Balken',
          meaning_en: 'border barrier',
          trigger_time: 7.4,
        },
      ],
      mouth_envelope: [0.2, 0.8],
      words: [{word: 'Auf!', start: 0.0, end: 0.8}],
    },
    {
      id: 't3',
      section: 'history',
      scene: 'history_overview',
      start: 9.5,
      end: 13.5,
      vocab_events: [
        {
          id: 'friedliche_revolution',
          term: 'die Friedliche Revolution',
          level: 'B2',
          meaning_de: 'gewaltfreier Protest',
          meaning_en: 'Peaceful Revolution',
          trigger_time: 12.1,
        },
      ],
      mouth_envelope: [0.3],
      words: [{word: '1989', start: 0.0, end: 0.8}],
    },
    {
      id: 't4',
      section: 'vocab',
      scene: 'vocab_card',
      slide_index: 0,
      start: 16.0,
      end: 19.5,
      mouth_envelope: [0.4],
      words: [{word: '1:', start: 0.0, end: 0.9}],
    },
  ],
};

test('turnAt and shownTurnAt hold previous turn across pauses', () => {
  assert.equal(turnAt(sampleTimeline, 0.2), null);
  assert.equal(shownTurnAt(sampleTimeline, 0.2)?.id, 't1');
  assert.equal(turnAt(sampleTimeline, 1.0)?.id, 't1');
  assert.equal(turnAt(sampleTimeline, 3.7), null);
  assert.equal(shownTurnAt(sampleTimeline, 3.7)?.id, 't1');
  assert.equal(shownTurnAt(sampleTimeline, 10.0)?.id, 't3');
  assert.equal(shownTurnAt(sampleTimeline, 16.5)?.id, 't4');
});

test('activeWordIndex tracks aligned display word intervals accurately', () => {
  const t1 = sampleTimeline.turns[0];
  assert.equal(activeWordIndex(t1, 0.6), 0);
  assert.equal(activeWordIndex(t1, 1.4), 1);
  assert.equal(activeWordIndex(t1, 2.5), 2);
});

test('barrierProgressAt transitions smoothly from 0 to 1 during border_open', () => {
  assert.equal(barrierProgressAt(sampleTimeline, 5.0), 0);
  const mid = barrierProgressAt(sampleTimeline, 6.9);
  assert.ok(mid > 0.2 && mid < 0.8, `Expected mid barrier progress, got ${mid}`);
  assert.equal(barrierProgressAt(sampleTimeline, 8.5), 1);
});

test('activeVocabCalloutAt holds Merkwort for at least MIN_VOCAB_HOLD_SECONDS or until next Merkwort', () => {
  assert.ok(MIN_VOCAB_HOLD_SECONDS >= 4.5);
  assert.equal(activeVocabCalloutAt(sampleTimeline, 1.5), null);
  // Triggered at 2.2s, stays visible well past turn t1 end (3.5s) into t2 until 2.2 + 4.6 = 6.8s!
  assert.equal(activeVocabCalloutAt(sampleTimeline, 2.3)?.id, 'unverzueglich');
  assert.equal(activeVocabCalloutAt(sampleTimeline, 4.2)?.id, 'unverzueglich');
  assert.equal(activeVocabCalloutAt(sampleTimeline, 6.5)?.id, 'unverzueglich');
  // Switches cleanly to schlagbaum at 7.4s
  assert.equal(activeVocabCalloutAt(sampleTimeline, 7.5)?.id, 'schlagbaum');
  // Hidden once vocab section begins at 16.0s
  assert.equal(isVocabCalloutVisible(sampleTimeline, 16.2), false);
});

test('activeVocabCalloutAt guarantees minimum readable hold for back-to-back Merkwörter', () => {
  const closeTimeline = {
    turns: [
      {
        id: 't_close',
        section: 'story',
        start: 8.0,
        end: 14.0,
        vocab_events: [
          {id: 'luftbruecke', term: 'die Luftbrücke', trigger_time: 11.0},
          {id: 'alliierten', term: 'die Alliierten', trigger_time: 12.1},
        ],
      },
      {id: 't_vocab', section: 'vocab', start: 25.0, end: 30.0},
    ],
  };
  // luftbruecke stays visible for at least 3.2s (11.0 -> 14.2) despite alliierten being spoken at 12.1s
  assert.equal(activeVocabCalloutAt(closeTimeline, 11.2)?.id, 'luftbruecke');
  assert.equal(activeVocabCalloutAt(closeTimeline, 13.8)?.id, 'luftbruecke');
  // alliierten then takes over cleanly at 14.2s and holds for >= 4.6s
  assert.equal(activeVocabCalloutAt(closeTimeline, 14.4)?.id, 'alliierten');
  assert.equal(activeVocabCalloutAt(closeTimeline, 18.4)?.id, 'alliierten');
});

test('BOOK_STRIP_ZONE sits cleanly below SAFE_ZONE without overlapping right rail', () => {
  assert.ok(BOOK_STRIP_ZONE.minY > SAFE_ZONE.bottomMaxY);
  assert.ok(BOOK_STRIP_ZONE.rightMaxX <= SAFE_ZONE.lowerRightMaxX);
  assert.ok(BOOK_STRIP_ZONE.leftPx >= SAFE_ZONE.leftPx);
});

test('mouthAt and blinkAt stay bounded', () => {
  const t1 = sampleTimeline.turns[0];
  assert.equal(mouthAt(t1, 0.5 + 2 / 24, 24), 0.9);
  assert.equal(mouthAt(t1, 18.0, 24), 0);
  for (let t = 0; t < 5; t += 0.05) {
    const b = blinkAt(t, 0.4);
    assert.ok(b >= 0.12 && b <= 1.0);
  }
});
