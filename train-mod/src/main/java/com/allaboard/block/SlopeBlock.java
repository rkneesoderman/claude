package com.allaboard.block;

/**
 * Sloped "nose" block for streamlined train fronts (bullet-train noses, cab fronts, rounded roofs).
 * Its low edge points toward the player who places it, so you build a nose by facing the train.
 */
public class SlopeBlock extends FacingShapeBlock {
    public SlopeBlock(Properties props) {
        super(props, false,
                new double[]{0, 0, 0, 16, 4, 16},
                new double[]{0, 4, 4, 16, 8, 16},
                new double[]{0, 8, 8, 16, 12, 16},
                new double[]{0, 12, 12, 16, 16, 16});
    }

    @Override
    public boolean useShapeForLightOcclusion(net.minecraft.world.level.block.state.BlockState state) {
        return true;
    }
}
