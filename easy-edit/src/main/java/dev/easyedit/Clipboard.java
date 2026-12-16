package dev.easyedit;

import java.util.ArrayList;
import java.util.List;
import net.minecraft.core.BlockPos;
import net.minecraft.world.level.block.Mirror;
import net.minecraft.world.level.block.Rotation;

/** Copied blocks, stored relative to where the player stood when copying. */
public class Clipboard {
	public record Entry(BlockPos rel, Snap snap) {}

	public final List<Entry> entries;

	public Clipboard(List<Entry> entries) {
		this.entries = entries;
	}

	public Clipboard rotated(Rotation rot) {
		List<Entry> out = new ArrayList<>(entries.size());
		for (Entry e : entries) out.add(new Entry(e.rel.rotate(rot), e.snap.withState(e.snap.state().rotate(rot))));
		return new Clipboard(out);
	}

	/** Mirror across the given horizontal axis ('x' or 'z'), or upside-down for 'y'. */
	public Clipboard flipped(char axis) {
		List<Entry> out = new ArrayList<>(entries.size());
		for (Entry e : entries) {
			BlockPos r = e.rel;
			switch (axis) {
				case 'x' -> out.add(new Entry(new BlockPos(-r.getX(), r.getY(), r.getZ()), e.snap.withState(e.snap.state().mirror(Mirror.FRONT_BACK))));
				case 'z' -> out.add(new Entry(new BlockPos(r.getX(), r.getY(), -r.getZ()), e.snap.withState(e.snap.state().mirror(Mirror.LEFT_RIGHT))));
				default -> out.add(new Entry(new BlockPos(r.getX(), -r.getY(), r.getZ()), e.snap));
			}
		}
		return new Clipboard(out);
	}

	public BlockPos min() {
		int x = Integer.MAX_VALUE, y = Integer.MAX_VALUE, z = Integer.MAX_VALUE;
		for (Entry e : entries) { x = Math.min(x, e.rel.getX()); y = Math.min(y, e.rel.getY()); z = Math.min(z, e.rel.getZ()); }
		return new BlockPos(x, y, z);
	}

	public BlockPos max() {
		int x = Integer.MIN_VALUE, y = Integer.MIN_VALUE, z = Integer.MIN_VALUE;
		for (Entry e : entries) { x = Math.max(x, e.rel.getX()); y = Math.max(y, e.rel.getY()); z = Math.max(z, e.rel.getZ()); }
		return new BlockPos(x, y, z);
	}
}
