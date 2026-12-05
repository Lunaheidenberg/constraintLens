# Visual Design Guardrails (Monochrome Buttons/Cards + Restrained Focal Accents)

Follow a crisp **Neutral Zinc/Obsidian Chrome + Restrained Focal Accent** system:

- **Palette tokens (`frontend/src/index.css`):**
  - **Light Mode:** Neutral Zinc canvas (`#f4f4f5`) with white panels (`#ffffff`), pure neutral ink (`#09090b` / `#52525b`), clean gray borders (`#e4e4e7` / `#d4d4d8`), **monochrome black primary CTA buttons (`#18181b` / `#27272a`)**, and **Deep Jade (`#0f766e` / `#f0fdfa` / `#99f6e4`)** reserved strictly as a restrained focal accent.
  - **Dark Mode:** Deep neutral obsidian canvas (`#09090b` / `#141416`) with neutral white ink (`#fafafa` / `#a1a1aa`), zinc borders (`#27272a` / `#3f3f46`), **monochrome white primary CTA buttons (`#fafafa` with `#09090b` ink)**, and **Burnished Amber (`#fbbf24` / `rgb(245 158 11 / 0.12)`)** reserved strictly as a restrained focal accent.
- **Restrained accent discipline:** Do not flood primary buttons, KPI tile borders, or card surfaces with the focal accent color—limit it to active sidebar item/step badge, `Lens` wordmark, guide triggers, and tour/focus indicators.
- **Prohibited AI visual tropes:**
  - Never introduce default Tailwind Indigo/violet primary accents (`#4f46e5`, `#6366f1`, `#818cf8`, `#eef2ff`, `#c7d2fe`).
  - Never introduce purple-to-cyan gradients or warm beige/brownish chrome tinting.
  - Never use blue-tinted slate grays (`#0f172a`, `#0b0e14`, `#131720`, `#526075`) for neutral chrome or typography.
  - Never add colored neon glow shadows (`0 0 24px rgb(79 70 229 / ...)`); keep elevation shadows subtle and neutral (`rgb(9 9 11 / ...)`).
- **Data-first semantic color:** Keep red (`overdue` / `danger`), amber warning, and emerald success for schedule/deadline/Kanban states clear and accessible against neutral surfaces.
