package dev.easyedit;

import java.util.ArrayDeque;
import java.util.Deque;
import java.util.HashMap;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import net.fabricmc.fabric.api.networking.v1.ServerPlayNetworking;
import net.minecraft.core.BlockPos;
import net.minecraft.server.level.ServerPlayer;

/** Per-player state: selection, clipboard and undo history. */
public class PlayerSession {
	static final int HISTORY = 40;
	private static final Map<UUID, PlayerSession> SESSIONS = new HashMap<>();

	public BlockPos pos1, pos2;
	public Clipboard clipboard;
	final Deque<EditSession> undo = new ArrayDeque<>();
	final Deque<EditSession> redo = new ArrayDeque<>();

	public static PlayerSession of(ServerPlayer player) {
		return SESSIONS.computeIfAbsent(player.getUUID(), u -> new PlayerSession());
	}

	public static void forget(UUID id) {
		SESSIONS.remove(id);
	}

	public boolean hasSelection() {
		return pos1 != null && pos2 != null;
	}

	public BlockPos min() {
		return new BlockPos(Math.min(pos1.getX(), pos2.getX()), Math.min(pos1.getY(), pos2.getY()), Math.min(pos1.getZ(), pos2.getZ()));
	}

	public BlockPos max() {
		return new BlockPos(Math.max(pos1.getX(), pos2.getX()), Math.max(pos1.getY(), pos2.getY()), Math.max(pos1.getZ(), pos2.getZ()));
	}

	public long volume() {
		BlockPos a = min(), b = max();
		return (long) (b.getX() - a.getX() + 1) * (b.getY() - a.getY() + 1) * (b.getZ() - a.getZ() + 1);
	}

	public void remember(EditSession edit) {
		if (edit.changed() == 0) return;
		undo.push(edit);
		while (undo.size() > HISTORY) undo.removeLast();
		redo.clear();
	}

	public void sync(ServerPlayer player) {
		if (!ServerPlayNetworking.canSend(player, SelectionPayload.TYPE)) return;
		Optional<BlockPos> cmin = Optional.empty(), cmax = Optional.empty();
		if (clipboard != null && !clipboard.entries.isEmpty()) {
			cmin = Optional.of(clipboard.min());
			cmax = Optional.of(clipboard.max());
		}
		ServerPlayNetworking.send(player, new SelectionPayload(Optional.ofNullable(pos1), Optional.ofNullable(pos2), cmin, cmax));
	}
}
