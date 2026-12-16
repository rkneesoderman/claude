package dev.easyedit;

import net.minecraft.core.BlockPos;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.world.Clearable;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.entity.BlockEntity;
import net.minecraft.world.level.block.state.BlockState;

/** A block and (for chests, signs, ...) its block-entity data. */
public record Snap(BlockState state, CompoundTag nbt) {
	public static final Snap AIR = new Snap(Blocks.AIR.defaultBlockState(), null);

	/** No neighbour updates (water won't flow, sand won't fall) and no item drops. */
	static final int FLAGS = Block.UPDATE_CLIENTS | Block.UPDATE_SUPPRESS_DROPS;

	public static Snap of(BlockState state) {
		return new Snap(state, null);
	}

	public static Snap capture(ServerLevel level, BlockPos pos) {
		BlockState state = level.getBlockState(pos);
		BlockEntity be = level.getBlockEntity(pos);
		return new Snap(state, be == null ? null : be.saveWithoutMetadata(level.registryAccess()));
	}

	public void place(ServerLevel level, BlockPos pos) {
		// Empty chests etc. first so replacing them doesn't spill their items (like /fill does).
		Clearable.tryClear(level.getBlockEntity(pos));
		level.setBlock(pos, state, FLAGS);
		if (nbt != null) {
			BlockEntity be = BlockEntity.loadStatic(pos, state, nbt, level.registryAccess());
			if (be != null) level.setBlockEntity(be);
		}
	}

	public Snap withState(BlockState newState) {
		return new Snap(newState, nbt);
	}

	public boolean sameAs(Snap other) {
		return state == other.state && nbt == null && other.nbt == null;
	}
}
