package com.allaboard;

import net.minecraft.world.level.material.MapColor;

/**
 * Every train style the mod ships. Each livery gets a full set of blocks:
 * body (striped), plain body, body slab, roof, roof slab, window, door, nose slope and seat.
 * Keep this list in sync with LIVERIES in tools/generate_assets.py.
 */
public enum Livery {
    SHINKANSEN("shinkansen", MapColor.SNOW),
    STREETCAR("streetcar", MapColor.COLOR_RED),
    METRA("metra", MapColor.METAL),
    AMTRAK("amtrak", MapColor.METAL),
    SUBWAY("subway", MapColor.METAL),
    LIGHT_RAIL("light_rail", MapColor.COLOR_GREEN),
    HERITAGE("heritage", MapColor.CRIMSON_NYLIUM),
    FREIGHT("freight", MapColor.COLOR_BROWN),
    DIESEL("diesel", MapColor.COLOR_YELLOW),
    MONORAIL("monorail", MapColor.COLOR_CYAN);

    private final String id;
    private final MapColor mapColor;

    Livery(String id, MapColor mapColor) {
        this.id = id;
        this.mapColor = mapColor;
    }

    public String id() {
        return id;
    }

    public MapColor mapColor() {
        return mapColor;
    }
}
