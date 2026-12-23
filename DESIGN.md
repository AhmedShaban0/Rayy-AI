# Rayy AI — Brand & UI Design System (`DESIGN.md`)

Official color palette, gradients, typography, spacing, and semantic tokens derived directly from the **Rayy AI** logo (`assets/logo/rayy_ai_logo_*.svg`) for web apps, dashboards, decks, and Stitch designs.

---

## 1. Logo Brand Palette (Exact Source Colors)

### Primary Brand Greens (Leaf / Growth / Moisture)
| Token | Name | Hex | RGB | Usage |
| :--- | :--- | :--- | :--- | :--- |
| `--rayy-green-600` | Emerald Base | `#00A669` | `0, 166, 105` | Droplet & leaf gradient start, primary brand green |
| `--rayy-green-500` | Vivid Agritech | `#06B176` | `6, 177, 118` | Bottom-right pixel tile, positive/healthy states |
| `--rayy-green-400` | Fresh Sprout | `#24C589` | `36, 197, 137` | Bottom-left pixel tile, highlights & badges |
| `--rayy-teal-600` | Deep Sentinel Teal | `#008F7A` | `0, 143, 122` | Droplet mid-stop, hover states |

### Primary Brand Blues (Water / Satellite / AI)
| Token | Name | Hex | RGB | Usage |
| :--- | :--- | :--- | :--- | :--- |
| `--rayy-blue-700` | Deep Water Blue | `#0277BD` | `2, 119, 189` | Top-right pixel tile, AI pill gradient end, primary links/CTAs |
| `--rayy-blue-600` | Ocean Teal-Blue | `#027FA5` | `2, 127, 165` | Droplet tip gradient end |
| `--rayy-blue-500` | Sentinel Cyan | `#0693C9` | `6, 147, 201` | AI pill mid-stop, chart lines, active tabs |
| `--rayy-blue-400` | Sky Data Pixel | `#2EB6F7` | `46, 182, 247` | Top-left pixel tile, interactive accents, dark-mode links |
| `--rayy-blue-100` | Mist Micro-Pixel | `#B6E3FA` | `182, 227, 250` | Floating micro-pixel, subtle tints & focus rings |

### Brand Neutrals (Wordmark & Tagline)
| Token | Name | Hex | RGB | Usage |
| :--- | :--- | :--- | :--- | :--- |
| `--rayy-navy-950` | Rayy Ink Navy | `#0B1528` | `11, 21, 40` | Primary wordmark (`Rayy`), dark-mode canvas background, light-mode headings |
| `--rayy-slate-600` | Tagline Slate | `#596A85` | `89, 106, 133` | Secondary text, axis labels, metadata |
| `--rayy-white` | Pure White | `#FFFFFF` | `255, 255, 255` | Dark-mode wordmark, AI pill text, light-mode cards |

---

## 2. Signature Brand Gradients

```css
/* Primary CTA / AI Pill Badge Gradient */
--grad-rayy-ai: linear-gradient(60deg, #00A86B 0%, #0693C9 55%, #0277BD 100%);

/* Droplet Signature Gradient */
--grad-rayy-drop: linear-gradient(35deg, #00A669 0%, #008F7A 52%, #027FA5 100%);

/* Leaf Arch Gradient */
--grad-rayy-leaf: linear-gradient(40deg, #00A669 0%, #009B72 58%, #0581C8 100%);

/* Subtle Hero / Card Glow (Light Mode) */
--grad-rayy-tint: linear-gradient(135deg, rgba(0, 166, 105, 0.08) 0%, rgba(46, 182, 247, 0.10) 100%);

/* Subtle Hero / Card Glow (Dark Mode) */
--grad-rayy-dark-hero: radial-gradient(circle at 20% 20%, rgba(6, 147, 201, 0.18), rgba(11, 21, 40, 0) 60%);
```

---

## 3. UI Surfaces & Text Tokens (Light & Dark Mode)

| Role | Light Mode | Dark Mode |
| :--- | :--- | :--- |
| **App Background** | `#F6F9FC` | `#0B1528` |
| **Card / Surface** | `#FFFFFF` | `#111D35` |
| **Elevated Surface** | `#F0F5FA` | `#172642` |
| **Border / Divider** | `#E2E8F0` | `rgba(182, 227, 250, 0.12)` |
| **Primary Text** | `#0B1528` | `#F8FAFC` |
| **Secondary Text** | `#596A85` | `#94A3B8` |
| **Muted / Caption** | `#8494AD` | `#64748B` |
| **Primary CTA** | `#0277BD` (or `--grad-rayy-ai`) | `#2EB6F7` (or `--grad-rayy-ai`) |
| **Focus Ring** | `rgba(46, 182, 247, 0.40)` | `rgba(46, 182, 247, 0.50)` |

---

## 4. Semantic Status Colors (Irrigation & Field Health)

