# Mobile flow design spec (index.html)

Reference: Tiimo / Spotify onboarding (dark, full-width pill options, big left headline, white pill CTA, thin progress pill).

## Type
- Family: `Noto Sans KR` 400/500/600/700 only (Google Fonts). No serif/display/mono, no Pretendard/Inter.
- Letter-spacing: `-0.03em` on every element. No positive tracking, no uppercase labels.
- One body style for ALL text except the single screen headline: **16px / 500 / 1.5 / -0.03em**. Option labels, subtitles, helper notes, counters, chips, buttons, inputs, card text, citations — all identical. Secondary text differs only by opacity (.6 or .4).
- Headline (`.qt`, `.h`, card song title) is the only larger text: 30px / 700 / 1.3 (28px under 360w / 700h).
- No option sub-description lines (`.opt .os` hidden).
- Inputs ≥16px (iOS focus-zoom guard).

## Grid
- Side padding 24px on every screen; all text shares that left edge (except intro/loading/reveal which are centred compositions).
- Vertical rhythm on 8px: headline→subtitle 8px, header→content 32px, option gap 8px, caption gap 16px, CTA bottom 24px + safe-area.
- Top bar: 56px tall; back button 40px circle, progress pill 4px tall, radius 999px, white on 16% white. No "n / N" step counter.

## Components
- Option pill: min-height 56px, radius 999px, `inset 0 0 0 1.5px rgba(255,255,255,.24)`, transparent bg, centred label. Selected: `#fff` fill, `#000` text (fill change only, 200ms). No gradients, no glow, no flash, no thick border. Unselected siblings fade to .35.
- Primary CTA: 56px, radius 999px, white, 16/600. Disabled: #262626 fill, 32% white text. No glow animation.
- Secondary CTA: 56px, radius 999px, transparent, 1.5px gray outline (same as option pill).
- Text field (single line): 56px, radius 16px, #1a1a1a fill (`rgba(255,255,255,.08)`), 1.5px outline on focus, 16px text, padding 0 20px.
- Textarea: radius 16px, same fill, 16px padding, 17px text.
- Result card: radius 16px (single card radius in the system), no decorative hairlines beyond the 1 divider.
- Radii in use: 999px (pills/progress), 16px (fields, card). Nothing else.

## Survey steps (engine.js STEPS)
- Every step: eyebrow (`.eb`, English caps as written, body style at .4 opacity, -0.03em, no wide tracking) 8px above the headline.
- Single choice: full-width pills. Multi choice (max 3): wrapping auto-width pills, helper "최대 3개 · n / 3" below; a 4th tap is ignored with a 320ms translateX shake; unselected pills dim (color/outline) once full. 계속 enabled at ≥1. "장르에 상관없이 추천받을래요" is exclusive.
- Answers advance only via 계속 (never on tap); answers can be changed before; back restores them.
- Text steps: Q6 textarea (600, optional, private), Q9 single-line input (60, optional, newlines stripped → `message`), Q10 nickname (10, required). Counter `n / max자` right of a 필수/선택 label, note line .4 opacity. Inputs 16px.
- Keyboard: `visualViewport` drives `--kb`; CTA sits `--kb` above bottom; sub/note lines hide while the keyboard is open.
- Send screen no longer has a message input.

## 연말결산 (recap)
- Last slide, after sending (auto after 2.6s, or "나의 연말결산 보기"). Single tall card (#0d0d0e, 16px radius, 1.5px border — border not inset shadow so html2canvas renders it), scrolls inside the slide.
- Only the page title uses the headline style; everything else body style. Sections fade up staggered. Q6 (untold story) is never shown.
- "이미지로 저장": html2canvas (lazy-loaded from jsDelivr) at 2–3x → `navigator.share({files})` when available, else PNG download.

## Focus / touch
- `-webkit-tap-highlight-color: transparent`; no outline on mouse/touch focus.
- Keyboard focus (`:focus-visible`) = box-shadow ring `0 0 0 2px #000, 0 0 0 4px rgba(255,255,255,.85)` (follows border-radius in every engine; option pills keep their inset outline underneath). Text fields show only the 1.5px inset focus line.
- No zoom: viewport `width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover`; `touch-action: manipulation` on html/body/controls; `gesturestart/change/end` preventDefault; same-target double-tap within 300ms suppressed; no horizontal overflow.

## Motion
- Press: `:active` scale(.98), 120ms. Selection fill/color: 200ms.
- Slides: transform + opacity only; `will-change` is set (`.slide.anim`) only for the ~900ms of a transition. No animated blur filters.
- Budget: no frame > 50ms while clicking through (measured with rAF deltas + long-animation-frame).

## Questions (engine.js)
Client final spec, 10 steps: PROLOGUE · STORYLINE · THEME(multi 3) · EMOTION OF THE YEAR(multi 3) · NEXT CHAPTER · UNTOLD STORY(text) · EMOTION MAP(pad: x 차분한↔두근대는 = energy, y 가벼운↔무거운 = valence/depth) · YOUR MUSIC TASTE(multi 3, soft genre boost) · NEXT NARRATIVE(text → message) · YOUR SIGNATURE(nickname). NEXT CHAPTER sets the song role (stay/lift/fire/deep); strong lonely/anxious emotions pull toward stay.
