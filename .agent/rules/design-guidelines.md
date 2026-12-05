# Visual Design Guardrails (Neutral Chrome + Adaptive Jade / Amber Accents)

Follow a crisp **Neutral Zinc/Obsidian Chrome + Adaptive Single Accent** system:

- **Palette tokens (`frontend/src/index.css`):**
  - **Light Mode:** Neutral Zinc canvas (`#f4f4f5`) with crisp white panels (`#ffffff`), pure neutral ink (`#09090b` / `#52525b`), clean gray borders (`#e4e4e7` / `#d4d4d8`), and **Deep Jade (`#0f766e` / `#f0fdfa` / `#99f6e4`)** accent matching the Jade brand mark.
  - **Dark Mode:** Deep neutral obsidian canvas (`#09090b` / `#141416`) with crisp neutral white ink (`#fafafa` / `#a1a1aa`), clean zinc borders (`#27272a` / `#3f3f46`), and **Burnished Amber (`#fbbf24` / `#f59e0b` fill with `#09090b` ink / `rgb(245 158 11 / 0.13)`)** accent.
- **Prohibited AI visual tropes:**
  - Never introduce default Tailwind Indigo/violet primary accents (`#4f46e5`, `#6366f1`, `#818cf8`, `#eef2ff`, `#c7d2fe`).
  - Never introduce purple-to-cyan gradients or warm beige/brownish chrome tinting.
  - Never use blue-tinted slate grays (`#0f172a`, `#0b0e14`, `#131720`, `#526075`) for neutral chrome or typography.
  - Never add colored neon glow shadows (`0 0 24px rgb(79 70 229 / ...)`); keep elevation shadows subtle and neutral (`rgb(9 9 11 / ...)`).
- **Data-first semantic color:** Keep red (`overdue` / `danger`), amber warning, and emerald success for schedule/deadline/Kanban states clear and accessible against neutral surfaces.
