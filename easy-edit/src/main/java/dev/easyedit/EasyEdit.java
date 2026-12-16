package dev.easyedit;

import net.fabricmc.api.ModInitializer;
import net.fabricmc.fabric.api.command.v2.CommandRegistrationCallback;
import net.fabricmc.fabric.api.itemgroup.v1.ItemGroupEvents;
import net.fabricmc.fabric.api.event.player.AttackBlockCallback;
import net.fabricmc.fabric.api.event.player.UseBlockCallback;
import net.fabricmc.fabric.api.networking.v1.PayloadTypeRegistry;
import net.fabricmc.fabric.api.networking.v1.ServerPlayConnectionEvents;
import net.minecraft.core.Registry;
import net.minecraft.core.component.DataComponents;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.world.InteractionResult;
import net.minecraft.world.item.CreativeModeTabs;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Rarity;

public class EasyEdit implements ModInitializer {
	public static final String MOD_ID = "easyedit";

	public static final Item WAND = Registry.register(BuiltInRegistries.ITEM, id("wand"),
			new WandItem(new Item.Properties().stacksTo(1).rarity(Rarity.EPIC)
					.component(DataComponents.ENCHANTMENT_GLINT_OVERRIDE, true)));

	public static ResourceLocation id(String path) {
		return ResourceLocation.fromNamespaceAndPath(MOD_ID, path);
	}

	@Override
	public void onInitialize() {
		ItemGroupEvents.modifyEntriesEvent(CreativeModeTabs.TOOLS_AND_UTILITIES)
				.register(entries -> entries.accept(new ItemStack(WAND)));

		PayloadTypeRegistry.playS2C().register(SelectionPayload.TYPE, SelectionPayload.CODEC);

		CommandRegistrationCallback.EVENT.register((dispatcher, context, selection) ->
				EditCommands.register(dispatcher, context));

		// The wand never breaks or uses blocks: clicks only select.
		AttackBlockCallback.EVENT.register((player, level, hand, pos, dir) ->
				player.getMainHandItem().is(WAND) ? InteractionResult.FAIL : InteractionResult.PASS);
		UseBlockCallback.EVENT.register((player, level, hand, hit) ->
				player.getMainHandItem().is(WAND) ? InteractionResult.FAIL : InteractionResult.PASS);

		ServerPlayConnectionEvents.DISCONNECT.register((handler, server) ->
				PlayerSession.forget(handler.getPlayer().getUUID()));
	}
}
