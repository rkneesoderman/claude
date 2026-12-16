package dev.easyedit;

import java.util.Optional;
import net.minecraft.core.BlockPos;
import net.minecraft.network.RegistryFriendlyByteBuf;
import net.minecraft.network.codec.ByteBufCodecs;
import net.minecraft.network.codec.StreamCodec;
import net.minecraft.network.protocol.common.custom.CustomPacketPayload;

/** Server -> client: the player's selection corners and clipboard, so the client can draw them. */
public record SelectionPayload(Optional<BlockPos> pos1, Optional<BlockPos> pos2,
		Optional<BlockPos> clipMin, Optional<BlockPos> clipMax) implements CustomPacketPayload {

	public static final Type<SelectionPayload> TYPE = new Type<>(EasyEdit.id("selection"));

	private static final StreamCodec<io.netty.buffer.ByteBuf, Optional<BlockPos>> OPT_POS = ByteBufCodecs.optional(BlockPos.STREAM_CODEC);

	public static final StreamCodec<RegistryFriendlyByteBuf, SelectionPayload> CODEC = StreamCodec.composite(
			OPT_POS, SelectionPayload::pos1,
			OPT_POS, SelectionPayload::pos2,
			OPT_POS, SelectionPayload::clipMin,
			OPT_POS, SelectionPayload::clipMax,
			SelectionPayload::new);

	@Override
	public Type<? extends CustomPacketPayload> type() {
		return TYPE;
	}
}
