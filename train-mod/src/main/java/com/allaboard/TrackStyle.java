package com.allaboard;

/**
 * Railway track styles. Each gets a normal track (curves and slopes) and a powered booster track.
 * Keep this list in sync with TRACKS in tools/generate_assets.py.
 */
public enum TrackStyle {
    STANDARD("track", 0.4f),
    CONCRETE("concrete_track", 0.6f),
    SLAB("slab_track", 0.8f),
    STREET("street_track", 0.4f),
    SUBWAY("subway_track", 0.5f);

    private final String id;
    private final float maxSpeed;

    TrackStyle(String id, float maxSpeed) {
        this.id = id;
        this.maxSpeed = maxSpeed;
    }

    public String id() {
        return id;
    }

    /** Top speed in blocks per tick; vanilla rails are 0.4. */
    public float maxSpeed() {
        return maxSpeed;
    }
}
