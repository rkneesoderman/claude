package dev.easyedit.client;

import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.client.gui.components.Button;
import net.minecraft.client.gui.components.EditBox;
import net.minecraft.client.gui.components.Tooltip;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.core.BlockPos;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.network.chat.Component;
import net.minecraft.world.item.BlockItem;
import net.minecraft.world.item.ItemStack;

/** The B menu: pick blocks, then press a button. Every button just runs an /ee command. */
public class EditScreen extends Screen {
	private static String lastBlock = "stone";
	private static String lastReplace = "";
	private static String lastAmount = "5";

	private EditBox blockBox, replaceBox, amountBox;

	private static final int COLS = 5, BW = 76, BH = 20, GAP = 4;

	public EditScreen() {
		super(Component.literal("Easy Edit"));
	}

	@Override
	public boolean isPauseScreen() {
		return false;
	}

	@Override
	protected void init() {
		int gridW = COLS * BW + (COLS - 1) * GAP;
		int left = (width - gridW) / 2;
		int y = 46;

		// Block to build with: defaults to whatever block is in your off hand.
		ItemStack off = minecraft.player != null ? minecraft.player.getOffhandItem() : ItemStack.EMPTY;
		if (off.getItem() instanceof BlockItem bi) lastBlock = blockId(bi.getBlock());

		blockBox = new EditBox(font, left + 60, y, 170, BH, Component.literal("Block"));
		blockBox.setMaxLength(200);
		blockBox.setValue(lastBlock);
		addRenderableWidget(blockBox);
		addRenderableWidget(Button.builder(Component.literal("Pick looked-at"), b -> pick(blockBox))
				.bounds(left + 236, y, 110, BH).tooltip(Tooltip.create(Component.literal("Use the block you're looking at"))).build());
		y += BH + GAP;

		replaceBox = new EditBox(font, left + 60, y, 170, BH, Component.literal("Replace"));
		replaceBox.setMaxLength(200);
		replaceBox.setValue(lastReplace);
		replaceBox.setHint(Component.literal("only for Replace"));
		addRenderableWidget(replaceBox);
		addRenderableWidget(Button.builder(Component.literal("Pick looked-at"), b -> pick(replaceBox))
				.bounds(left + 236, y, 110, BH).build());
		y += BH + GAP;

		amountBox = new EditBox(font, left + 60, y, 50, BH, Component.literal("Amount"));
		amountBox.setMaxLength(4);
		amountBox.setValue(lastAmount);
		addRenderableWidget(amountBox);
		y += BH + GAP * 3 + 10;

		String[][] buttons = {
				// label, command ({B} = block, {R} = replace, {N} = amount), tooltip
				{"Fill", "set {B}", "Fill the whole selection"},
				{"Replace", "replace {R} {B}", "Swap the 'Replace' block for the 'Block' block"},
				{"Walls", "walls {B}", "Four walls around the selection"},
				{"Hollow Box", "outline {B}", "Walls, floor and ceiling"},
				{"Clear", "clear", "Turn the selection into air"},

				{"Copy", "copy", "Copy, relative to where you stand"},
				{"Cut", "cut", "Copy, then clear"},
				{"Paste", "paste", "Paste relative to where you stand (orange box)"},
				{"Paste (no air)", "paste skipair", "Paste without the air blocks"},
				{"Rotate 90°", "rotate 90", "Turn the clipboard clockwise"},

				{"Stack ×N", "stack {N}", "Repeat the selection N times the way you look"},
				{"Move N", "move {N}", "Move the selection N blocks the way you look"},
				{"Grow N", "expand {N}", "Grow the selection N blocks the way you look"},
				{"Shrink N", "contract {N}", "Shrink the selection N blocks from the side you look at"},
				{"Shift N", "shift {N}", "Slide the selection box N blocks the way you look"},

				{"Sphere r=N", "sphere {B} {N}", "Sphere around corner 1 (or you)"},
				{"Dome/Shell", "sphere {B} {N} hollow", "Hollow sphere, radius N"},
				{"Cylinder", "cylinder {B} {N} {N}", "Cylinder: radius N, height N"},
				{"Tube", "cylinder {B} {N} {N} hollow", "Hollow cylinder"},
				{"Flip", "flip", "Mirror the clipboard the way you look"},

				{"Undo", "undo", "Take back the last change [Z]"},
				{"Redo", "redo", "Put it back again [Y]"},
				{"Deselect", "deselect", "Clear the selection"},
				{"Corners Here", "HERE", "Set both corners to where you stand"},
				{"Get Wand", "wand", "Give yourself the Edit Wand"},
		};
		for (int i = 0; i < buttons.length; i++) {
			String[] b = buttons[i];
			int bx = left + (i % COLS) * (BW + GAP);
			int by = y + (i / COLS) * (BH + GAP);
			boolean keepOpen = b[1].equals("undo") || b[1].equals("redo") || b[1].startsWith("expand") || b[1].startsWith("contract") || b[1].startsWith("shift") || b[1].startsWith("rotate") || b[1].equals("flip");
			addRenderableWidget(Button.builder(Component.literal(b[0]), btn -> run(b[1], keepOpen))
					.bounds(bx, by, BW, BH).tooltip(Tooltip.create(Component.literal(b[2]))).build());
		}
	}

