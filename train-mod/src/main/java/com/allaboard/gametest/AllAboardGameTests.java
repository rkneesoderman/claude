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
        helper.setBlock(rel.below(), Blocks.STONE); // tracks need solid ground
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
    public static void slidingDoorClearsDoorwayWhenOpen(GameTestHelper helper) {
        BlockPos rel = new BlockPos(2, 1, 2);
        net.minecraft.world.level.block.Block door = ModBlocks.LIVERIES.get(Livery.TGV).slidingDoor().get();
        BlockState lower = door.defaultBlockState().setValue(net.minecraft.world.level.block.DoorBlock.FACING, Direction.NORTH);
        helper.setBlock(rel, lower);
        helper.setBlock(rel.above(), lower.setValue(net.minecraft.world.level.block.DoorBlock.HALF,
                net.minecraft.world.level.block.state.properties.DoubleBlockHalf.UPPER));
        BlockPos abs = helper.absolutePos(rel);
        double closedVolume = volume(helper.getLevel().getBlockState(abs).getShape(helper.getLevel(), abs));
        ((net.minecraft.world.level.block.DoorBlock) door).setOpen(null, helper.getLevel(),
                helper.getLevel().getBlockState(abs), abs, true);
        BlockState opened = helper.getLevel().getBlockState(abs);
        helper.assertTrue(opened.getValue(net.minecraft.world.level.block.DoorBlock.OPEN), "door should be open");
        double openVolume = volume(opened.getShape(helper.getLevel(), abs));
        helper.assertTrue(openVolume < closedVolume / 4, "open sliding door should leave only a thin edge");
        helper.succeed();
    }

    private static double volume(net.minecraft.world.phys.shapes.VoxelShape shape) {
        return shape.toAabbs().stream().mapToDouble(b -> b.getXsize() * b.getYsize() * b.getZsize()).sum();
    }

    @GameTest(template = "empty")
    public static void minecartRidesTrack(GameTestHelper helper) {
        for (com.allaboard.TrackStyle style : com.allaboard.TrackStyle.values()) {
            net.minecraft.world.level.block.Block track = ModBlocks.TRACKS.get(style).track().get();
            helper.assertTrue(track.defaultBlockState().is(net.minecraft.tags.BlockTags.RAILS),
                    style + " track must be in #minecraft:rails so minecarts can be placed on it");
        }
        net.minecraft.world.level.block.Block track = ModBlocks.TRACKS.get(com.allaboard.TrackStyle.SLAB).track().get();
        for (int x = 0; x < 5; x++) {
            helper.setBlock(new BlockPos(x, 0, 2), Blocks.STONE);
            helper.setBlock(new BlockPos(x, 1, 2), track);
        }
        BlockState placed = helper.getBlockState(new BlockPos(2, 1, 2));
        helper.assertTrue(placed.getValue(net.minecraft.world.level.block.RailBlock.SHAPE)
                        == net.minecraft.world.level.block.state.properties.RailShape.EAST_WEST,
                "a row of track along x should straighten to east_west, got " + placed);
        net.minecraft.world.entity.vehicle.Minecart cart = helper.spawn(
                net.minecraft.world.entity.EntityType.MINECART, new Vec3(0.5, 1.1, 2.5));
        double startX = cart.getX();
        cart.setDeltaMovement(0.4, 0, 0);
        helper.succeedWhen(() -> helper.assertTrue(cart.getX() > startX + 3, "minecart should roll along the track"));
    }

    @GameTest(template = "empty")
    public static void recipesLoad(GameTestHelper helper) {
        long count = helper.getLevel().getRecipeManager().getRecipes().stream()
                .filter(r -> r.getId().getNamespace().equals(AllAboard.MOD_ID)).count();
        // 14 liveries x 19 recipes + 24 shared + 5 track styles x 2
        helper.assertTrue(count == 300, "expected 300 recipes, loaded " + count);
        helper.succeed();
    }
}
