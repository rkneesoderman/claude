package com.allaboard.block;

import net.minecraft.world.level.block.AbstractGlassBlock;

/** A framed train window. Neighbouring windows of the same kind hide the faces between them. */
public class WindowBlock extends AbstractGlassBlock {
    public WindowBlock(Properties props) {
        super(props);
    }
}