Designed to stay distinct from the teal/blue brand chrome so alerts pop immediately on maps and tables:

| State | Meaning | Accent / Text | Soft Background (Light) | Soft Background (Dark) |
| :--- | :--- | :--- | :--- | :--- |
| **Urgent Irrigate** | Sharp Drying (`ΔNDMI < -0.05` or `P(stress) ≥ 0.45`) | `#DC2626` | `#FEF2F2` | `rgba(220, 38, 38, 0.16)` |
| **Monitor Soon** | Mild Moisture Drop (`ΔNDMI < -0.025`) | `#D97706` | `#FFFBEB` | `rgba(217, 119, 6, 0.16)` |
| **Healthy / Optimal** | Adequate Moisture | `#00A669` | `#ECFDF5` | `rgba(0, 166, 105, 0.16)` |
| **Harvest Guard** | Causal Senescence / Harvest Stage (Suppress Alert) | `#7C3AED` | `#F5F3FF` | `rgba(124, 58, 237, 0.16)` |
| **Satellite / Info** | Sentinel-2 Pass / Conformal Band | `#0693C9` | `#F0F9FF` | `rgba(6, 147, 201, 0.16)` |

---

## 5. Typography

- **Display / Headings (English)**: `'Plus Jakarta Sans'`, `'Segoe UI Variable Display'`, `'Inter'`, `sans-serif` (weights `600`, `700`; tight tracking `-0.02em` on large headings, matching the `Rayy` wordmark).
- **Body & UI (English)**: `'Inter'`, `'Segoe UI'`, `sans-serif` (weights `400`, `500`, `600`).
- **Arabic / RTL Support**: `'Cairo'` or `'IBM Plex Sans Arabic'`, `sans-serif`.
- **Metrics / Tabular Numbers / NDMI Values**: `'JetBrains Mono'` or `font-variant-numeric: tabular-nums` so columns of NDMI, ΔNDMI, and days-to-thirst align cleanly.

---

## 6. Shape, Spacing & Elevation

- **Border Radius**:
  - Cards & Panels: `16px` (`rounded-2xl`)
  - Buttons & Inputs: `10px` (`rounded-xl`)
  - Status Pills & AI Badge: `9999px` (`rounded-full`)
  - Pixel Accent / Micro-badges: `6px` (echoing the logo's `rx="6.5"` data tiles)
- **Spacing Scale**: `4px` base grid (`8 / 12 / 16 / 24 / 32 / 48px`).
- **Shadows (Light Mode)**: `0 4px 20px -2px rgba(11, 21, 40, 0.06)`.

---

## 7. Logo Assets Usage Guide

All files live in `assets/logo/`:

| Background Type | Recommended Logo File | Standalone Icon |
| :--- | :--- | :--- |
| **Light UI / White Docs** | `rayy_ai_logo_dark.svg` / `.png` | `rayy_icon.svg` / `.png` |
| **Dark UI (Colored Icon + White Text)** | `rayy_ai_logo_white.svg` / `.png` | `rayy_icon.svg` / `.png` |
| **Dark / Colored / Photo Overlay (Monochrome)** | `rayy_ai_logo_all_white.svg` / `.png` | `rayy_icon_white.svg` / `.png` |
| **App Icon / Favicon (1:1)** | — | `rayy_icon_square.svg` / `.png` |

---

## 8. Ready-to-Paste CSS Variables

```css
:root {
  /* Brand */
  --rayy-green-600: #00A669;
  --rayy-green-500: #06B176;
  --rayy-green-400: #24C589;
  --rayy-teal-600:  #008F7A;
  --rayy-blue-700:  #0277BD;
  --rayy-blue-600:  #027FA5;
  --rayy-blue-500:  #0693C9;
  --rayy-blue-400:  #2EB6F7;
  --rayy-blue-100:  #B6E3FA;
  --rayy-navy-950:  #0B1528;
  --rayy-slate-600: #596A85;

  /* Gradients */
  --grad-rayy-ai:   linear-gradient(60deg, #00A86B 0%, #0693C9 55%, #0277BD 100%);
  --grad-rayy-drop: linear-gradient(35deg, #00A669 0%, #008F7A 52%, #027FA5 100%);

  /* Light Surfaces */
  --bg-app:         #F6F9FC;
  --bg-card:        #FFFFFF;
  --border-subtle:  #E2E8F0;
  --text-primary:   #0B1528;
  --text-secondary: #596A85;

  /* Irrigation Alerts */
  --status-urgent:  #DC2626;
  --status-monitor: #D97706;
  --status-healthy: #00A669;
  --status-harvest: #7C3AED;
}

[data-theme="dark"] {
  --bg-app:         #0B1528;
  --bg-card:        #111D35;
  --border-subtle:  rgba(182, 227, 250, 0.12);
  --text-primary:   #F8FAFC;
  --text-secondary: #94A3B8;
}
```
