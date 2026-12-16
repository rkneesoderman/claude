package dev.easyedit;

import com.mojang.brigadier.CommandDispatcher;
import com.mojang.brigadier.arguments.IntegerArgumentType;
import com.mojang.brigadier.builder.LiteralArgumentBuilder;
import com.mojang.brigadier.context.CommandContext;
import com.mojang.brigadier.exceptions.CommandSyntaxException;
import java.util.ArrayList;
import java.util.List;
import java.util.function.Predicate;
import net.minecraft.commands.CommandBuildContext;
import net.minecraft.commands.CommandSourceStack;
import net.minecraft.commands.Commands;
import net.minecraft.commands.arguments.blocks.BlockInput;
import net.minecraft.commands.arguments.blocks.BlockStateArgument;
import net.minecraft.commands.arguments.coordinates.BlockPosArgument;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.network.chat.Component;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.server.permissions.PermissionCheck;
import net.minecraft.server.permissions.Permissions;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.block.Rotation;

import static net.minecraft.commands.Commands.argument;
import static net.minecraft.commands.Commands.literal;

/**
 * Everything is a sub-command of /ee (alias /easyedit). The client menu just sends these,
 * so they also work from chat, command blocks and on servers.
 */
public final class EditCommands {
	/** Largest number of blocks one edit may touch. */
	public static final long MAX_BLOCKS = 2_000_000;

	private interface Action {
		int run(ServerPlayer player, PlayerSession s, CommandContext<CommandSourceStack> ctx) throws CommandSyntaxException;
	}

	private static com.mojang.brigadier.Command<CommandSourceStack> act(Action a) {
		return ctx -> {
			ServerPlayer player = ctx.getSource().getPlayerOrException();
			PlayerSession s = PlayerSession.of(player);
			try {
				int r = a.run(player, s, ctx);
				s.sync(player);
				return r;
			} catch (EditException e) {
				ctx.getSource().sendFailure(Component.literal(e.getMessage()));
				return 0;
			}
		};
	}

	static final class EditException extends RuntimeException {
		EditException(String msg) { super(msg); }
	}

	private static void say(ServerPlayer p, String msg) {
		p.sendSystemMessage(Component.literal("§b[Easy Edit]§r " + msg));
	}

	private static void needSelection(PlayerSession s) {
		if (!s.hasSelection()) throw new EditException("Select an area first: left click and right click two corners with the Edit Wand.");
		if (s.volume() > MAX_BLOCKS) throw new EditException("Selection is too big (" + s.volume() + " blocks, limit " + MAX_BLOCKS + ").");
	}

	/** The direction the player looks, including straight up or down. */
	static Direction lookDir(ServerPlayer p) {
		float pitch = p.getXRot();
		if (pitch < -50) return Direction.UP;
		if (pitch > 50) return Direction.DOWN;
		return p.getDirection();
	}

	private static String fmt(BlockPos p) {
		return p.getX() + ", " + p.getY() + ", " + p.getZ();
	}

