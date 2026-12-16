package dev.easyedit.client;

import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphics;
import net.minecraft.core.BlockPos;

/** Small panel in the top-left corner while holding the wand. */
public final class SelectionHud {
	private SelectionHud() {}

	public static void draw(GuiGraphics g) {
		Minecraft mc = Minecraft.getInstance();
		if (!EasyEditClient.holdingWand() || mc.options.hideGui) return;
		BlockPos a = EasyEditClient.pos1, b = EasyEditClient.pos2;

		String line1 = "§bEasy Edit§r  ·  §7[B] menu  [Z] undo  [Y] redo";
		String line2;
		if (a != null && b != null) {
			int dx = Math.abs(a.getX() - b.getX()) + 1, dy = Math.abs(a.getY() - b.getY()) + 1, dz = Math.abs(a.getZ() - b.getZ()) + 1;
			line2 = dx + " × " + dy + " × " + dz + "  =  " + ((long) dx * dy * dz) + " blocks";
		} else if (a != null || b != null) {
			line2 = "§7Now click the other corner";
		} else {
			line2 = "§7Left click: corner 1   Right click: corner 2";
		}
		String line3 = "§eCorner 1: " + str(a) + "   §dCorner 2: " + str(b);

		int w = Math.max(mc.font.width(line1), Math.max(mc.font.width(line2), mc.font.width(line3))) + 10;
		g.fill(4, 4, 4 + w, 4 + 38, 0x90000000);
		g.drawString(mc.font, line1, 9, 8, 0xFFFFFFFF);
		g.drawString(mc.font, line2, 9, 19, 0xFFFFFFFF);
		g.drawString(mc.font, line3, 9, 30, 0xFFFFFFFF);
	}

	private static String str(BlockPos p) {
		return p == null ? "—" : p.getX() + ", " + p.getY() + ", " + p.getZ();
	}
}
