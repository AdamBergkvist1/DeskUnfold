# DeskUnfold

A Windows app that replaces plain desktop folders with groups that unfold as a frosted-glass popup showing the group's apps and files.

## Language

**Group**:
A named collection of items, backed one-to-one by a real folder on disk. What is in the folder is what is in the group.
_Avoid_: Fence, stack, category

**Group folder**:
The real folder on disk that backs a group.
_Avoid_: Source folder

**Item**:
One thing shown inside a group's popup: a shortcut, app or file that lives in the group folder.
_Avoid_: Entry, tile, app (an item is not always an app)

**Popup**:
The frosted-glass panel, tinted in the group's color, that unfolds to show a group's items.
_Avoid_: Window, flyout, panel

**Group shortcut**:
The desktop shortcut that opens a group's popup.
_Avoid_: Group icon, launcher

**Group symbol**:
The small pictogram that identifies a group, e.g. a game controller for "Spel". Guessed from the group's name, or picked from a curated set.
_Avoid_: Group icon (ambiguous with item icons)

**Item icon**:
The item's own icon as Windows shows it, e.g. Steam's logo.
_Avoid_: Symbol

**Style pack**:
A named, selectable look covering icon style, glass treatment and the color palette groups are tinted from, e.g. "colored glass".
_Avoid_: Theme, skin

**Onboarding**:
The first-run flow: pick group folders, pick a style pack, done.
_Avoid_: Setup wizard
