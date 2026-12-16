# Easy Edit — WorldEdit, but easy

A Fabric mod for building big things fast. You select an area with a wand you
can aim from far away, **see** the selection as a glowing box, then press a
button in a menu: fill, replace, walls, copy, paste, rotate, stack, spheres,
undo and more. No commands to memorise (though they're all there).

**Minecraft 1.21.1 · Fabric Loader 0.16+ · Fabric API · Java 21**

## Install

1. Install [Fabric](https://fabricmc.net/use/) for Minecraft 1.21.1 and put
   [Fabric API](https://modrinth.com/mod/fabric-api) for 1.21.1 in `.minecraft/mods/`.
2. Put `release/EasyEdit-1.0.0+mc1.21.1.jar` in `.minecraft/mods/` (or unzip
   `release/EasyEdit-mod.zip` if your browser won't download a `.jar`).
3. On a server, the server needs the mod too. You need operator permission
   (cheats on in single player).

## How to use

1. Get the **Edit Wand**: Creative inventory → *Tools & Utilities*, or `/ee wand`.
2. **Left click** a block for corner 1 (yellow), **right click** for corner 2
   (pink). It works **up to 256 blocks away**: aim, click, done. A white box
   shows what you're aiming at. **Sneak** while clicking to pick the empty
   space in front of the face instead, which helps when building in mid-air.
3. The selection glows blue, and the top-left panel shows its size.
4. Press **B** to open the menu. Type a block (or hold one in your off hand,
   or press *Pick looked-at*), then press a button.
5. Made a mistake? Press **Z** to undo and **Y** to redo (40 steps).

### What the buttons do

| Button | |
| --- | --- |
| **Fill / Clear** | Fill the selection with the block, or with air. |
| **Replace** | Swap one block for another (put the old one in *Replace*). |
| **Walls / Hollow Box** | Just the four sides, or the sides plus floor and ceiling. |
| **Copy / Cut / Paste** | Copies are relative to where you stand. With the wand in hand, an **orange box shows where a paste will land** before you paste. *Paste (no air)* keeps what's already there. After pasting, the pasted area is selected. |
| **Rotate 90° / Flip** | Turn or mirror the clipboard (flip goes the way you're looking). |
| **Stack ×N** | Repeat the selection N times in the direction you're looking (up and down too), for long walls, towers and bridges. |
| **Move N** | Move the blocks N blocks the way you look. |
| **Grow / Shrink / Shift N** | Resize or slide the selection box the way you look. |
| **Sphere / Dome/Shell / Cylinder / Tube** | Shapes with radius N, centred on corner 1 (or you). Cylinders are N tall. |
| **Undo / Redo / Deselect / Corners Here / Get Wand** | |

Chests keep their contents when copied, moved, undone or redone.

### Commands

Everything in the menu is an `/ee` command (or `/easyedit`), with tab-completion:

```
/ee wand                     /ee pos1 [x y z]   /ee pos2 [x y z]   /ee deselect   /ee size
/ee set <block>              /ee replace <from> <to>               /ee clear
/ee walls <block>            /ee outline <block>
/ee sphere <block> <radius> [hollow]          /ee cylinder <block> <radius> <height> [hollow]
/ee copy   /ee cut   /ee paste [skipair]      /ee rotate <90|180|270>   /ee flip
/ee stack <count>   /ee move <distance>       /ee expand|contract|shift <amount>
/ee undo   /ee redo
```

Blocks take states too: `/ee set oak_stairs[facing=east]`.

## Notes

- Edits skip neighbour updates (like WorldEdit), so water you place stays
  still and sand doesn't fall until something nearby changes.
- One edit can touch up to 2,000,000 blocks.
- Keys can be changed under *Controls → Easy Edit*.

## Build from source

```bash
./gradlew build
```

The jar is written to `build/libs/`. The build reads Maven Central through
Google's mirror because the main server rate-limits busy machines.

The mod compiles against Minecraft 1.21.1 but hasn't been tested in a running
game yet.
