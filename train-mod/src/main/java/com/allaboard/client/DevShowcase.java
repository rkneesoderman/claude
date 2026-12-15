package com.allaboard.client;

import com.allaboard.AllAboard;
import com.allaboard.Livery;
import com.allaboard.registry.ModBlocks;
import net.minecraft.client.Minecraft;
import net.minecraft.client.Screenshot;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.level.GameType;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.DoorBlock;
import net.minecraft.world.level.block.HorizontalDirectionalBlock;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.block.state.properties.DoubleBlockHalf;
import net.minecraftforge.api.distmarker.Dist;
import net.minecraftforge.event.TickEvent;
import net.minecraftforge.eventbus.api.SubscribeEvent;
import net.minecraftforge.fml.common.Mod;

/**
 * Development aid only: with -Dallaboard.showcase=true, builds a display of every block in a singleplayer
 * world, takes screenshots from a few camera spots into the screenshots folder, then quits.
 * Does nothing in normal play.
 */
@Mod.EventBusSubscriber(modid = AllAboard.MOD_ID, value = Dist.CLIENT)
public final class DevShowcase {
    private static final boolean ENABLED = Boolean.getBoolean("allaboard.showcase");
    private static final int Y = 120;
    // camera x, y, z, yaw, pitch
    private static final double[][] CAMERAS = {
            {-0.6, Y + 1.4, -1.3, -35, 30},
            {2.5, Y + 1.6, 3.0, 0, 15},
            {3.0, Y + 1.8, 12.5, 0, 20},
            {1.5, Y + 3.2, 21.0, 0, 50},
            {7.5, Y + 3.2, 21.0, 0, 50},
            {13.5, Y + 3.2, 21.0, 0, 50},
            {19.5, Y + 3.2, 21.0, 0, 50},
            {25.5, Y + 3.2, 21.0, 0, 50},
            {-1.5, Y + 1.3, 27.5, -60, 25},
    };
    private static int ticks;

    private DevShowcase() {}

    @SubscribeEvent
    public static void onClientTick(TickEvent.ClientTickEvent event) {
        if (!ENABLED || event.phase != TickEvent.Phase.END) {
            return;
        }
        Minecraft mc = Minecraft.getInstance();
        if (mc.player == null || mc.getSingleplayerServer() == null) {
            return;
        }
        ticks++;
        int shot = (ticks - 100) / 100;
        if (ticks == 20) {
            mc.options.hideGui = true;
            mc.getSingleplayerServer().execute(() -> build(mc));
        }
        if (ticks >= 100 && (ticks - 100) % 100 == 0) {
            if (shot > 0) {
                Screenshot.grab(mc.gameDirectory, "showcase_" + shot + ".png", mc.getMainRenderTarget(), msg -> {});
            }
            if (shot < CAMERAS.length) {
                double[] c = CAMERAS[shot];
                mc.getSingleplayerServer().execute(() -> {
                    ServerPlayer p = mc.getSingleplayerServer().getPlayerList().getPlayers().get(0);
                    p.teleportTo(p.serverLevel(), c[0], c[1], c[2], (float) c[3], (float) c[4]);
                });
            } else {
                mc.stop();
            }
        }
    }

