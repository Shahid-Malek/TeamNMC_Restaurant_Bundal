# Heritage Luxury — Colour Palette

**Status:** Selected design direction for the restaurant management platform  
**Design character:** Warm hospitality, forest green, muted olive, and copper accents.

## 1. Core colour tokens

| Token | Colour name | Hex | Recommended use |
|---|---|---:|---|
| `color-primary` | Forest Green | `#244B3C` | Primary buttons, navigation, key actions, active states |
| `color-secondary` | Muted Olive | `#71836A` | Secondary actions, supporting accents, subtle highlights |
| `color-background` | Warm Ivory | `#F7F4ED` | Main customer-facing page backgrounds |
| `color-surface` | White | `#FFFFFF` | Cards, menus, dialogs, forms, and content surfaces |
| `color-accent` | Copper | `#C68B52` | Premium details, reward highlights, decorative accents |
| `color-highlight` | Beige | `#E9DDC9` | Soft highlighted areas, selected tiles, secondary surfaces |
| `color-text` | Dark Green-Gray | `#26352E` | Primary text and headings on light backgrounds |
| `color-muted` | Warm Gray | `#827F75` | Secondary text, descriptions, helper labels |
| `color-dark-panel` | Deep Forest | `#172C24` | Kitchen panels, dark navigation, high-contrast sections |
| `color-danger` | Refined Red | `#C45C50` | Errors, destructive actions, and urgent alerts |

## 2. Design principles

- Use Forest Green as the main brand and action colour.
- Use Warm Ivory for welcoming, comfortable page backgrounds.
- Use White for clean content surfaces and cards.
- Use Copper sparingly for premium details and reward-related emphasis.
- Use Muted Olive for secondary actions and supporting interface elements.
- Use Deep Forest for selected dark operational panels, especially kitchen views.
- Use Refined Red only for errors, destructive actions, and urgent warnings.
- Maintain readable text contrast; do not use colour alone to communicate status.

## 3. Application across the platform

| Module | Recommended treatment |
|---|---|
| Owner menu scan | Warm Ivory background, White surfaces, Forest Green actions |
| Table QR codes | Forest Green identity with Warm Ivory background |
| Customer web app | Warm Ivory, White cards, Forest Green navigation and actions |
| Food ordering | White menu cards, Dark Green-Gray text, Forest Green order buttons |
| Kitchen panel | Deep Forest or dark operational surface with clearly differentiated order statuses |
| Games | Keep the Heritage Luxury identity, with restrained game-specific accents and clear interactive states |
| Order status | Forest Green progress indicators with accessible status labels |
| Rewards and discounts | Copper and Beige highlights supported by Forest Green |
| Bill splitting and payments | White and Warm Ivory surfaces with Forest Green primary actions |
| Touch review | Warm Ivory and White surfaces, Copper star accents, Forest Green actions |

## 4. Interface themes

### Customer-facing experience

The customer experience should feel warm, welcoming, food-focused, and easy to use. Prefer Warm Ivory backgrounds, White cards, Forest Green calls to action, and Copper accents for selected premium details.

### Owner and staff dashboard

The management experience should be structured, readable, and efficient. Use Forest Green for navigation and primary actions, White or Warm Ivory for content areas, and Deep Forest for selected high-density operational panels.

### Games

Games may use more expressive visual treatments, but should retain the platform's typography, component styling, and overall Heritage Luxury identity. Prioritise gameplay clarity and accessible contrast.

## 5. Suggested CSS variables

```css
:root {
  --color-primary: #244B3C;
  --color-secondary: #71836A;
  --color-background: #F7F4ED;
  --color-surface: #FFFFFF;
  --color-accent: #C68B52;
  --color-highlight: #E9DDC9;
  --color-text: #26352E;
  --color-muted: #827F75;
  --color-dark-panel: #172C24;
  --color-danger: #C45C50;
}
```

## 6. Usage guidance

- Keep the palette consistent across all modules.
- Use Copper as an accent, not as the default colour for large surfaces or body text.
- Use the Dark Panel colour selectively rather than making every screen dark.
- Check text and control contrast in every state, including hover, focus, disabled, success, and error states.
- Do not rely on colour alone for order status, payment status, or validation messages; include text and/or icons.
- Keep spacing, typography, border radii, shadows, and interaction patterns consistent across the platform.

---

**Selected palette:** Heritage Luxury  
**Primary brand colour:** Forest Green (`#244B3C`)  
**Primary background:** Warm Ivory (`#F7F4ED`)
