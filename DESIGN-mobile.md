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

## Message step (send screen)
- Label: "올해를 마무리하며 한마디" 15/600, 8px above field.
- Input: placeholder "올해의 나에게 한마디를 남겨주세요", maxlength 20, counter `n / 20` right-aligned 8px below; truncated to 20 on input and on submit.
- Optional; trimmed, newlines stripped, sent as `message` (null if empty).
- Keyboard: `visualViewport` drives `--kb`; CTA sits `--kb` above bottom; field scrolls into view on focus; secondary content hides while keyboard open.

## Focus / touch
- `-webkit-tap-highlight-color: transparent`; no outline on mouse/touch focus.
- Keyboard focus (`:focus-visible`) = box-shadow ring `0 0 0 2px #000, 0 0 0 4px rgba(255,255,255,.85)` (follows border-radius in every engine; option pills keep their inset outline underneath). Text fields show only the 1.5px inset focus line.
- No zoom: viewport `width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover`; `touch-action: manipulation` on html/body/controls; `gesturestart/change/end` preventDefault; same-target double-tap within 300ms suppressed; no horizontal overflow.

## Motion
- Press: `:active` scale(.98), 120ms. Selection fill/color: 200ms.
- Slides: transform + opacity only; `will-change` is set (`.slide.anim`) only for the ~900ms of a transition. No animated blur filters.
- Budget: no frame > 50ms while clicking through (measured with rAF deltas + long-animation-frame).

## Questions (engine.js)
Retrospective, not taste. Single-choice pills, 4–6 options, each mapped to valence/energy deltas, depth delta and narrative theme weights. Order: write → scene → people → loss → proud → mood pad → feel → letgo → need (엔딩 크레딧 역할).
