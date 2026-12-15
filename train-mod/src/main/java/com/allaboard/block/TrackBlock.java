package com.allaboard.block;

import net.minecraft.core.BlockPos;
import net.minecraft.world.entity.vehicle.AbstractMinecart;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.RailBlock;
import net.minecraft.world.level.block.state.BlockState;

/**
 * A working railway track: minecarts ride it, it curves and slopes and joins up with vanilla rails.
 * Faster track styles let minecarts reach a higher top speed.
 */
public class TrackBlock extends RailBlock {
    private final float maxSpeed;

    public TrackBlock(Properties props, float maxSpeed) {
        super(props);
        this.maxSpeed = maxSpeed;
    }

    @Override
    public float getRailMaxSpeed(BlockState state, Level level, BlockPos pos, AbstractMinecart cart) {
        return maxSpeed;
    }
}
