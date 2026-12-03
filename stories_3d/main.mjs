import {createWorld} from './world.mjs';
import {createLuftbrueckeWorld} from './world_luftbruecke.mjs';
import {
  turnAt,
  shownTurnAt,
  activeWordIndex,
  activeVocabCalloutAt,
} from './scene_logic.mjs';

const params = new URLSearchParams(location.search);
const build = params.get('build') ?? 'berlin_1989_preview_r4';
if (!/^[\w-]+$/.test(build)) throw new Error('Invalid build name');
const coverMode = params.has('cover');
document.body.classList.toggle('capture', params.has('capture') || coverMode);
document.body.classList.toggle('cover-mode', coverMode);

const response = await fetch(`builds/${build}/timeline.json`);
if (!response.ok) throw new Error(`Missing timeline.json for build ${build}`);
const timeline = await response.json();
const vocabById = Object.fromEntries((timeline.vocabulary ?? []).map(v => [v.id, v]));

const world = timeline.world === 'berlin_1948_luftbruecke'
  ? createLuftbrueckeWorld(document.querySelector('#scene'))
  : createWorld(document.querySelector('#scene'));
const sceneFade = document.querySelector('#scene-fade');

const hudCard = document.querySelector('#hud-card');
const hudMeta = document.querySelector('#hud-meta');
const hudTitle = document.querySelector('#hud-title');

const vocabCallout = document.querySelector('#vocab-callout');
const calloutBadge = document.querySelector('#callout-badge');
const calloutTerm = document.querySelector('#callout-term');
const calloutMeaning = document.querySelector('#callout-meaning');

const storyWrap = document.querySelector('#story-subtitle-wrap');
const speakerPill = document.querySelector('#speaker-pill');
const captionEl = document.querySelector('#caption');

const historyPanel = document.querySelector('#history-panel');
const historyBadge = document.querySelector('#history-badge');
const historyFacts = document.querySelector('#history-facts');
const historyCaption = document.querySelector('#history-caption');

const vocabPanel = document.querySelector('#vocab-panel');
const vocabSteps = [...document.querySelectorAll('#vocab-steps .step-dot')];
const vocabSlideLabel = document.querySelector('#vocab-slide-label');
const vocabList = document.querySelector('#vocab-list');
const vocabCaption = document.querySelector('#vocab-caption');

const ctaPanel = document.querySelector('#cta-panel');
const ctaBadge = document.querySelector('#cta-badge');
const ctaHeadline = document.querySelector('#cta-headline');
const ctaSubheadline = document.querySelector('#cta-subheadline');
const ctaFollow = document.querySelector('#cta-follow');
const ctaSub = document.querySelector('#cta-sub');
const ctaCaption = document.querySelector('#cta-caption');

const bookPromoPanel = document.querySelector('#book-promo-panel');
const bookPromoCover = document.querySelector('#book-promo-cover');
const bookPromoBadge = document.querySelector('#book-promo-badge');
const bookPromoTitle = document.querySelector('#book-promo-title');
const bookPromoHighlights = document.querySelector('#book-promo-highlights');
const bookPromoAmazon = document.querySelector('#book-promo-amazon');
const bookPromoCaption = document.querySelector('#book-promo-caption');

const bookCtaStrip = document.querySelector('#book-cta-strip');
const bookStripCover = document.querySelector('#book-strip-cover');
const bookStripKicker = document.querySelector('#book-strip-kicker');
const bookStripTitle = document.querySelector('#book-strip-title');
const bookStripAmazon = document.querySelector('#book-strip-amazon');

const DEFAULT_BOOK_PROMO = {
  cover: 'assets/book_b1_cover.jpg',
  strip_kicker: 'MEHR GESCHICHTEN IM BUCH',
  strip_title: 'Learn German with Modern History Stories – B1',
  strip_amazon: 'Amazon: Link in Bio / Beschreibung',
  badge: 'NEU AUF AMAZON · B1 EDITION',
  title: 'Learn German with Modern History Stories – B1',
  highlights: [
    '25 B1-Kurzgeschichten (1945–heute)',
    '326 Vokabeln · Fragen · Karten',
  ],
  amazon_label: 'Auf Amazon · Link in Bio / Beschreibung',
};
const bookPromoCfg = timeline.book_promo === false
  ? null
  : {...DEFAULT_BOOK_PROMO, ...(timeline.book_promo ?? {})};

