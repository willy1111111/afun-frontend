# AFUN Philippines -- Design Token Specification

Frontend Developer Handoff v1.0 | PAGCOR Licensed Platform

- **Document Type**: Design Token Reference
- **Total Tokens**: 127 Definitions
- **Format**: CSS Variables
- **Status**: Ready for Implementation

---

## Color System (Kulay na Sistema)

| Token Name | Hex Value | Usage |
|---|---|---|
| `--color-bg-primary` | `#111412` | App background |
| `--color-bg-secondary` | `#1a1e1b` | Section background |
| `--color-bg-card` | `#242626` | Card background |
| `--color-bg-elevated` | `#2a2e2b` | Input/hover background |
| `--color-brand-primary` | `#2dee88` | Primary CTA, active states |
| `--color-brand-secondary` | `#96e974` | Gradient end, accents |
| `--color-brand-gradient` | `#2dee88 -> #96e974` | Buttons, highlights |
| `--color-text-primary` | `#FFFFFF` | Headlines, primary text |
| `--color-text-secondary` | `#9CA3AF` | Labels, subtitles |
| `--color-text-disabled` | `#4B5563` | Disabled states |
| `--color-text-amount` | `#2dee88` | Monetary values (Alumni Sans) |
| `--color-status-success` | `#22C55E` | Success states |
| `--color-status-error` | `#EF4444` | Error states |
| `--color-status-warning` | `#F59E0B` | Warning states |
| `--color-status-info` | `#3B82F6` | Info states |
| `--color-border-default` | `#2a2e2b` | Card borders |
| `--color-border-focus` | `#2dee88` | Input focus ring |
| `--color-overlay` | `rgba(0,0,0,0.7)` | Modal backdrop |

---

## Typography (Tipograpiya)

### Fonts

- **Primary Font**: `Inter` -- Body text, UI elements, navigation
- **Display Font**: `Alumni Sans` -- Amounts, numbers, monetary values
- **Mono Font**: `JetBrains Mono` -- Code, OTP inputs

### Type Scale

| Token | Size | Weight | Line Height | Usage |
|---|---|---|---|---|
| `--text-display` | 32px | 700 | 1.2 | Hero amounts (Alumni Sans) |
| `--text-h1` | 24px | 700 | 1.3 | Page titles |
| `--text-h2` | 20px | 600 | 1.35 | Section headers |
| `--text-h3` | 17px | 600 | 1.4 | Card titles |
| `--text-body-lg` | 15px | 400 | 1.5 | Primary body |
| `--text-body-md` | 14px | 400 | 1.5 | Secondary body |
| `--text-body-sm` | 13px | 400 | 1.5 | Captions |
| `--text-label` | 12px | 500 | 1.4 | Labels, badges |
| `--text-micro` | 11px | 400 | 1.4 | Legal, footnotes |
| `--text-amount-lg` | 28px | 700 | 1.2 | Balance display (Alumni Sans) |
| `--text-amount-md` | 22px | 700 | 1.2 | Card amounts (Alumni Sans) |
| `--text-amount-sm` | 16px | 600 | 1.2 | Inline amounts (Alumni Sans) |

### Letter Spacing

- Headlines: `-0.5px`
- Labels/Badges: `0.5px`
- Uppercase labels: `1px`
- Body: `normal`

---

## Spacing and Radius (Espasyo at Bilog)

### Spacing Scale

| Token | Value |
|---|---|
| `--space-1` | 4px |
| `--space-2` | 8px |
| `--space-3` | 12px |
| `--space-4` | 16px |
| `--space-5` | 20px |
| `--space-6` | 24px |
| `--space-8` | 32px |
| `--space-10` | 40px |
| `--space-12` | 48px |

### Border Radius

| Token | Value | Usage |
|---|---|---|
| `--radius-sm` | 6px | Chips, tags |
| `--radius-md` | 8px | Buttons, inputs |
| `--radius-lg` | 12px | Cards |
| `--radius-xl` | 16px | Modals, sheets |
| `--radius-2xl` | 20px | Filter chips |
| `--radius-full` | 9999px | Pills, avatars |

### Shadow Tokens

| Token | Value |
|---|---|
| `--shadow-card` | `0 2px 8px rgba(0,0,0,0.3)` |
| `--shadow-modal` | `0 8px 32px rgba(0,0,0,0.6)` |
| `--shadow-glow-brand` | `0 0 20px rgba(45,238,136,0.3)` |
| `--shadow-glow-error` | `0 0 20px rgba(239,68,68,0.3)` |

---

## Layout and Components (Layout at Mga Bahagi)

### Layout Tokens

| Token | Value | Usage |
|---|---|---|
| `--header-height` | 60px | Sticky top header |
| `--bottom-nav-height` | 80px | Fixed bottom navigation |
| `--content-padding-h` | 16px | Horizontal page padding |
| `--content-padding-v` | 20px | Vertical section padding |
| `--card-gap` | 12px | Grid gap between cards |
| `--game-grid-cols` | 3 | Game card columns |
| `--game-card-ratio` | 4/5 | Game card aspect ratio |

### Component Specifications

| Component | Height | Radius | Notes |
|---|---|---|---|
| Primary Button | 52px | 8px | Full width, gradient |
| Secondary Button | 52px | 8px | Outline #2dee88 |
| Ghost Button | 44px | 8px | Text only |
| Chip/Filter | 36px | 20px | Scrollable row |
| Input Field | 52px | 8px | 16px padding |
| OTP Input | 52px | 8px | 48px width each |
| Bottom Sheet | auto | 16px top | Max 90vh |
| Toast | 52px | 8px | 16px from top |
| Game Card | auto | 12px | 4:5 ratio |
| Bottom Nav | 80px | 0 | 5 tabs fixed |
| Header | 60px | 0 | Sticky |
| VIP Badge | 24px | 12px | Gold gradient |
| Status Badge | 22px | 11px | Color coded |

