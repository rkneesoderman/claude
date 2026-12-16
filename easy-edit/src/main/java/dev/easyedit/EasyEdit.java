package dev.easyedit;

import net.fabricmc.api.ModInitializer;
import net.fabricmc.fabric.api.command.v2.CommandRegistrationCallback;
import net.fabricmc.fabric.api.creativetab.v1.CreativeModeTabEvents;
import net.fabricmc.fabric.api.event.player.AttackBlockCallback;
import net.fabricmc.fabric.api.event.player.UseBlockCallback;
import net.fabricmc.fabric.api.networking.v1.PayloadTypeRegistry;
import net.fabricmc.fabric.api.networking.v1.ServerPlayConnectionEvents;
import net.minecraft.core.Registry;
import net.minecraft.core.component.DataComponents;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.core.registries.Registries;
import net.minecraft.resources.Identifier;
import net.minecraft.resources.ResourceKey;
import net.minecraft.world.InteractionResult;
import net.minecraft.world.item.CreativeModeTabs;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Rarity;

public class EasyEdit implements ModInitializer {
	public static final String MOD_ID = "easyedit";

	public static final ResourceKey<Item> WAND_KEY = ResourceKey.create(Registries.ITEM, id("wand"));
	public static final Item WAND = Registry.register(BuiltInRegistries.ITEM, WAND_KEY,
			new WandItem(new Item.Properties().setId(WAND_KEY).stacksTo(1).rarity(Rarity.EPIC)
					.component(DataComponents.ENCHANTMENT_GLINT_OVERRIDE, true)));

	public static Identifier id(String path) {
		return Identifier.fromNamespaceAndPath(MOD_ID, path);
	}

	@Override
	public void onInitialize() {
		CreativeModeTabEvents.modifyOutputEvent(CreativeModeTabs.TOOLS_AND_UTILITIES)
				.register(out -> out.accept(new ItemStack(WAND)));

		PayloadTypeRegistry.clientboundPlay().register(SelectionPayload.TYPE, SelectionPayload.CODEC);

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
