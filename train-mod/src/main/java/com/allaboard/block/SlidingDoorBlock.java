package com.allaboard.block;

import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.world.level.BlockGetter;
import net.minecraft.world.level.block.DoorBlock;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.block.state.properties.BlockSetType;
import net.minecraft.world.level.block.state.properties.DoorHingeSide;
import net.minecraft.world.phys.shapes.CollisionContext;
import net.minecraft.world.phys.shapes.VoxelShape;

/**
 * A train door that slides sideways into the wall instead of swinging. Placement, pairing, redstone and
 * sounds work like a normal door; when open, only a thin edge stays in the doorway. Two doors placed side
 * by side slide apart, like real train doors.
 */
public class SlidingDoorBlock extends DoorBlock {
    // Drawn for facing=east, the frame vanilla door models use; the hinge (pocket) side is z=0 for LEFT.
    private static final double[] CLOSED = {0, 0, 0, 2, 16, 16};
    private static final double[] OPEN_LEFT = {0, 0, 0, 2, 16, 2};
    private static final double[] OPEN_RIGHT = {0, 0, 14, 2, 16, 16};

    public SlidingDoorBlock(Properties props, BlockSetType type) {
        super(props, type);
    }

    @Override
    public VoxelShape getShape(BlockState state, BlockGetter level, BlockPos pos, CollisionContext ctx) {
        double[] box = !state.getValue(OPEN) ? CLOSED
                : state.getValue(HINGE) == DoorHingeSide.LEFT ? OPEN_LEFT : OPEN_RIGHT;
        return ShapeUtil.rotate(box, quarterTurnsFromEast(state.getValue(FACING)));
    }

    private static int quarterTurnsFromEast(Direction facing) {
        return switch (facing) {
            case SOUTH -> 1;
            case WEST -> 2;
            case NORTH -> 3;
            default -> 0;
        };
    }
}
