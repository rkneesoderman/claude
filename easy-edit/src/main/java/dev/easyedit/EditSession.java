package dev.easyedit;

import java.util.LinkedHashMap;
import java.util.Map;
import net.minecraft.core.BlockPos;
import net.minecraft.server.level.ServerLevel;

/** Collects block changes so they can be undone and redone as one step. */
public class EditSession {
	final ServerLevel level;
	final Map<BlockPos, Snap> before = new LinkedHashMap<>();
	final Map<BlockPos, Snap> after = new LinkedHashMap<>();

	public EditSession(ServerLevel level) {
		this.level = level;
	}

	public void set(BlockPos pos, Snap snap) {
		BlockPos p = pos.immutable();
		if (!level.isInWorldBounds(p)) return;
		Snap old = before.get(p);
		if (old == null) {
			old = Snap.capture(level, p);
			if (old.sameAs(snap)) return;
			before.put(p, old);
		}
		after.put(p, snap);
		snap.place(level, p);
	}

	public int changed() {
		return after.size();
	}

	public void undo() {
		before.forEach((p, s) -> s.place(level, p));
	}

	public void redo() {
		after.forEach((p, s) -> s.place(level, p));
	}
}
