// ---------------------------------------------------------------
//  Toon Shader settings. Every line with [ ] is editable in-game:
//  Options > Video Settings > Shaders > Shader Options.
// ---------------------------------------------------------------

#define LIGHT_BANDS 3            // [2 3 4 5 6]
#define BAND_SOFTNESS 0.04       // [0.0 0.02 0.04 0.08 0.12]
#define SHADOWS                  // Sharp cartoon shadows from the sun and moon
#define RIM_LIGHT                // Bright edge on the lit side of objects
#define RIM_STRENGTH 0.25        // [0.1 0.15 0.25 0.35 0.5]

#define OUTLINES                 // Ink outlines around shapes
#define OUTLINE_WIDTH 1.0        // [0.5 1.0 1.5 2.0 3.0]
#define OUTLINE_DARKNESS 0.15    // [0.0 0.1 0.15 0.25 0.4]
#define OUTLINE_DEPTH_SENSITIVITY 1.0   // [0.5 1.0 1.5 2.0]
#define OUTLINE_NORMAL_SENSITIVITY 1.0  // [0.5 1.0 1.5 2.0]

#define FLAT_AO                  // Turn vanilla smooth AO into one hard step

#define SATURATION 1.25          // [0.8 1.0 1.1 1.25 1.4 1.6]
#define POSTERIZE_LEVELS 0       // [0 4 6 8 12 16]
#define CEL_SKY                  // Banded, stepped sky gradient
#define SKY_BANDS 6              // [3 4 6 8 12]

const int shadowMapResolution = 2048;   // [1024 2048 4096]
const float shadowDistance = 96.0;      // [64.0 96.0 128.0 192.0]
const float sunPathRotation = -30.0;    // [-45.0 -30.0 -15.0 0.0 15.0 30.0]