---

## Gradient Definitions

### Primary Brand Gradient

```css
background: linear-gradient(135deg, #2dee88 0%, #96e974 100%);
```

### Slot Game Background Gradient

```css
background: linear-gradient(135deg,
  rgb(26,29,46) 0%,
  rgb(45,27,61) 25%,
  rgb(31,36,32) 50%,
  rgb(26,45,31) 75%,
  rgb(17,20,18) 100%
);
```

### Reel Line Glow

```css
background: linear-gradient(90deg,
  rgba(0,0,0,0) 0%,
  rgba(45,238,136,1) 50%,
  rgba(0,0,0,0) 100%
);
```

---

## Localization

| Key | Value |
|---|---|
| **Languages** | English + Filipino/Tagalog |
| **I18N Format** | `namespace.component.key` |
| **Currency** | Philippine Peso (PHP) |
| **Phone Prefix** | +63 |
| **Age Restriction** | 21+ |
| **Regulator** | PAGCOR |
| **Data Law** | RA 10173 Data Privacy Act |
| **Helpline** | NCPG 1800-10-810-4466 |

---

## Login Screen UI Elements

### AFUN Logo

- Font: `Alumni Sans`, weight 800 (ExtraBold)
- Size: 48px (large) / 28px (compact in-game)
- Color: `#2dee88` (brand primary)
- Letter spacing: `2px` (large) / `1px` (compact)
- Text: "AFUN"

### Compliance Badges

- **PAGCOR Badge**: Shield icon + "PAGCOR" text, `#2dee88`, bg `#242626`, radius 8px
- **21+ Badge**: Exclamation icon + "21+", `#EEB31B` (amber/gold), bg `#242626`, radius 8px
- **GCash Logo**: Text "GCash" in `#2dee88`, bg `#242626`, radius 8px
- **Maya Logo**: Text "Maya" in `#2dee88`, bg `#242626`, radius 8px

### Social Login Buttons

- **Google**: White bg (`#FFFFFF`), dark text, radius 12px, height 48px
- **Facebook**: Blue bg (`#1877F2`), white text, radius 12px, height 48px

### Form Fields

- Background: `#242626`
- Border radius: 12px
- Height: 48px
- Icon color: `#9CA3AF`
- Placeholder color: inherit from icon

---

## Empty State Patterns

Three empty state card types identified:

1. **No Results Found** -- Search icon (brand green), title 18px/700, subtitle 13px/400, outline CTA button
2. **No Bets Yet** -- Dice emoji (40px), title 18px/700, subtitle 13px/400, gradient CTA button
3. **No Notifications** -- Bell icon (gray #666), title 18px/700, subtitle 13px/400, no CTA

### Empty State Card Specs

- Background: `#242626`
- Border radius: 12px
- Padding: ~32px horizontal
- Title: white, Inter 18px, weight 700
- Subtitle: `#888888`, Inter 13px, weight 400
- Section divider: `#2a2d2a`, 1px

---

## Visual Slot UI Elements

### Game Container

- Top bar: `rgba(17,20,18,0.6)` with `rgba(45,238,136,0.1)` bottom border
- Game area: Multi-stop gradient background (dark purple to dark green)
- Bottom toolbar: `#111412` with `rgba(45,238,136,0.2)` top border (2px)

### Spin Button

- Gradient: `#2dee88 -> #96e974`
- Border radius: 32px (fully rounded)
- Height: 64px
- Font: Alumni Sans 20px, weight 700, letter-spacing 1px
- Text color: `#111412` (dark on gradient)

### Bet Controls

- Minus button: `rgba(255,255,255,0.1)` bg, `#9CA3AF` stroke, radius 20px (circle), 40x40
- Plus button: `rgba(45,238,136,0.1)` bg, `#2dee88` stroke, radius 20px (circle), 40x40
- Amount: Alumni Sans 20px, weight 700, white

### Balance Display

- Label: `#9CA3AF`, Inter 11px, letter-spacing 0.5px, uppercase
- Amount: `#2dee88`, Alumni Sans 24px, weight 700

### Icon Buttons (Game View)

- Size: 40x40
- Background: `rgba(255,255,255,0.1)`
- Border: `rgba(255,255,255,0.2)` 1px
- Radius: 8px
- Icon color: white

---

## Page Ideas (404 Page)

### 404 Error Page Layout

- Large "404" text: Alumni Sans 120px, weight 700, `#2dee88`, opacity 0.6 shadow
- Title: Inter 22px, weight 700, white
- Subtitle: Inter 14px, weight 400, `#9CA3AF`
- Quick Links card: bg `#242626`, radius 12px, with chevron navigation items
- Home button: full-width gradient CTA, radius 12px, height 52px
- Footer: Inter 10px, `#6B7280`, PAGCOR license text

---

## Bottom Navigation

- Background: `#1F2420`
- Top border: `#2a2d2a` 1px
- Height: 78px (visible) + safe area
- Active icon/text: `#2dee88`
- Inactive icon/text: `#666666`
- Font: Inter 11px, weight 400
- 5 tabs: Home, Casino, Sports, Wallet, Profile

---

*Source: Extracted from Figma SVG exports, AFUN Philippines Design System v1.0*
*Licensed and regulated by PAGCOR | 21+ Only | For Developer Use Only*
