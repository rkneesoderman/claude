package com.allaboard.registry;

import com.allaboard.AllAboard;
import com.allaboard.Livery;
import net.minecraft.core.registries.Registries;
import net.minecraft.network.chat.Component;
import net.minecraft.world.item.CreativeModeTab;
import net.minecraft.world.item.ItemStack;
import net.minecraftforge.registries.DeferredRegister;
import net.minecraftforge.registries.RegistryObject;

public final class ModCreativeTabs {
    private ModCreativeTabs() {}

    public static final DeferredRegister<CreativeModeTab> TABS =
            DeferredRegister.create(Registries.CREATIVE_MODE_TAB, AllAboard.MOD_ID);

    public static final RegistryObject<CreativeModeTab> TRAINS = TABS.register("trains",
            () -> CreativeModeTab.builder()
                    .title(Component.translatable("itemGroup." + AllAboard.MOD_ID + ".trains"))
                    .icon(() -> new ItemStack(ModBlocks.LIVERIES.get(Livery.SHINKANSEN).nose().get()))
                    .displayItems((params, output) -> ModBlocks.TAB_ORDER.forEach(item -> output.accept(item.get())))
                    .build());
}