	public static void register(CommandDispatcher<CommandSourceStack> d, CommandBuildContext ctx) {
		LiteralArgumentBuilder<CommandSourceStack> root = literal("ee")
				.requires(Commands.hasPermission(new PermissionCheck.Require(Permissions.COMMANDS_GAMEMASTER)));

		// --- Selection ----------------------------------------------------
		root.then(literal("pos1")
				.executes(act((p, s, c) -> setCorner(p, s, 1, p.blockPosition())))
				.then(argument("pos", BlockPosArgument.blockPos())
						.executes(act((p, s, c) -> setCorner(p, s, 1, BlockPosArgument.getBlockPos(c, "pos"))))));
		root.then(literal("pos2")
				.executes(act((p, s, c) -> setCorner(p, s, 2, p.blockPosition())))
				.then(argument("pos", BlockPosArgument.blockPos())
						.executes(act((p, s, c) -> setCorner(p, s, 2, BlockPosArgument.getBlockPos(c, "pos"))))));
		root.then(literal("deselect").executes(act((p, s, c) -> {
			s.pos1 = s.pos2 = null;
			say(p, "Selection cleared.");
			return 1;
		})));
		root.then(literal("size").executes(act((p, s, c) -> {
			needSelection(s);
			BlockPos a = s.min(), b = s.max();
			say(p, (b.getX() - a.getX() + 1) + " × " + (b.getY() - a.getY() + 1) + " × " + (b.getZ() - a.getZ() + 1) + " = " + s.volume() + " blocks");
			return 1;
		})));
		root.then(literal("expand").then(argument("amount", IntegerArgumentType.integer(1, 1000))
				.executes(act((p, s, c) -> resize(p, s, IntegerArgumentType.getInteger(c, "amount"), false)))));
		root.then(literal("contract").then(argument("amount", IntegerArgumentType.integer(1, 1000))
				.executes(act((p, s, c) -> resize(p, s, -IntegerArgumentType.getInteger(c, "amount"), false)))));
		root.then(literal("shift").then(argument("amount", IntegerArgumentType.integer(1, 1000))
				.executes(act((p, s, c) -> resize(p, s, IntegerArgumentType.getInteger(c, "amount"), true)))));
		root.then(literal("wand").executes(act((p, s, c) -> {
			if (!p.getInventory().add(new ItemStack(EasyEdit.WAND))) throw new EditException("Your inventory is full.");
			say(p, "Left click = corner 1, right click = corner 2 (works from far away). Sneak to pick the block in front of the face. Press B for the menu.");
			return 1;
		})));

		// --- Filling ------------------------------------------------------
		root.then(literal("set").then(argument("block", BlockStateArgument.block())
				.executes(act((p, s, c) -> fillRegion(p, s, block(c, "block"), pos -> true, "Filled")))));
		root.then(literal("replace").then(argument("from", BlockStateArgument.block()).then(argument("to", BlockStateArgument.block())
				.executes(act((p, s, c) -> {
					BlockInput from = BlockStateArgument.getBlock(c, "from");
					ServerLevel lvl = (ServerLevel) p.level();
					return fillRegion(p, s, block(c, "to"), pos -> from.test(lvl, pos), "Replaced");
				})))));
		root.then(literal("clear").executes(act((p, s, c) -> fillRegion(p, s, Snap.AIR, pos -> true, "Cleared"))));
		root.then(literal("walls").then(argument("block", BlockStateArgument.block())
				.executes(act((p, s, c) -> {
					BlockPos a = s.hasSelection() ? s.min() : null, b = s.hasSelection() ? s.max() : null;
					return fillRegion(p, s, block(c, "block"), pos -> pos.getX() == a.getX() || pos.getX() == b.getX() || pos.getZ() == a.getZ() || pos.getZ() == b.getZ(), "Built walls with");
				}))));
		root.then(literal("outline").then(argument("block", BlockStateArgument.block())
				.executes(act((p, s, c) -> {
					BlockPos a = s.hasSelection() ? s.min() : null, b = s.hasSelection() ? s.max() : null;
					return fillRegion(p, s, block(c, "block"), pos -> pos.getX() == a.getX() || pos.getX() == b.getX() || pos.getZ() == a.getZ() || pos.getZ() == b.getZ()
							|| pos.getY() == a.getY() || pos.getY() == b.getY(), "Built a hollow box with");
				}))));

		// --- Shapes -------------------------------------------------------
		root.then(literal("sphere").then(argument("block", BlockStateArgument.block()).then(argument("radius", IntegerArgumentType.integer(1, 100))
				.executes(act((p, s, c) -> sphere(p, s, block(c, "block"), IntegerArgumentType.getInteger(c, "radius"), false)))
				.then(literal("hollow").executes(act((p, s, c) -> sphere(p, s, block(c, "block"), IntegerArgumentType.getInteger(c, "radius"), true)))))));
		root.then(literal("cylinder").then(argument("block", BlockStateArgument.block()).then(argument("radius", IntegerArgumentType.integer(1, 100))
				.then(argument("height", IntegerArgumentType.integer(1, 384))
						.executes(act((p, s, c) -> cylinder(p, s, block(c, "block"), IntegerArgumentType.getInteger(c, "radius"), IntegerArgumentType.getInteger(c, "height"), false)))
						.then(literal("hollow").executes(act((p, s, c) -> cylinder(p, s, block(c, "block"), IntegerArgumentType.getInteger(c, "radius"), IntegerArgumentType.getInteger(c, "height"), true))))))));

		// --- Clipboard ----------------------------------------------------
		root.then(literal("copy").executes(act((p, s, c) -> copy(p, s, false))));
		root.then(literal("cut").executes(act((p, s, c) -> copy(p, s, true))));
		root.then(literal("paste")
				.executes(act((p, s, c) -> paste(p, s, false)))
				.then(literal("skipair").executes(act((p, s, c) -> paste(p, s, true)))));
		root.then(literal("rotate").then(argument("degrees", IntegerArgumentType.integer(-270, 270))
				.executes(act((p, s, c) -> rotate(p, s, IntegerArgumentType.getInteger(c, "degrees"))))));
		root.then(literal("flip").executes(act((p, s, c) -> {
			if (s.clipboard == null) throw new EditException("Your clipboard is empty: copy something first.");
			Direction dir = lookDir(p);
			char axis = dir.getAxis() == Direction.Axis.X ? 'x' : dir.getAxis() == Direction.Axis.Z ? 'z' : 'y';
			s.clipboard = s.clipboard.flipped(axis);
			say(p, "Flipped the clipboard " + (axis == 'y' ? "upside down" : "along " + dir.getName()) + ".");
			return 1;
		})));

		// --- Moving -------------------------------------------------------
		root.then(literal("stack").then(argument("count", IntegerArgumentType.integer(1, 200))
				.executes(act((p, s, c) -> stack(p, s, IntegerArgumentType.getInteger(c, "count"))))));
		root.then(literal("move").then(argument("distance", IntegerArgumentType.integer(1, 1000))
				.executes(act((p, s, c) -> move(p, s, IntegerArgumentType.getInteger(c, "distance"))))));

		// --- History ------------------------------------------------------
		root.then(literal("undo").executes(act((p, s, c) -> {
			EditSession e = s.undo.poll();
			if (e == null) throw new EditException("Nothing to undo.");
			e.undo();
			s.redo.push(e);
			say(p, "Undid " + e.changed() + " blocks.");
			return 1;
		})));
		root.then(literal("redo").executes(act((p, s, c) -> {
			EditSession e = s.redo.poll();
			if (e == null) throw new EditException("Nothing to redo.");
			e.redo();
			s.undo.push(e);
			say(p, "Redid " + e.changed() + " blocks.");
			return 1;
		})));
		root.then(literal("sync").executes(act((p, s, c) -> 1)));

		var node = d.register(root);
		d.register(literal("easyedit").requires(node.getRequirement()).redirect(node));
	}

