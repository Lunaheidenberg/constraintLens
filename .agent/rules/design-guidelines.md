# Visual Design Guardrails (Pure Monochrome Precision)

Follow a crisp **Notion / Vercel-inspired Monochrome Precision** system for all UI chrome while reserving color strictly for data and status:

- **Palette tokens (`frontend/src/index.css`):**
  - **Light Mode:** Neutral Zinc canvas (`#f4f4f5`) with crisp white panels (`#ffffff`), pure neutral ink (`#09090b` / `#52525b`), clean gray borders (`#e4e4e7` / `#d4d4d8`), and monochrome black CTA/accent (`#18181b` / `#27272a`).
  - **Dark Mode:** Deep neutral obsidian canvas (`#09090b` / `#141416`) with crisp neutral white ink (`#fafafa` / `#a1a1aa`), clean zinc borders (`#27272a` / `#3f3f46`), and high-contrast monochrome CTA (`#fafafa` fill with `#09090b` ink).
- **Prohibited AI visual tropes:**
  - Never introduce default Tailwind Indigo/violet accents (`#4f46e5`, `#6366f1`, `#818cf8`, `#eef2ff`, `#c7d2fe`).
  - Never introduce purple-to-cyan gradients or warm beige/brownish chrome tinting.
  - Never use blue-tinted slate grays (`#0f172a`, `#0b0e14`, `#131720`, `#526075`) for neutral chrome or typography.
  - Never add colored neon glow shadows (`0 0 24px rgb(79 70 229 / ...)`); keep elevation shadows subtle and neutral (`rgb(9 9 11 / ...)`).
- **Data-first color:** Keep colors reserved for Gantt timeline/member bars, Kanban statuses/tags, danger/overdue (red), warning (amber), and success (emerald/green).
