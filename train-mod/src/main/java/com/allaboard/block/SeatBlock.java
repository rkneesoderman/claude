package com.allaboard.block;

import com.allaboard.entity.SeatEntity;
import net.minecraft.core.BlockPos;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.InteractionResult;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.phys.AABB;
import net.minecraft.world.phys.BlockHitResult;

import java.util.List;

/** A train seat you can sit in by right-clicking it with an empty hand. */
public class SeatBlock extends FacingShapeBlock {
    /** Height of the seat entity above the block's base, in blocks. */
    public static final double SIT_HEIGHT = 0.3;

    public SeatBlock(Properties props) {
        super(props, false,
                new double[]{1, 0, 1, 15, 8, 15},     // base and cushion
                new double[]{1, 8, 12, 15, 20, 15});  // backrest
    }

    @Override
    @SuppressWarnings("deprecation")
    public InteractionResult use(BlockState state, Level level, BlockPos pos, Player player,
                                 InteractionHand hand, BlockHitResult hit) {
        if (player.isShiftKeyDown() || player.isPassenger() || !player.getItemInHand(hand).isEmpty()) {
            return InteractionResult.PASS;
        }
        if (level.isClientSide) {
            return InteractionResult.SUCCESS;
        }
        List<SeatEntity> seats = level.getEntitiesOfClass(SeatEntity.class, new AABB(pos));
        if (seats.stream().anyMatch(s -> !s.getPassengers().isEmpty())) {
            return InteractionResult.FAIL; // someone is already sitting here
        }
        seats.forEach(SeatEntity::discard);
        SeatEntity seat = new SeatEntity(level, pos, state.getValue(FACING));
        level.addFreshEntity(seat);
        player.startRiding(seat);
        return InteractionResult.CONSUME;
    }
}