	private static Snap block(CommandContext<CommandSourceStack> c, String name) {
		return Snap.of(BlockStateArgument.getBlock(c, name).getState());
	}

	private static int setCorner(ServerPlayer p, PlayerSession s, int which, BlockPos pos) {
		if (which == 1) s.pos1 = pos.immutable(); else s.pos2 = pos.immutable();
		String extra = s.hasSelection() ? " (" + s.volume() + " blocks selected)" : "";
		say(p, "Corner " + which + " set to " + fmt(pos) + extra);
		return 1;
	}

	private static int resize(ServerPlayer p, PlayerSession s, int amount, boolean shift) {
		if (!s.hasSelection()) needSelection(s);
		Direction dir = lookDir(p);
		BlockPos a = s.min(), b = s.max();
		BlockPos step = new BlockPos(dir.getStepX(), dir.getStepY(), dir.getStepZ()).multiply(amount);
		if (shift) {
			a = a.offset(step);
			b = b.offset(step);
		} else if (dir.getAxisDirection() == Direction.AxisDirection.POSITIVE) {
			b = b.offset(step);
		} else {
			a = a.offset(step);
		}
		if (a.getX() > b.getX() || a.getY() > b.getY() || a.getZ() > b.getZ()) throw new EditException("The selection can't shrink any more that way.");
		s.pos1 = a;
		s.pos2 = b;
		say(p, (shift ? "Moved" : amount > 0 ? "Expanded" : "Shrunk") + " the selection " + Math.abs(amount) + " " + dir.getName() + " (" + s.volume() + " blocks)");
		return 1;
	}

