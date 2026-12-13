package com.allaboard.block;

import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.world.level.BlockGetter;
import net.minecraft.world.level.block.RotatedPillarBlock;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.phys.shapes.CollisionContext;
import net.minecraft.world.phys.shapes.Shapes;
import net.minecraft.world.phys.shapes.VoxelShape;

/** A thin pole along any axis: grab poles, handrails, overhead catenary wire, masts. */
public class PoleBlock extends RotatedPillarBlock {
    private final VoxelShape x, y, z;

    public PoleBlock(Properties props, double thicknessPx) {
        super(props);
        double lo = (8 - thicknessPx / 2) / 16, hi = (8 + thicknessPx / 2) / 16;
        this.x = Shapes.box(0, lo, lo, 1, hi, hi);
        this.y = Shapes.box(lo, 0, lo, hi, 1, hi);
        this.z = Shapes.box(lo, lo, 0, hi, hi, 1);
    }

    @Override
    public VoxelShape getShape(BlockState state, BlockGetter level, BlockPos pos, CollisionContext ctx) {
        Direction.Axis axis = state.getValue(AXIS);
        return axis == Direction.Axis.X ? x : axis == Direction.Axis.Z ? z : y;
    }
}
