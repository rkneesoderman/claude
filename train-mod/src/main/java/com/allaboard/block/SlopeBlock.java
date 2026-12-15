package com.allaboard.block;

import net.minecraft.world.level.block.state.BlockState;

/**
 * Sloped "nose" block for streamlined train fronts (bullet-train noses, cab fronts).
 * Its low edge points toward the player who places it, so you build a nose by facing the train.
 * The model is a fine 8-step slope; the shapes here match it.
 */
public class SlopeBlock extends FacingShapeBlock {
    /** Column heights (pixels) of the 8 two-pixel slices from the front (z=0) to the back of the block. */
    static final double[] SLOPE = {2, 4, 6, 8, 10, 12, 14, 16};
    /** A quarter circle: the rounded edge where a train's side meets its roof. */
    static final double[] ROUNDED = {5.5, 9.5, 11.5, 13, 14.5, 15, 15.5, 16};

    public SlopeBlock(Properties props) {
        this(props, SLOPE);
    }

    SlopeBlock(Properties props, double[] heights) {
        super(props, false, columns(heights));
    }

    private static double[][] columns(double[] heights) {
        double[][] boxes = new double[heights.length][];
        for (int i = 0; i < heights.length; i++) {
            boxes[i] = new double[]{0, 0, i * 2, 16, heights[i], i * 2 + 2};
        }
        return boxes;
    }

    @Override
    public boolean useShapeForLightOcclusion(BlockState state) {
        return true;
    }

    /** Rounded roof edge: place it on top of the side wall, facing outward, to round off the roof line. */
    public static class RoundedEdge extends SlopeBlock {
        public RoundedEdge(Properties props) {
            super(props, ROUNDED);
        }
    }
}
