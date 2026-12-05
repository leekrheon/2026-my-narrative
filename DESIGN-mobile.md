# Mobile flow design spec (index.html)

Reference: Tiimo / Spotify onboarding (dark, full-width pill options, big left headline, white pill CTA, thin progress pill).

## Type
- Family: `Noto Sans KR` 400/500/600/700 only (Google Fonts). No serif/display/mono, no Pretendard/Inter.
- Letter-spacing: `-0.03em` on every element. No positive tracking, no uppercase labels.
- Line-height: headings 1.3, body 1.5.
- Scale
  | role | size | weight | color |
  |---|---|---|---|
  | headline (`.qt`, `.h`) | 30px (28px under 360w / 700h) | 700 | #fff |
  | subtitle (`.qs`, `.p`) | 15px | 400 | rgba(255,255,255,.6) |
  | option label (`.opt .ol`) | 16px | 600 | #fff |
  | option sub (`.opt .os`) | 13px | 400 | .6 opacity |
  | CTA (`.pill`) | 16px | 600 | #000 on #fff |
  | caption (`.tiny`, `.foot`, counters) | 13px | 400 | rgba(255,255,255,.4) |
  | input text | 16px+ (iOS zoom guard) | 500 | #fff |
- Hierarchy only via size / weight / opacity.

## Grid
- Side padding 24px on every screen; all text shares that left edge (except intro/loading/reveal which are centred compositions).
- Vertical rhythm on 8px: headline→subtitle 8px, header→content 32px, option gap 8px, caption gap 16px, CTA bottom 24px + safe-area.
- Top bar: 56px tall; back button 40px circle, progress pill 4px tall, radius 999px, white on 16% white.

## Components
- Option pill: min-height 56px, radius 999px, `inset 0 0 0 1.5px rgba(255,255,255,.24)`, transparent bg, centred label. Selected: `#fff` fill, `#000` text. No gradients, no glow, no flash.
- Primary CTA: 56px, radius 999px, white, 16/600. Disabled: #262626 fill, 32% white text. No glow animation.
- Secondary CTA: 56px, radius 999px, transparent, 1.5px gray outline (same as option pill).
- Text field (single line): 56px, radius 16px, #1a1a1a fill (`rgba(255,255,255,.08)`), 1.5px outline on focus, 16px text, padding 0 20px.
- Textarea: radius 16px, same fill, 16px padding, 17px text.
- Result card: radius 16px (single card radius in the system), no decorative hairlines beyond the 1 divider.
- Radii in use: 999px (pills/progress), 16px (fields, card). Nothing else.

## Message step (send screen)
- Label: "올해를 마무리하며 한마디" 15/600, 8px above field.
- Input: placeholder "올해의 나에게 한마디를 남겨주세요", maxlength 60, counter `n / 60` 13px right-aligned 8px below.
- Optional; trimmed, newlines stripped, sent as `message` (null if empty).
- Keyboard: `visualViewport` drives `--kb`; CTA sits `--kb` above bottom; field scrolls into view on focus; secondary content hides while keyboard open.