if (bookPromoCfg) {
  bookStripCover.src = bookPromoCfg.cover;
  bookStripKicker.textContent = bookPromoCfg.strip_kicker;
  bookStripTitle.textContent = bookPromoCfg.strip_title;
  bookStripAmazon.textContent = bookPromoCfg.strip_amazon;
  bookPromoCover.src = bookPromoCfg.cover;
  bookPromoBadge.textContent = bookPromoCfg.badge;
  bookPromoTitle.textContent = bookPromoCfg.title;
  bookPromoAmazon.textContent = bookPromoCfg.amazon_label;
  bookPromoHighlights.replaceChildren(
    ...(bookPromoCfg.highlights ?? []).map(item => {
      const li = document.createElement('li');
      li.textContent = item;
      return li;
    })
  );
  await Promise.all([
    bookStripCover.decode().catch(() => {}),
    bookPromoCover.decode().catch(() => {}),
  ]);
} else {
  bookCtaStrip.classList.add('hidden');
}

let renderedTurnId = null;
let wordSpans = [];
let lastFrame = 0;

const audio = new Audio();
audio.preload = 'none';
if (!params.has('capture')) {
  audio.src = `builds/${build}/mix.wav`;
}

function buildWordSpans(container, words) {
  const nodes = [];
  words.forEach((w, idx) => {
    const span = document.createElement('span');
    span.className = w.highlight ? 'word vocab-word' : 'word';
    span.textContent = w.word;
    container.appendChild(span);
    nodes.push(span);
    if (idx + 1 < words.length) {
      container.appendChild(document.createTextNode(' '));
    }
  });
  return nodes;
}

function renderVocabSlide(slideIndex) {
  const slides = timeline.vocab_slides ?? [];
  const slide = slides[slideIndex];
  vocabList.replaceChildren();
  if (!slide) return;
  vocabSlideLabel.textContent = slide.title;
  vocabSteps.forEach((dot, idx) => dot.classList.toggle('active', idx === slideIndex));
  for (const vid of slide.items) {
    const item = vocabById[vid];
    if (!item) continue;
    const row = document.createElement('div');
    row.className = 'vocab-row';
    const head = document.createElement('div');
    head.className = 'vocab-row-head';
    const termEl = document.createElement('span');
    termEl.className = 'vocab-row-term';
    termEl.textContent = item.term;
    const lvlEl = document.createElement('span');
    lvlEl.className = 'vocab-row-lvl';
    lvlEl.textContent = item.level ?? 'B1+';
    head.append(termEl, lvlEl);

    const deEl = document.createElement('div');
    deEl.className = 'vocab-row-de';
    deEl.textContent = item.meaning_de;

    const enEl = document.createElement('div');
    enEl.className = 'vocab-row-en';
    enEl.textContent = `EN: ${item.meaning_en}`;

    row.append(head, deEl, enEl);
    vocabList.appendChild(row);
  }
}

