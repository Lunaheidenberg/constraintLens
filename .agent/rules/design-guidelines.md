# Visual Design Guardrails (Warm Studio)

Avoid generic AI-generated color tropes across all UI updates:

- **Palette tokens (`frontend/src/index.css`):**
  - **Light Mode:** Warm Paper canvas (`#efede8`) with warm ink (`#1c1917` / `#57534e`), warm stone borders (`#e4dfd5`), and rich Terracotta accent (`#c2410c` / `#fff4ec`).
  - **Dark Mode:** Warm Obsidian Charcoal (`#141312` / `#1f1d1a`) with warm cream ink (`#f5f2ed` / `#a8a29e`), warm stone borders (`#2e2a26`), and Terracotta accent (`#fb923c` / `#ea580c`).
- **Prohibited AI visual tropes:**
  - Never introduce default Tailwind Indigo/violet primary accents (`#4f46e5`, `#6366f1`, `#818cf8`, `#eef2ff`, `#c7d2fe`).
  - Never introduce purple-to-cyan gradients on cards, heroes, or headers.
  - Never use blue-tinted slate grays (`#0f172a`, `#0b0e14`, `#131720`, `#526075`) for neutral surfaces, ink, or shadows.
  - Never add colored neon glow shadows (`0 0 24px rgb(79 70 229 / ...)`); keep elevation shadows subtle and neutral (`rgb(28 25 23 / ...)`).
- **Semantic colors:** Keep danger/overdue (red), warning (amber), and success (emerald/green) strictly for data status and error states, never as decorative chrome.