    private static void build(Minecraft mc) {
        ServerPlayer player = mc.getSingleplayerServer().getPlayerList().getPlayers().get(0);
        ServerLevel level = player.serverLevel();
        player.setGameMode(GameType.SPECTATOR);
        player.addEffect(new net.minecraft.world.effect.MobEffectInstance(
                net.minecraft.world.effect.MobEffects.NIGHT_VISION, 100000, 0, false, false));
        level.setDayTime(6000);
        for (int x = -4; x < 32; x++) {
            for (int z = -6; z < 32; z++) {
                level.setBlock(new BlockPos(x, Y - 1, z), ModBlocks.TRAIN_FLOOR.get().defaultBlockState(), 2);
            }
        }
        Livery[] liveries = Livery.values();
        for (int i = 0; i < liveries.length; i++) {
            ModBlocks.LiverySet set = ModBlocks.LIVERIES.get(liveries[i]);
            int x = i * 2;
            facing(level, x, 0, set.seat().get(), Direction.NORTH);
            facing(level, x + 1, 0, set.bench().get(), Direction.NORTH);
            // second row: body wall with sliding doors (one closed, one open), window and nose
            put(level, x, 1, 8, set.body().get().defaultBlockState());
            door(level, x, 8, set.slidingDoor().get(), i % 2 == 1);
            put(level, x + 1, 0, 8, set.bodyPlain().get().defaultBlockState());
            put(level, x + 1, 1, 8, set.ribbonWindow().get().defaultBlockState());
            facingAt(level, x + 1, 2, 8, set.roofEdge().get(), Direction.NORTH);
            facingAt(level, x, 2, 8, set.roofEdge().get(), Direction.NORTH);
            facingAt(level, x, 0, 7, set.nose().get(), Direction.NORTH);
            facingAt(level, x + 1, 0, 7, set.nose().get(), Direction.NORTH);
            put(level, x, 3, 8, set.windowPane().get().defaultBlockState());
        }
        // a small loop, a ramp and powered track for each track style
        for (com.allaboard.TrackStyle style : com.allaboard.TrackStyle.values()) {
            int x0 = style.ordinal() * 6;
            int z0 = 23;
            Block t = ModBlocks.TRACKS.get(style).track().get();
            Block powered = ModBlocks.TRACKS.get(style).powered().get();
            track(level, x0, 0, z0, t, net.minecraft.world.level.block.state.properties.RailShape.SOUTH_EAST);
            track(level, x0 + 1, 0, z0, t, net.minecraft.world.level.block.state.properties.RailShape.EAST_WEST);
            track(level, x0 + 2, 0, z0, t, net.minecraft.world.level.block.state.properties.RailShape.SOUTH_WEST);
            track(level, x0, 0, z0 + 1, t, net.minecraft.world.level.block.state.properties.RailShape.NORTH_SOUTH);
            track(level, x0 + 2, 0, z0 + 1, t, net.minecraft.world.level.block.state.properties.RailShape.NORTH_SOUTH);
            track(level, x0, 0, z0 + 2, t, net.minecraft.world.level.block.state.properties.RailShape.NORTH_EAST);
            track(level, x0 + 1, 0, z0 + 2, t, net.minecraft.world.level.block.state.properties.RailShape.EAST_WEST);
            track(level, x0 + 2, 0, z0 + 2, t, net.minecraft.world.level.block.state.properties.RailShape.NORTH_WEST);
            track(level, x0 + 1, 0, z0 + 4, t, net.minecraft.world.level.block.state.properties.RailShape.ASCENDING_SOUTH);
            put(level, x0 + 1, 0, z0 + 5, Blocks.STONE.defaultBlockState());
            track(level, x0 + 1, 1, z0 + 5, t, net.minecraft.world.level.block.state.properties.RailShape.NORTH_SOUTH);
            put(level, x0 + 3, 0, z0 + 1, powered.defaultBlockState()
                    .setValue(net.minecraft.world.level.block.PoweredRailBlock.POWERED, true));
            put(level, x0 + 3, 0, z0 + 2, powered.defaultBlockState());
        }
        // shared parts row
        Block[] parts = {ModBlocks.BOGIE.get(), ModBlocks.POWERED_BOGIE.get(), ModBlocks.MAGLEV_GUIDEWAY.get(),
                ModBlocks.PANTOGRAPH.get(), ModBlocks.COUPLER.get()};
        for (int i = 0; i < parts.length; i++) {
            facingAt(level, i, 0, 16, parts[i], Direction.NORTH);
        }
        // poles: a floor-to-ceiling pole, a T up to a ceiling rail, and straps
        for (int y = 0; y < 3; y++) {
            put(level, 6, y, 16, ModBlocks.GRAB_POLE.get().defaultBlockState());
        }
        put(level, 6, 3, 16, ModBlocks.INTERIOR_PANEL.get().defaultBlockState());
        for (int x = 7; x < 10; x++) {
            put(level, x, 2, 16, ModBlocks.STEEL_HANDRAIL.get().defaultBlockState());
        }
        put(level, 10, 2, 16, ModBlocks.INTERIOR_PANEL.get().defaultBlockState());
        put(level, 8, 0, 16, ModBlocks.RED_GRAB_POLE.get().defaultBlockState());
        put(level, 8, 1, 16, ModBlocks.RED_GRAB_POLE.get().defaultBlockState());
        facingAt(level, 11, 2, 16, ModBlocks.HANGING_STRAPS.get(), Direction.NORTH);
        put(level, 11, 3, 16, ModBlocks.INTERIOR_PANEL.get().defaultBlockState());
        // refresh pole connections
        for (int x = 5; x < 12; x++) {
            for (int y = 0; y < 4; y++) {
                BlockPos pos = new BlockPos(x, Y + y, 16);
                BlockState s = level.getBlockState(pos);
                level.setBlock(pos, Block.updateFromNeighbourShapes(s, level, pos), 2);
            }
        }
    }

    private static void track(ServerLevel level, int x, int y, int z, Block track,
                              net.minecraft.world.level.block.state.properties.RailShape shape) {
        put(level, x, y, z, track.defaultBlockState().setValue(net.minecraft.world.level.block.RailBlock.SHAPE, shape));
    }

    private static void put(ServerLevel level, int x, int y, int z, BlockState state) {
        level.setBlock(new BlockPos(x, Y + y, z), state, 2);
    }

    private static void facing(ServerLevel level, int x, int z, Block block, Direction dir) {
        facingAt(level, x, 0, z, block, dir);
    }

    private static void facingAt(ServerLevel level, int x, int y, int z, Block block, Direction dir) {
        put(level, x, y, z, block.defaultBlockState().setValue(HorizontalDirectionalBlock.FACING, dir));
    }

    private static void door(ServerLevel level, int x, int z, Block door, boolean open) {
        BlockState lower = door.defaultBlockState().setValue(DoorBlock.FACING, Direction.SOUTH)
                .setValue(DoorBlock.OPEN, open);
        put(level, x, 0, z, lower);
        put(level, x, 1, z, lower.setValue(DoorBlock.HALF, DoubleBlockHalf.UPPER));
    }
}
