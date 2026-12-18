# Arcade quality baseline

Requested by Mr. Dopp, 2026-12-18: new arcade games must be at least as good as Sprite Rider, Sprite Run and similar
top games. Going above that is welcome. Going below it is not. The checks below are how to meet that bar.

1. **Card icon** (`art/<game>.png`): 1254 x 1254, transparent, glossy 3D-rendered look, one bold subject that reads at
   80 px. No flat vector shapes or emoji. Check it on `/arcade/` next to its neighbours.
2. **Characters and objects**: use the house art in `sprites/` or new renders that match it, not flat canvas drawings.
3. **World**: rendered or textured ground, walls and props with shadows.
4. **Motion**: characters run, lean and react to hits; effects for shots, pickups and wins.
5. **Difficulty**: beginners should win or clearly progress in their first few plays, then it gets harder gradually.
   Measure it with simulated matches (see `tools/test_sprite_brawl.js`).
6. **Menu**: Play button visible without scrolling at 1366 x 660, and the next unlock or goal shown.
7. **Speed**: about 60 fps, with an automatic low-effects mode for slow Chromebooks. Check phone size too.

## Making matching art

`tools/arcade_art/` holds the Sprite Brawl art scripts (Blender through `pip install bpy`). From a scratch folder with an
`out/` folder in it, run: `assets.py out`, `grade.py`, `heroes.js`, `grade.py`, `card.js`, `pack.py`.
