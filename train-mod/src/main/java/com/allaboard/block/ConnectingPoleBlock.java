package com.allaboard.block;

import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.world.item.context.BlockPlaceContext;
import net.minecraft.world.level.BlockGetter;
import net.minecraft.world.level.LevelAccessor;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.PipeBlock;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.block.state.StateDefinition;
import net.minecraft.world.level.block.state.properties.BooleanProperty;
import net.minecraft.world.phys.shapes.CollisionContext;
import net.minecraft.world.phys.shapes.Shapes;
import net.minecraft.world.phys.shapes.VoxelShape;

import java.util.HashMap;
import java.util.Map;

/**
 * A grab pole / handrail that joins up with neighbouring poles and with solid blocks in all six directions,
 * so you can run poles floor-to-ceiling, along the ceiling, or bend them around corners.
 * A pole with nothing beside it stands up as a vertical post.
 */
public class ConnectingPoleBlock extends Block {
    private static final Map<Direction, BooleanProperty> PROPS = PipeBlock.PROPERTY_BY_DIRECTION;
    private final Map<BlockState, VoxelShape> shapes = new HashMap<>();

    public ConnectingPoleBlock(Properties props) {
        super(props);
        BlockState state = stateDefinition.any();
        for (BooleanProperty p : PROPS.values()) {
            state = state.setValue(p, false);
        }
        registerDefaultState(state.setValue(PipeBlock.UP, true).setValue(PipeBlock.DOWN, true));
        for (BlockState s : stateDefinition.getPossibleStates()) {
            shapes.put(s, buildShape(s));
        }
    }

    @Override
    protected void createBlockStateDefinition(StateDefinition.Builder<Block, BlockState> builder) {
        builder.add(PipeBlock.NORTH, PipeBlock.EAST, PipeBlock.SOUTH, PipeBlock.WEST, PipeBlock.UP, PipeBlock.DOWN);
    }

    @Override
    public BlockState getStateForPlacement(BlockPlaceContext ctx) {
        return connections(defaultBlockState(), ctx.getLevel(), ctx.getClickedPos());
    }

    @Override
    @SuppressWarnings("deprecation")
    public BlockState updateShape(BlockState state, Direction dir, BlockState neighbor, LevelAccessor level,
                                  BlockPos pos, BlockPos neighborPos) {
        return connections(state, level, pos);
    }

    private BlockState connections(BlockState state, BlockGetter level, BlockPos pos) {
        boolean anySide = false;
        for (Direction dir : Direction.values()) {
            boolean c = connects(level, pos, dir);
            state = state.setValue(PROPS.get(dir), c);
            if (dir.getAxis().isHorizontal() && c) {
                anySide = true;
            }
        }
        if (!anySide) {
            // A free-standing pole is a vertical post.
            state = state.setValue(PipeBlock.UP, true).setValue(PipeBlock.DOWN, true);
        }
        return state;
    }

    private static boolean connects(BlockGetter level, BlockPos pos, Direction dir) {
        BlockPos other = pos.relative(dir);
        BlockState state = level.getBlockState(other);
        return state.getBlock() instanceof ConnectingPoleBlock || state.isFaceSturdy(level, other, dir.getOpposite());
    }

    @Override
    public VoxelShape getShape(BlockState state, BlockGetter level, BlockPos pos, CollisionContext ctx) {
        return shapes.get(state);
    }

    private static VoxelShape buildShape(BlockState state) {
        double lo = 7 / 16.0, hi = 9 / 16.0;
        VoxelShape shape = Shapes.box(lo, lo, lo, hi, hi, hi);
        for (Direction dir : Direction.values()) {
            if (!state.getValue(PROPS.get(dir))) {
                continue;
            }
            double x1 = lo, y1 = lo, z1 = lo, x2 = hi, y2 = hi, z2 = hi;
            switch (dir) {
                case NORTH -> z1 = 0;
                case SOUTH -> z2 = 1;
                case WEST -> x1 = 0;
                case EAST -> x2 = 1;
                case DOWN -> y1 = 0;
                case UP -> y2 = 1;
            }
            shape = Shapes.or(shape, Shapes.box(x1, y1, z1, x2, y2, z2));
        }
        return shape.optimize();
    }
}
