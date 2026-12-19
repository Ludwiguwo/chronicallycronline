# Companion interface

The [player workflows](player-workflows.md) describe what each tool should
make possible. Check the first viewport with the title covered. The player
should recognize the activity, see a useful value or next choice, and know
what to press.

## Layout

- The shell supplies the title and favorite control. Today supplies its own
  heading. Use the first row of the tool for its primary interaction.
- Keep comparable numbers in columns, align prices to the right, and keep
  the units visible. Use portraits to connect spawns, slots to arrange gear,
  and a receipt to explain a sale. Reserve separate surfaces for different
  jobs. Use dividers within lists.
- Below 981 px the rail gives way to a bottom dock. Its height, including
  the safe area, is `var(--dock)`. Use that value for the bottom offset of
  sticky controls. Favorites follow the player's saved order. The first
  three fit on the dock and Tools exposes the full list.
- At phone widths, put the action and key value on the item row. Keep
  secondary controls in details. Every hover action needs a touch path.

## Shared styles

Use [index.css](../src/index.css) for theme colors, type and controls.
The shell uses a darker navigation layer in both themes. Inter uses
tabular figures. Source Serif 4 identifies the wordmark.

| Purpose | Shared styles |
| --- | --- |
| Page, list and hover backgrounds | `--bg-canvas`, `--bg-surface`, `--bg-hover` |
| Primary, supporting and contextual text | `--ink-1`, `--ink-2`, `--ink-3` |
| Dividers and control edges | `--border-1`, `--border-2` |
| Primary action and selected item | `.btn.primary`, `--accent-ink`, `--accent-soft` |
| Positive and negative changes | `.positive`, `.negative`, plus signs or words |
| Secondary action and icon control | `.btn`, `.btn.ghost`, `.icon-btn` with an accessible name |

## Artwork

Match objects across views with the same verified game image.
Use `ToolArt` with a tool ID for navigation, `BossPortrait` with the exact
boss name for spawns and `ItemIcon` with a market ID for listed items.
Set `--art-size` on a parent for tool icons or pass a numeric `size` to
portraits and item icons. Show a name alongside item artwork. Test with
images blocked and maintain the [artwork register](artwork.md).