	private static int fillRegion(ServerPlayer p, PlayerSession s, Snap snap, Predicate<BlockPos> where, String verb) {
		needSelection(s);
		EditSession edit = new EditSession((ServerLevel) p.level());
		for (BlockPos pos : BlockPos.betweenClosed(s.min(), s.max())) {
			if (where.test(pos)) edit.set(pos, snap);
		}
		s.remember(edit);
		say(p, verb + " " + edit.changed() + " blocks" + (snap == Snap.AIR ? "." : " with " + snap.state().getBlock().getName().getString() + "."));
		return 1;
	}

	private static BlockPos shapeCenter(ServerPlayer p, PlayerSession s) {
		return s.pos1 != null ? s.pos1 : p.blockPosition();
	}

	private static int sphere(ServerPlayer p, PlayerSession s, Snap snap, int r, boolean hollow) {
		BlockPos c = shapeCenter(p, s);
		EditSession edit = new EditSession((ServerLevel) p.level());
		for (int x = -r; x <= r; x++) for (int y = -r; y <= r; y++) for (int z = -r; z <= r; z++) {
			double dist = Math.sqrt(x * x + y * y + z * z);
			if (dist <= r + 0.5 && (!hollow || dist > r - 0.5)) edit.set(c.offset(x, y, z), snap);
		}
		s.remember(edit);
		say(p, "Made a " + (hollow ? "hollow " : "") + "sphere of " + edit.changed() + " blocks around " + fmt(c) + ".");
		return 1;
	}

	private static int cylinder(ServerPlayer p, PlayerSession s, Snap snap, int r, int h, boolean hollow) {
		BlockPos c = shapeCenter(p, s);
		EditSession edit = new EditSession((ServerLevel) p.level());
		for (int x = -r; x <= r; x++) for (int z = -r; z <= r; z++) {
			double dist = Math.sqrt(x * x + z * z);
			if (dist <= r + 0.5 && (!hollow || dist > r - 0.5)) {
				for (int y = 0; y < h; y++) edit.set(c.offset(x, y, z), snap);
			}
		}
		s.remember(edit);
		say(p, "Made a " + (hollow ? "hollow " : "") + "cylinder of " + edit.changed() + " blocks at " + fmt(c) + ".");
		return 1;
	}

	private static int copy(ServerPlayer p, PlayerSession s, boolean cut) {
		needSelection(s);
		ServerLevel level = (ServerLevel) p.level();
		BlockPos origin = p.blockPosition();
		List<Clipboard.Entry> entries = new ArrayList<>();
		for (BlockPos pos : BlockPos.betweenClosed(s.min(), s.max())) {
			entries.add(new Clipboard.Entry(pos.subtract(origin), Snap.capture(level, pos)));
		}
		s.clipboard = new Clipboard(entries);
		if (cut) {
			EditSession edit = new EditSession(level);
			for (Clipboard.Entry e : entries) edit.set(origin.offset(e.rel()), Snap.AIR);
			s.remember(edit);
		}
		say(p, (cut ? "Cut " : "Copied ") + entries.size() + " blocks. Walk somewhere and paste: it lands in the same spot relative to you (shown as an orange box).");
		return 1;
	}

