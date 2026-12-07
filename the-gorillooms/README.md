# The Gorillooms

A found-footage style Backrooms exploration game made in **Unreal Engine 5.8** with Claude. It has a VHS camera look: tape grain, lens effects, handheld shake and motion blur, each toggled from the menu.

## Levels

- **Level 0**: yellow wallpaper, humming fluorescent lights, and endless office rooms.
- **Level 37, the Poolrooms**: white tiled pools in warm daylight. It has curved walls, round portholes, a serpentine arrival corridor, and a lazy river with half-sunk doorways.
- **Grassrooms**: open sky, white walls, glassless windows and curved halls.
- **Night Spa**: a dark spa of black mosaic. It has a blue-lit pool, a waterfall onto a stone seat and a glowing water wall, with a sauna and cold plunge through the side door.
- **Palm River**: a lazy river looping through a tall white-tiled hall, with palms in blue mosaic planters, oval sky windows, skylights and drifting inner tubes.
- **Ocean Pool**: a blue-tiled pool with pink coping and a lone chair, open to the sea.
- **Lap Hall**: a long, quiet hallway lap pool that glows cyan at the far end.

From the title menu, hover over a level to see its photo. For Level 37 and the Grassrooms, click the photo to jump straight into that view. For the other levels, click the level's button.

## How to run

1. Install Unreal Engine 5.8 from the Epic Games Launcher.
2. Double-click `TheGorillooms.uproject`.
3. Press Play, or package the game from Platforms.

## What's in here

- `Content/`: maps, materials, meshes, blueprints and UI.
- `Config/`: project settings.
- `Scripts/`: the Unreal Editor Python scripts that build each level procedurally (`build_*.py`).

Unreal regenerates `Binaries`, `Intermediate`, `Saved` and `DerivedDataCache` itself, so they aren't included.