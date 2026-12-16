// ---------------------------------------------------------------
//  Poolrooms settings. Lines with [ ] are editable in-game:
//  Video Settings > Shaders > Shader Options.
// ---------------------------------------------------------------

#define BRIGHTNESS 1.15           // [0.8 0.9 1.0 1.15 1.3 1.5]
#define INDOOR_LIGHT 0.75         // [0.3 0.5 0.6 0.75 0.9 1.0]
#define TIMELESS                  // Same soft light day and night, like the Poolrooms
#define SUN_STRENGTH 0.25         // [0.0 0.1 0.25 0.4 0.6]

#define TILES                     // Draw pool tiles on white blocks (quartz, white concrete, calcite...)
#define TILES_PER_BLOCK 4         // [2 3 4 6 8]
#define GROUT_WIDTH 0.06          // [0.03 0.06 0.1 0.15]
#define TILE_GLOSS 0.25           // [0.0 0.1 0.25 0.4 0.6]

#define WATER_CLARITY 1.0         // [0.4 0.7 1.0 1.5 2.5]
#define WATER_WAVES 1.0           // [0.0 0.5 1.0 1.5 2.0]
#define CAUSTICS                  // Rippling light patterns under water
#define CAUSTIC_STRENGTH 0.6      // [0.2 0.4 0.6 0.9 1.2]
#define REFLECTIONS               // Screen-space reflections on water and tiles
#define SSR_STEPS 24              // [12 16 24 32 48]

#define HAZE 1.0                  // [0.0 0.5 1.0 1.5 2.5]
#define BLOOM 0.6                 // [0.0 0.3 0.6 0.9 1.2]
#define CHROMATIC_ABERRATION 0.6  // [0.0 0.3 0.6 1.0 1.5]
#define GRAIN 0.4                 // [0.0 0.2 0.4 0.7 1.0]
#define VIGNETTE 0.35             // [0.0 0.2 0.35 0.5 0.7]

const float sunPathRotation = -20.0;   // [-40.0 -20.0 0.0 20.0 40.0]
