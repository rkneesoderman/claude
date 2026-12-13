package com.allaboard.gametest;

import com.allaboard.AllAboard;
import com.allaboard.Livery;
import com.allaboard.entity.SeatEntity;
import com.allaboard.registry.ModBlocks;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.gametest.framework.GameTest;
import net.minecraft.gametest.framework.GameTestHelper;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.InteractionResult;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.HorizontalDirectionalBlock;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.storage.loot.LootTable;
import net.minecraft.world.phys.BlockHitResult;
import net.minecraft.world.phys.Vec3;
import net.minecraftforge.gametest.GameTestHolder;
import net.minecraftforge.gametest.PrefixGameTestTemplate;
import net.minecraftforge.registries.RegistryObject;

/** Run with ./gradlew runGameTestServer. Only loaded when game tests are enabled for this mod. */
@GameTestHolder(AllAboard.MOD_ID)
@PrefixGameTestTemplate(false)
public class AllAboardGameTests {

    @GameTest(template = "empty")
    public static void seatLetsPlayerSitAndStand(GameTestHelper helper) {
        BlockPos rel = new BlockPos(2, 1, 2);
        BlockState seat = ModBlocks.LIVERIES.get(Livery.SHINKANSEN).seat().get().defaultBlockState()
                .setValue(HorizontalDirectionalBlock.FACING, Direction.EAST);
        helper.setBlock(rel, seat);
        BlockPos abs = helper.absolutePos(rel);
        Player player = helper.makeMockPlayer();
        player.setPos(Vec3.atCenterOf(abs.east()));
        InteractionResult result = seat.use(helper.getLevel(), player, InteractionHand.MAIN_HAND,
                new BlockHitResult(Vec3.atCenterOf(abs), Direction.UP, abs, false));
        helper.assertTrue(result.consumesAction(), "using a seat should consume the click, got " + result);
        helper.assertTrue(player.getVehicle() instanceof SeatEntity, "player should be riding a seat entity");
        helper.assertTrue(Math.abs(player.getVehicle().getYRot() - Direction.EAST.toYRot()) < 0.01f,
                "seat entity should face the seat's direction");

        helper.setBlock(rel, Blocks.AIR);
        helper.succeedWhen(() -> {
            helper.assertFalse(player.isPassenger(), "player should stand up when the seat is broken");
            helper.assertEntityNotPresent(com.allaboard.registry.ModEntities.SEAT.get());
        });
    }

    @GameTest(template = "empty")
    public static void everyBlockPlacesAndHasLoot(GameTestHelper helper) {
        BlockPos rel = new BlockPos(1, 1, 1);
        for (RegistryObject<Block> entry : ModBlocks.BLOCKS.getEntries()) {
            Block block = entry.get();
            helper.setBlock(rel, block.defaultBlockState());
            helper.assertBlockPresent(block, rel);
            helper.setBlock(rel, Blocks.AIR);
            ResourceLocation loot = block.getLootTable();
            LootTable table = helper.getLevel().getServer().getLootData().getLootTable(loot);
            helper.assertTrue(table != LootTable.EMPTY, "missing loot table " + loot);
        }
        helper.succeed();
    }

    @GameTest(template = "empty")
    public static void recipesLoad(GameTestHelper helper) {
        long count = helper.getLevel().getRecipeManager().getRecipes().stream()
                .filter(r -> r.getId().getNamespace().equals(AllAboard.MOD_ID)).count();
        // 10 liveries x 12 recipes + 17 shared recipes
        helper.assertTrue(count == 137, "expected 137 recipes, loaded " + count);
        helper.succeed();
    }
}