	private void pick(EditBox box) {
		Minecraft mc = Minecraft.getInstance();
		BlockPos p = EasyEditClient.target();
		if (p == null || mc.level == null) return;
		var state = mc.level.getBlockState(p);
		box.setValue(blockId(state.getBlock()));
	}

	/** "stone" for vanilla blocks, "modid:thing" for modded ones. */
	private static String blockId(net.minecraft.world.level.block.Block block) {
		var key = BuiltInRegistries.BLOCK.getKey(block);
		return key.getNamespace().equals("minecraft") ? key.getPath() : key.toString();
	}

	private void run(String template, boolean keepOpen) {
		lastBlock = blockBox.getValue().trim();
		lastReplace = replaceBox.getValue().trim();
		lastAmount = amountBox.getValue().trim();
		if (template.equals("HERE")) {
			EasyEditClient.command("ee pos1");
			EasyEditClient.command("ee pos2");
		} else {
			String block = lastBlock.isEmpty() ? "stone" : lastBlock;
			String n = lastAmount.matches("\\d+") ? lastAmount : "5";
			String cmd = template.replace("{B}", block).replace("{N}", n);
			if (template.contains("{R}")) {
				if (lastReplace.isEmpty()) {
					minecraft.player.displayClientMessage(Component.literal("Type or pick a block to replace first"), true);
					return;
				}
				cmd = cmd.replace("{R}", lastReplace);
			}
			EasyEditClient.command("ee " + cmd);
		}
		if (!keepOpen) onClose();
	}

	@Override
	public void render(GuiGraphics g, int mouseX, int mouseY, float partialTick) {
		super.render(g, mouseX, mouseY, partialTick);
		int gridW = COLS * BW + (COLS - 1) * GAP;
		int left = (width - gridW) / 2;
		g.drawCenteredString(font, title, width / 2, 14, 0xFFFFFFFF);
		BlockPos a = EasyEditClient.pos1, b = EasyEditClient.pos2;
		String sel = a != null && b != null
				? (Math.abs(a.getX() - b.getX()) + 1) + " × " + (Math.abs(a.getY() - b.getY()) + 1) + " × " + (Math.abs(a.getZ() - b.getZ()) + 1) + " selected"
				: "No selection yet: left/right click two corners with the wand";
		g.drawCenteredString(font, sel, width / 2, 28, 0xFFA0E8FF);
		g.drawString(font, "Block", left, 52, 0xFFFFFFFF);
		g.drawString(font, "Replace", left, 76, 0xFFFFFFFF);
		g.drawString(font, "Amount", left, 100, 0xFFFFFFFF);
		g.drawString(font, "§7N = amount. Grow/Move/Stack use the direction you're facing.", left + 116, 100, 0xFFFFFFFF);
	}
}
