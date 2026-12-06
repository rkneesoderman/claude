# The Gorillooms

A found-footage style Backrooms exploration game made in **Unreal Engine 5.8** with Claude. It has a VHS camera look: tape grain, lens effects, handheld shake and motion blur, each toggled from the menu.

## Levels

- **Level 0**: yellow wallpaper, humming fluorescent lights, and endless office rooms.
- **Level 37, the Poolrooms**: white tiled pools in warm daylight. It has curved walls, round portholes, a serpentine arrival corridor, and a lazy river with half-sunk doorways.
- **Grassrooms**: open sky, white walls, glassless windows and curved halls.

From the title menu, hover over a level to see its photo, then click the photo to jump straight into that view.

## How to run

1. Install Unreal Engine 5.8 from the Epic Games Launcher.
2. Double-click `TheGorillooms.uproject`.
3. Press Play, or package the game from Platforms.

## What's in here

- `Content/`: maps, materials, meshes, blueprints and UI.
- `Config/`: project settings.
- `Scripts/`: the Unreal Editor Python scripts that build each level procedurally (`build_*.py`).

Unreal regenerates `Binaries`, `Intermediate`, `Saved` and `DerivedDataCache` itself, so they aren't included.