	private static int paste(ServerPlayer p, PlayerSession s, boolean skipAir) {
		if (s.clipboard == null) throw new EditException("Your clipboard is empty: copy something first.");
		BlockPos origin = p.blockPosition();
		EditSession edit = new EditSession((ServerLevel) p.level());
		for (Clipboard.Entry e : s.clipboard.entries) {
			if (skipAir && e.snap().state().isAir()) continue;
			edit.set(origin.offset(e.rel()), e.snap());
		}
		s.remember(edit);
		// Select what was pasted, so it can be moved or stacked straight away.
		s.pos1 = origin.offset(s.clipboard.min());
		s.pos2 = origin.offset(s.clipboard.max());
		say(p, "Pasted " + edit.changed() + " blocks.");
		return 1;
	}

	private static int rotate(ServerPlayer p, PlayerSession s, int degrees) {
		if (s.clipboard == null) throw new EditException("Your clipboard is empty: copy something first.");
		int turns = Math.floorMod(Math.round(degrees / 90f), 4);
		Rotation rot = switch (turns) {
			case 1 -> Rotation.CLOCKWISE_90;
			case 2 -> Rotation.CLOCKWISE_180;
			case 3 -> Rotation.COUNTERCLOCKWISE_90;
			default -> Rotation.NONE;
		};
		s.clipboard = s.clipboard.rotated(rot);
		say(p, "Rotated the clipboard " + (turns * 90) + "° clockwise.");
		return 1;
	}

	private static int stack(ServerPlayer p, PlayerSession s, int count) {
		needSelection(s);
		if (s.volume() * count > MAX_BLOCKS) throw new EditException("That would place too many blocks.");
		ServerLevel level = (ServerLevel) p.level();
		Direction dir = lookDir(p);
		BlockPos a = s.min(), b = s.max();
		int len = switch (dir.getAxis()) {
			case X -> b.getX() - a.getX() + 1;
			case Y -> b.getY() - a.getY() + 1;
			case Z -> b.getZ() - a.getZ() + 1;
		};
		List<Clipboard.Entry> src = new ArrayList<>();
		for (BlockPos pos : BlockPos.betweenClosed(a, b)) src.add(new Clipboard.Entry(pos.immutable(), Snap.capture(level, pos)));
		EditSession edit = new EditSession(level);
		for (int i = 1; i <= count; i++) {
			BlockPos off = new BlockPos(dir.getStepX(), dir.getStepY(), dir.getStepZ()).multiply(len * i);
			for (Clipboard.Entry e : src) edit.set(e.rel().offset(off), e.snap());
		}
		s.remember(edit);
		say(p, "Stacked " + count + " " + (count == 1 ? "copy" : "copies") + " " + dir.getName() + " (" + edit.changed() + " blocks).");
		return 1;
	}

	private static int move(ServerPlayer p, PlayerSession s, int dist) {
		needSelection(s);
		ServerLevel level = (ServerLevel) p.level();
		Direction dir = lookDir(p);
		BlockPos off = new BlockPos(dir.getStepX(), dir.getStepY(), dir.getStepZ()).multiply(dist);
		List<Clipboard.Entry> src = new ArrayList<>();
		for (BlockPos pos : BlockPos.betweenClosed(s.min(), s.max())) src.add(new Clipboard.Entry(pos.immutable(), Snap.capture(level, pos)));
		EditSession edit = new EditSession(level);
		for (Clipboard.Entry e : src) edit.set(e.rel(), Snap.AIR);
		for (Clipboard.Entry e : src) edit.set(e.rel().offset(off), e.snap());
		s.remember(edit);
		s.pos1 = s.pos1.offset(off);
		s.pos2 = s.pos2.offset(off);
		say(p, "Moved " + src.size() + " blocks " + dist + " " + dir.getName() + ".");
		return 1;
	}
}
