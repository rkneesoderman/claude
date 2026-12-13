package com.allaboard;

import com.allaboard.registry.ModBlocks;
import com.allaboard.registry.ModCreativeTabs;
import com.allaboard.registry.ModEntities;
import com.allaboard.registry.ModItems;
import net.minecraftforge.eventbus.api.IEventBus;
import net.minecraftforge.fml.common.Mod;
import net.minecraftforge.fml.javafmlmod.FMLJavaModLoadingContext;

@Mod(AllAboard.MOD_ID)
public class AllAboard {
    public static final String MOD_ID = "allaboard";

    public AllAboard(FMLJavaModLoadingContext context) {
        IEventBus bus = context.getModEventBus();
        ModBlocks.BLOCKS.register(bus);
        ModItems.ITEMS.register(bus);
        ModEntities.ENTITIES.register(bus);
        ModCreativeTabs.TABS.register(bus);
    }
}
