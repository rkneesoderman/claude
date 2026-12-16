package dev.easyedit.client;

import com.mojang.blaze3d.platform.InputConstants;
import dev.easyedit.EasyEdit;
import dev.easyedit.SelectionPayload;
import net.fabricmc.api.ClientModInitializer;
import net.fabricmc.fabric.api.client.event.lifecycle.v1.ClientTickEvents;
import net.fabricmc.fabric.api.client.keymapping.v1.KeyMappingHelper;
import net.fabricmc.fabric.api.client.networking.v1.ClientPlayConnectionEvents;
import net.fabricmc.fabric.api.client.networking.v1.ClientPlayNetworking;
import net.fabricmc.fabric.api.client.rendering.v1.hud.HudElementRegistry;
import net.fabricmc.fabric.api.client.rendering.v1.level.LevelRenderEvents;
import net.minecraft.client.KeyMapping;
import net.minecraft.client.Minecraft;
import net.minecraft.core.BlockPos;
import net.minecraft.gizmos.GizmoStyle;
import net.minecraft.gizmos.Gizmos;
import net.minecraft.network.chat.Component;
import net.minecraft.world.phys.AABB;
import net.minecraft.world.phys.BlockHitResult;
import net.minecraft.world.phys.HitResult;


public class EasyEditClient implements ClientModInitializer {
	public static final double REACH = 256.0;

	/** Mirror of the server's selection and clipboard, for drawing. */
	public static BlockPos pos1, pos2, clipMin, clipMax;

	static final KeyMapping.Category CATEGORY = KeyMapping.Category.register(EasyEdit.id("main"));
	static KeyMapping menuKey, undoKey, redoKey;

	@Override
	public void onInitializeClient() {
		menuKey = KeyMappingHelper.registerKeyMapping(new KeyMapping("key.easyedit.menu", InputConstants.Type.KEYBOARD, InputConstants.KEY_B, CATEGORY));
		undoKey = KeyMappingHelper.registerKeyMapping(new KeyMapping("key.easyedit.undo", InputConstants.Type.KEYBOARD, InputConstants.KEY_Z, CATEGORY));
		redoKey = KeyMappingHelper.registerKeyMapping(new KeyMapping("key.easyedit.redo", InputConstants.Type.KEYBOARD, InputConstants.KEY_Y, CATEGORY));

		ClientPlayNetworking.registerGlobalReceiver(SelectionPayload.TYPE, (payload, context) -> {
			pos1 = payload.pos1().orElse(null);
			pos2 = payload.pos2().orElse(null);
			clipMin = payload.clipMin().orElse(null);
			clipMax = payload.clipMax().orElse(null);
		});
		ClientPlayConnectionEvents.DISCONNECT.register((handler, client) -> pos1 = pos2 = clipMin = clipMax = null);

		ClientTickEvents.START_CLIENT_TICK.register(EasyEditClient::tick);
		LevelRenderEvents.BEFORE_GIZMOS.register(context -> drawGizmos());
		HudElementRegistry.addLast(EasyEdit.id("hud"), SelectionHud::draw);
	}

	public static void command(String cmd) {
		Minecraft mc = Minecraft.getInstance();
		if (mc.getConnection() != null) mc.getConnection().sendCommand(cmd);
	}

	public static boolean holdingWand() {
		Minecraft mc = Minecraft.getInstance();
		return mc.player != null && mc.player.getMainHandItem().is(EasyEdit.WAND);
	}

	/** The block the wand points at, however far. Sneaking picks the empty space in front of the face. */
	public static BlockPos target() {
		Minecraft mc = Minecraft.getInstance();
		if (mc.player == null) return null;
		HitResult hit = mc.player.pick(REACH, 1.0f, false);
		if (hit.getType() != HitResult.Type.BLOCK) return null;
		BlockHitResult bh = (BlockHitResult) hit;
		return mc.player.isShiftKeyDown() ? bh.getBlockPos().relative(bh.getDirection()) : bh.getBlockPos();
	}

	private static String coords(BlockPos p) {
		return p.getX() + " " + p.getY() + " " + p.getZ();
	}

	private static void tick(Minecraft mc) {
		if (mc.player == null || mc.gui.screen() != null) return;

		while (menuKey.consumeClick()) mc.setScreenAndShow(new EditScreen());
		while (undoKey.consumeClick()) command("ee undo");
		while (redoKey.consumeClick()) command("ee redo");

		if (!holdingWand()) return;
		// Take the clicks before vanilla sees them, so they work at any distance.
		while (mc.options.keyAttack.consumeClick()) select(mc, 1);
		while (mc.options.keyUse.consumeClick()) select(mc, 2);
	}

	private static void select(Minecraft mc, int corner) {
		BlockPos p = target();
		if (p == null) {
			mc.player.sendOverlayMessage(Component.literal("Nothing to select there (max " + (int) REACH + " blocks away)"));
			return;
		}
		command("ee pos" + corner + " " + coords(p));
		if (corner == 1) pos1 = p; else pos2 = p; // show it right away; the server confirms
	}

	// --- 3D overlay -----------------------------------------------------------
	private static final GizmoStyle SELECTION = GizmoStyle.strokeAndFill(0xFF35D0FF, 2.5f, 0x1835D0FF);
	private static final GizmoStyle CORNER1 = GizmoStyle.strokeAndFill(0xFFFFD84A, 3.0f, 0x40FFD84A);
	private static final GizmoStyle CORNER2 = GizmoStyle.strokeAndFill(0xFFFF5AC8, 3.0f, 0x40FF5AC8);
	private static final GizmoStyle AIM = GizmoStyle.stroke(0xCCFFFFFF, 2.0f);
	private static final GizmoStyle PASTE = GizmoStyle.strokeAndFill(0xFFFFA030, 2.0f, 0x14FFA030);

	private static void drawGizmos() {
		Minecraft mc = Minecraft.getInstance();
		if (mc.player == null) return;
		boolean wand = holdingWand();

		if (pos1 != null && pos2 != null) {
			Gizmos.cuboid(AABB.encapsulatingFullBlocks(pos1, pos2).inflate(0.004), SELECTION);
		}
		if (pos1 != null) Gizmos.cuboid(new AABB(pos1).inflate(0.02), CORNER1);
		if (pos2 != null) Gizmos.cuboid(new AABB(pos2).inflate(0.02), CORNER2);

		if (wand) {
			BlockPos aim = target();
			if (aim != null) Gizmos.cuboid(new AABB(aim).inflate(0.01), AIM);
			// Where a paste would land if you pasted right now.
			if (clipMin != null && clipMax != null) {
				BlockPos here = mc.player.blockPosition();
				Gizmos.cuboid(AABB.encapsulatingFullBlocks(here.offset(clipMin), here.offset(clipMax)).inflate(0.01), PASTE);
			}
		}
	}
}
