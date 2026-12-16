package dev.easyedit.client;

import com.mojang.blaze3d.platform.InputConstants;
import org.lwjgl.glfw.GLFW;
import dev.easyedit.EasyEdit;
import dev.easyedit.SelectionPayload;
import net.fabricmc.api.ClientModInitializer;
import net.fabricmc.fabric.api.client.event.lifecycle.v1.ClientTickEvents;
import net.fabricmc.fabric.api.client.keybinding.v1.KeyBindingHelper;
import net.fabricmc.fabric.api.client.networking.v1.ClientPlayConnectionEvents;
import net.fabricmc.fabric.api.client.networking.v1.ClientPlayNetworking;
import net.fabricmc.fabric.api.client.rendering.v1.HudRenderCallback;
import net.fabricmc.fabric.api.client.rendering.v1.WorldRenderContext;
import net.fabricmc.fabric.api.client.rendering.v1.WorldRenderEvents;
import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.blaze3d.vertex.VertexConsumer;
import net.minecraft.client.renderer.LevelRenderer;
import net.minecraft.client.renderer.MultiBufferSource;
import net.minecraft.client.renderer.RenderType;
import net.minecraft.world.phys.Vec3;
import net.minecraft.client.KeyMapping;
import net.minecraft.client.Minecraft;
import net.minecraft.core.BlockPos;
import net.minecraft.network.chat.Component;
import net.minecraft.world.phys.AABB;
import net.minecraft.world.phys.BlockHitResult;
import net.minecraft.world.phys.HitResult;


public class EasyEditClient implements ClientModInitializer {
	public static final double REACH = 256.0;

	/** Mirror of the server's selection and clipboard, for drawing. */
	public static BlockPos pos1, pos2, clipMin, clipMax;

	static final String CATEGORY = "key.categories.easyedit";
	static KeyMapping menuKey, undoKey, redoKey;

	@Override
	public void onInitializeClient() {
		menuKey = KeyBindingHelper.registerKeyBinding(new KeyMapping("key.easyedit.menu", InputConstants.Type.KEYSYM, GLFW.GLFW_KEY_B, CATEGORY));
		undoKey = KeyBindingHelper.registerKeyBinding(new KeyMapping("key.easyedit.undo", InputConstants.Type.KEYSYM, GLFW.GLFW_KEY_Z, CATEGORY));
		redoKey = KeyBindingHelper.registerKeyBinding(new KeyMapping("key.easyedit.redo", InputConstants.Type.KEYSYM, GLFW.GLFW_KEY_Y, CATEGORY));

		ClientPlayNetworking.registerGlobalReceiver(SelectionPayload.TYPE, (payload, context) -> {
			pos1 = payload.pos1().orElse(null);
			pos2 = payload.pos2().orElse(null);
			clipMin = payload.clipMin().orElse(null);
			clipMax = payload.clipMax().orElse(null);
		});
		ClientPlayConnectionEvents.DISCONNECT.register((handler, client) -> pos1 = pos2 = clipMin = clipMax = null);

		ClientTickEvents.START_CLIENT_TICK.register(EasyEditClient::tick);
		WorldRenderEvents.AFTER_TRANSLUCENT.register(EasyEditClient::drawBoxes);
		HudRenderCallback.EVENT.register((g, delta) -> SelectionHud.draw(g));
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
		if (mc.player == null || mc.screen != null) return;

		while (menuKey.consumeClick()) mc.setScreen(new EditScreen());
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
			mc.player.displayClientMessage(Component.literal("Nothing to select there (max " + (int) REACH + " blocks away)"), true);
			return;
		}
		command("ee pos" + corner + " " + coords(p));
		if (corner == 1) pos1 = p; else pos2 = p; // show it right away; the server confirms
	}

	// --- 3D overlay -----------------------------------------------------------
	private static void drawBoxes(WorldRenderContext context) {
		Minecraft mc = Minecraft.getInstance();
		if (mc.player == null) return;
		PoseStack pose = context.matrixStack();
		Vec3 cam = context.camera().getPosition();
		pose.pushPose();
		pose.translate(-cam.x, -cam.y, -cam.z);
		MultiBufferSource.BufferSource buffers = mc.renderBuffers().bufferSource();

		// Translucent fills first, then crisp outlines on top.
		VertexConsumer fill = buffers.getBuffer(RenderType.debugFilledBox());
		if (pos1 != null && pos2 != null) box(pose, fill, AABB.encapsulatingFullBlocks(pos1, pos2).inflate(0.004), 0x35D0FF, 0.10f);
		if (pos1 != null) box(pose, fill, new AABB(pos1).inflate(0.02), 0xFFD84A, 0.25f);
		if (pos2 != null) box(pose, fill, new AABB(pos2).inflate(0.02), 0xFF5AC8, 0.25f);
		AABB paste = pasteBox(mc);
		if (paste != null) box(pose, fill, paste, 0xFFA030, 0.08f);
		buffers.endBatch(RenderType.debugFilledBox());

		VertexConsumer lines = buffers.getBuffer(RenderType.lines());
		if (pos1 != null && pos2 != null) line(pose, lines, AABB.encapsulatingFullBlocks(pos1, pos2).inflate(0.004), 0x35D0FF);
		if (pos1 != null) line(pose, lines, new AABB(pos1).inflate(0.02), 0xFFD84A);
		if (pos2 != null) line(pose, lines, new AABB(pos2).inflate(0.02), 0xFF5AC8);
		if (paste != null) line(pose, lines, paste, 0xFFA030);
		if (holdingWand()) {
			BlockPos aim = target();
			if (aim != null) line(pose, lines, new AABB(aim).inflate(0.01), 0xFFFFFF);
		}
		buffers.endBatch(RenderType.lines());
		pose.popPose();
	}

	/** Where a paste would land if you pasted right now (only while holding the wand). */
	private static AABB pasteBox(Minecraft mc) {
		if (!holdingWand() || clipMin == null || clipMax == null) return null;
		BlockPos here = mc.player.blockPosition();
		return AABB.encapsulatingFullBlocks(here.offset(clipMin), here.offset(clipMax)).inflate(0.01);
	}

	private static void box(PoseStack pose, VertexConsumer vc, AABB b, int rgb, float alpha) {
		LevelRenderer.addChainedFilledBoxVertices(pose, vc, b.minX, b.minY, b.minZ, b.maxX, b.maxY, b.maxZ,
				(rgb >> 16 & 255) / 255f, (rgb >> 8 & 255) / 255f, (rgb & 255) / 255f, alpha);
	}

	private static void line(PoseStack pose, VertexConsumer vc, AABB b, int rgb) {
		LevelRenderer.renderLineBox(pose, vc, b, (rgb >> 16 & 255) / 255f, (rgb >> 8 & 255) / 255f, (rgb & 255) / 255f, 1.0f);
	}
}
