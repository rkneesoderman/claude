package com.allaboard.block;

import net.minecraft.core.BlockPos;
import net.minecraft.world.entity.vehicle.AbstractMinecart;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.PoweredRailBlock;
import net.minecraft.world.level.block.state.BlockState;

/** Powered (booster) version of a track style: speeds minecarts up when given redstone power. Straight only. */
public class PoweredTrackBlock extends PoweredRailBlock {
    private final float maxSpeed;

    public PoweredTrackBlock(Properties props, float maxSpeed) {
        super(props, false);
        this.maxSpeed = maxSpeed;
    }

    @Override
    public float getRailMaxSpeed(BlockState state, Level level, BlockPos pos, AbstractMinecart cart) {
        return maxSpeed;
    }
}