function seek(time) {
  const t = Math.max(0, Math.min(time, timeline.duration - 1 / timeline.fps));
  const active = turnAt(timeline, t);
  const shown = shownTurnAt(timeline, t);
  const section = shown?.section ?? 'story';
  const inStory = section === 'story';
  const inHistory = section === 'history';
  const inVocab = section === 'vocab';
  const inCta = section === 'cta';
  const inBookPromo = section === 'book_promo';

  // Update Top HUD
  hudMeta.textContent = shown?.hud_meta ?? '';
  hudTitle.textContent = shown?.hud_title ?? '';
  hudCard.classList.toggle('urgent', Boolean(shown?.hud_urgent && inStory));
  hudCard.classList.toggle('history-mode', inHistory);
  hudCard.classList.toggle('vocab-mode', inVocab);
  hudCard.classList.toggle('cta-mode', inCta);
  hudCard.classList.toggle('book-promo-mode', inBookPromo);

  // Toggle active section panel
  storyWrap.classList.toggle('hidden', !inStory);
  historyPanel.classList.toggle('hidden', !inHistory);
  vocabPanel.classList.toggle('hidden', !inVocab);
  ctaPanel.classList.toggle('hidden', !inCta);
  bookPromoPanel.classList.toggle('hidden', !inBookPromo);
  if (bookPromoCfg) {
    bookCtaStrip.classList.toggle('hidden', inBookPromo);
  }

  if (shown?.id !== renderedTurnId) {
    renderedTurnId = shown?.id ?? null;
    captionEl.replaceChildren();
    historyCaption.replaceChildren();
    vocabCaption.replaceChildren();
    ctaCaption.replaceChildren();
    bookPromoCaption.replaceChildren();

    if (inBookPromo) {
      wordSpans = buildWordSpans(bookPromoCaption, shown.words ?? []);
    } else if (inCta) {
      const ctaCfg = timeline.cta ?? {};
      ctaBadge.textContent = ctaCfg.badge ?? 'DEUTSCH KOMPASS · KANAL ABONNIEREN';
      ctaHeadline.textContent = ctaCfg.headline ?? 'Mehr Deutsch & Geschichte erleben!';
      ctaSubheadline.textContent = ctaCfg.subheadline ?? 'A2–B2 Wortschatz · Kultur · echte Geschichten';
      ctaFollow.textContent = ctaCfg.follow_label ?? '＋ Folgen';
      ctaSub.textContent = ctaCfg.subscribe_label ?? 'Abonnieren';
      wordSpans = buildWordSpans(ctaCaption, shown.words ?? []);
    } else if (inVocab) {
      renderVocabSlide(shown.slide_index ?? 0);
      wordSpans = buildWordSpans(vocabCaption, shown.words ?? []);
    } else if (inHistory) {
      historyBadge.textContent = shown.name;
      historyFacts.replaceChildren(
        ...(shown.history_facts ?? []).map(fact => {
          const li = document.createElement('li');
          li.textContent = fact;
          return li;
        })
      );
      wordSpans = buildWordSpans(historyCaption, shown.words ?? []);
    } else if (shown) {
      speakerPill.textContent = shown.name;
      wordSpans = buildWordSpans(captionEl, shown.words ?? []);
    } else {
      wordSpans = [];
    }
  }

  // Highlight active spoken word
  const wIndex = active && active.id === shown?.id ? activeWordIndex(active, t) : -1;
  wordSpans.forEach((sp, i) => sp.classList.toggle('active', i === wIndex));

  // Sticky Merkwort banner right above lower-third subtitles (held >= 4.6s!)
  const calloutEvent = (!inVocab && !inCta && !inBookPromo) ? activeVocabCalloutAt(timeline, t) : null;
  vocabCallout.classList.toggle('hidden', !calloutEvent);
  vocabCallout.classList.toggle('history-pos', inHistory);
  if (calloutEvent) {
    calloutBadge.textContent = `★ MERKWORT · ${calloutEvent.level ?? 'B1+'}`;
    calloutTerm.textContent = calloutEvent.term ?? '';
    calloutMeaning.textContent = `= ${calloutEvent.meaning_de ?? ''} (${calloutEvent.meaning_en ?? ''})`;
  }

  const mm = String(Math.floor(t / 60)).padStart(2, '0');
  const ss = String(Math.floor(t % 60)).padStart(2, '0');
  document.querySelector('#time').textContent = `${mm}:${ss}`;
  document.querySelector('#seek').value = timeline.duration ? t / timeline.duration : 0;

  const sceneState = world.draw(t, active, shown, timeline);
  if (sceneFade) {
    sceneFade.style.opacity = String(Math.max(0, Math.min(1, sceneState?.fadeAlpha ?? 0)));
  }
  lastFrame = Math.round(t * timeline.fps);

  return {
    time: t,
    frame: lastFrame,
    turn: active?.id ?? null,
    shownTurn: shown?.id ?? null,
    section,
    word: wIndex,
    calloutId: calloutEvent?.id ?? null,
    ...sceneState,
  };
}

window.preview = {
  timeline,
  seek,
  setFrame: frame => seek(frame / timeline.fps),
  renderCoverHero: (time = 42.5) => world.draw(time, null, {id: 'cover', section: 'cover', scene: 'cover_hero', start: time, end: time + 5}, timeline),
  bounds() {
    const selectors = ['#hud-card', '#vocab-callout', '#story-subtitle-wrap', '.history-card', '.vocab-panel-card', '.cta-card', '.book-promo-card', '#book-cta-strip'];
    return selectors
      .map(selector => {
        const el = document.querySelector(selector);
        if (!el) return null;
        const parentHidden = el.closest('.hidden');
        const style = getComputedStyle(el);
        if (parentHidden || style.display === 'none') return null;
        const r = el.getBoundingClientRect();
        return {
          selector,
          x: r.x,
          y: r.y,
          width: r.width,
          height: r.height,
          overflow: el.scrollHeight > el.clientHeight + 2 || el.scrollWidth > el.clientWidth + 2,
        };
      })
      .filter(Boolean);
  },
};

let playing = false;
document.querySelector('#play').addEventListener('click', async () => {
  if (playing) {
    audio.pause();
    playing = false;
  } else {
    audio.currentTime = lastFrame / timeline.fps;
    await audio.play();
    playing = true;
    requestAnimationFrame(loop);
  }
  document.querySelector('#play').textContent = playing ? 'Pause' : 'Abspielen';
});

document.querySelector('#seek').addEventListener('input', e => {
  const t = Number(e.target.value) * timeline.duration;
  audio.currentTime = t;
  seek(t);
});

function loop() {
  if (!playing) return;
  seek(audio.currentTime);
  if (audio.ended) {
    playing = false;
    document.querySelector('#play').textContent = 'Abspielen';
  } else {
    requestAnimationFrame(loop);
  }
}

seek(0);
window.preview.ready = true;
