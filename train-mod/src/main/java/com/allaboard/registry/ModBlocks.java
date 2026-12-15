package com.allaboard.registry;

import com.allaboard.AllAboard;
import com.allaboard.Livery;
import com.allaboard.TrackStyle;
import com.allaboard.block.PoweredTrackBlock;
import com.allaboard.block.TrackBlock;
import com.allaboard.block.ConnectingPoleBlock;
import com.allaboard.block.FacingShapeBlock;
import com.allaboard.block.PoleBlock;
import com.allaboard.block.SeatBlock;
import com.allaboard.block.ShapedBlock;
import com.allaboard.block.SlidingDoorBlock;
import com.allaboard.block.SlopeBlock;
import com.allaboard.block.WindowBlock;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.world.item.BlockItem;
import net.minecraft.world.item.DoubleHighBlockItem;
import net.minecraft.world.item.Item;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.DoorBlock;
import net.minecraft.world.level.block.IronBarsBlock;
import net.minecraft.world.level.block.SlabBlock;
import net.minecraft.world.level.block.SoundType;
import net.minecraft.world.level.block.state.BlockBehaviour.Properties;
import net.minecraft.world.level.block.state.properties.BlockSetType;
import net.minecraft.world.level.material.MapColor;
import net.minecraftforge.registries.DeferredRegister;
import net.minecraftforge.registries.ForgeRegistries;
import net.minecraftforge.registries.RegistryObject;

import java.util.ArrayList;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.function.Supplier;

public final class ModBlocks {
    private ModBlocks() {}

    public static final DeferredRegister<Block> BLOCKS = DeferredRegister.create(ForgeRegistries.BLOCKS, AllAboard.MOD_ID);

    /** Every block item, in creative-tab order. */
    public static final List<RegistryObject<? extends Item>> TAB_ORDER = new ArrayList<>();

    /** Train doors open by hand and sound like metal doors. */
    public static final BlockSetType TRAIN_DOOR_SET = BlockSetType.register(new BlockSetType(
            AllAboard.MOD_ID + ":train", true, SoundType.METAL,
            SoundEvents.IRON_DOOR_CLOSE, SoundEvents.IRON_DOOR_OPEN,
            SoundEvents.IRON_TRAPDOOR_CLOSE, SoundEvents.IRON_TRAPDOOR_OPEN,
            SoundEvents.METAL_PRESSURE_PLATE_CLICK_OFF, SoundEvents.METAL_PRESSURE_PLATE_CLICK_ON,
            SoundEvents.STONE_BUTTON_CLICK_OFF, SoundEvents.STONE_BUTTON_CLICK_ON));

    /** One full set of blocks for a livery. */
    public record LiverySet(
            RegistryObject<Block> body, RegistryObject<Block> bodyPlain, RegistryObject<Block> bodySlab,
            RegistryObject<Block> roof, RegistryObject<Block> roofSlab, RegistryObject<Block> roofEdge,
            RegistryObject<Block> window,
            RegistryObject<Block> ribbonWindow, RegistryObject<Block> windowPane,
            RegistryObject<Block> door, RegistryObject<Block> slidingDoor, RegistryObject<Block> nose,
            RegistryObject<Block> seat, RegistryObject<Block> bench) {}

    public static final Map<Livery, LiverySet> LIVERIES = new EnumMap<>(Livery.class);

    static {
        for (Livery livery : Livery.values()) {
            String id = livery.id();
            Supplier<Properties> metal = () -> Properties.of().mapColor(livery.mapColor())
                    .strength(2.0f, 6.0f).sound(SoundType.METAL);
            Supplier<Properties> glass = () -> Properties.of().mapColor(livery.mapColor())
                    .strength(0.5f).sound(SoundType.GLASS).noOcclusion()
                    .isValidSpawn((s, l, p, e) -> false).isRedstoneConductor((s, l, p) -> false)
                    .isSuffocating((s, l, p) -> false).isViewBlocking((s, l, p) -> false);
            Supplier<Properties> cushion = () -> Properties.of().mapColor(livery.mapColor())
                    .strength(1.0f).sound(SoundType.WOOL).noOcclusion();
            LIVERIES.put(livery, new LiverySet(
                    block(id + "_body", () -> new Block(metal.get())),
                    block(id + "_body_plain", () -> new Block(metal.get())),
                    block(id + "_body_slab", () -> new SlabBlock(metal.get())),
                    block(id + "_roof", () -> new Block(metal.get())),
                    block(id + "_roof_slab", () -> new SlabBlock(metal.get())),
                    block(id + "_roof_edge", () -> new SlopeBlock.RoundedEdge(metal.get().noOcclusion())),
                    block(id + "_window", () -> new WindowBlock(glass.get())),
                    block(id + "_ribbon_window", () -> new WindowBlock(glass.get())),
                    block(id + "_window_pane", () -> new IronBarsBlock(glass.get())),
                    block(id + "_door", () -> new DoorBlock(metal.get().noOcclusion(), TRAIN_DOOR_SET),
                            b -> new DoubleHighBlockItem(b, new Item.Properties())),
                    block(id + "_sliding_door", () -> new SlidingDoorBlock(metal.get().noOcclusion(), TRAIN_DOOR_SET),
                            b -> new DoubleHighBlockItem(b, new Item.Properties())),
                    block(id + "_nose", () -> new SlopeBlock(metal.get().noOcclusion())),
                    block(id + "_seat", () -> new SeatBlock(cushion.get())),
                    block(id + "_bench", () -> SeatBlock.bench(cushion.get()))));
        }
    }

    // ---- Railway tracks ----

    public record TrackSet(RegistryObject<Block> track, RegistryObject<Block> powered) {}

    public static final Map<TrackStyle, TrackSet> TRACKS = new EnumMap<>(TrackStyle.class);

    static {
        for (TrackStyle style : TrackStyle.values()) {
            Supplier<Properties> rail = () -> Properties.of().mapColor(MapColor.METAL).noCollission()
                    .strength(0.7f).sound(SoundType.METAL);
            TRACKS.put(style, new TrackSet(
                    block(style.id(), () -> new TrackBlock(rail.get(), style.maxSpeed())),
                    block("powered_" + style.id(), () -> new PoweredTrackBlock(rail.get(), style.maxSpeed()))));
        }
    }

    // ---- Parts shared by every train ----

    private static Properties parts() {
        return Properties.of().mapColor(MapColor.METAL).strength(2.0f, 6.0f).sound(SoundType.METAL).noOcclusion();
    }

    public static final RegistryObject<Block> BOGIE = block("bogie",
            () -> new FacingShapeBlock(parts(), false, new double[]{0, 0, 0, 16, 9, 16}));
    public static final RegistryObject<Block> POWERED_BOGIE = block("powered_bogie",
            () -> new FacingShapeBlock(parts(), false, new double[]{0, 0, 0, 16, 9, 16}));
    public static final RegistryObject<Block> MAGLEV_GUIDEWAY = block("maglev_guideway",
            () -> new FacingShapeBlock(Properties.of().mapColor(MapColor.STONE).strength(3.0f, 9.0f)
                    .sound(SoundType.STONE), false, new double[]{0, 0, 0, 16, 15, 16}));
    public static final RegistryObject<Block> PANTOGRAPH = block("pantograph",
            () -> new FacingShapeBlock(parts().noCollission(), false, new double[]{2, 0, 2, 14, 12, 14}));
    public static final RegistryObject<Block> HEADLIGHT = block("headlight",
            () -> new FacingShapeBlock(parts().lightLevel(s -> 15), true, new double[]{3, 3, 0, 13, 13, 4}));
    public static final RegistryObject<Block> TAILLIGHT = block("taillight",
            () -> new FacingShapeBlock(parts().lightLevel(s -> 7), true, new double[]{4, 4, 0, 12, 12, 3}));
    public static final RegistryObject<Block> DESTINATION_SIGN = block("destination_sign",
            () -> new FacingShapeBlock(parts().lightLevel(s -> 8), true, new double[]{0, 4, 0, 16, 12, 2}));
    public static final RegistryObject<Block> LUGGAGE_RACK = block("luggage_rack",
            () -> new FacingShapeBlock(parts(), true, new double[]{0, 12, 0, 16, 14, 9}));
    public static final RegistryObject<Block> COUPLER = block("coupler",
            () -> new FacingShapeBlock(parts(), true, new double[]{5, 4, 0, 11, 10, 16}));
    public static final RegistryObject<Block> CEILING_LIGHT = block("ceiling_light",
            () -> new ShapedBlock(parts().lightLevel(s -> 15), 2, 14, 2, 14, 16, 14));
    public static final RegistryObject<Block> GRAB_POLE = block("grab_pole", () -> new ConnectingPoleBlock(parts()));
    public static final RegistryObject<Block> STEEL_HANDRAIL = block("steel_handrail", () -> new ConnectingPoleBlock(parts()));
    public static final RegistryObject<Block> RED_GRAB_POLE = block("red_grab_pole", () -> new ConnectingPoleBlock(parts()));
    public static final RegistryObject<Block> BLUE_GRAB_POLE = block("blue_grab_pole", () -> new ConnectingPoleBlock(parts()));
    public static final RegistryObject<Block> GREEN_GRAB_POLE = block("green_grab_pole", () -> new ConnectingPoleBlock(parts()));
    public static final RegistryObject<Block> ORANGE_GRAB_POLE = block("orange_grab_pole", () -> new ConnectingPoleBlock(parts()));
    public static final RegistryObject<Block> HANGING_STRAPS = block("hanging_straps",
            () -> new FacingShapeBlock(parts().noCollission(), false, new double[]{0, 4, 6, 16, 16, 10}));
    public static final RegistryObject<Block> CATENARY_WIRE = block("catenary_wire",
            () -> new PoleBlock(parts().noCollission(), 1));
    public static final RegistryObject<Block> CATENARY_MAST = block("catenary_mast",
            () -> new PoleBlock(parts(), 6));
    public static final RegistryObject<Block> TRAIN_FLOOR = block("train_floor",
            () -> new Block(Properties.of().mapColor(MapColor.COLOR_GRAY).strength(1.5f).sound(SoundType.STONE)));
    public static final RegistryObject<Block> TRAIN_FLOOR_SLAB = block("train_floor_slab",
            () -> new SlabBlock(Properties.of().mapColor(MapColor.COLOR_GRAY).strength(1.5f).sound(SoundType.STONE)));
    public static final RegistryObject<Block> INTERIOR_PANEL = block("interior_panel",
            () -> new Block(Properties.of().mapColor(MapColor.SAND).strength(1.5f).sound(SoundType.METAL)));
    public static final RegistryObject<Block> GANGWAY = block("gangway",
            () -> new Block(Properties.of().mapColor(MapColor.COLOR_BLACK).strength(1.0f).sound(SoundType.WOOL)));

    // ---- helpers ----

    private static RegistryObject<Block> block(String name, Supplier<Block> factory) {
        return block(name, factory, b -> new BlockItem(b, new Item.Properties()));
    }

    private static RegistryObject<Block> block(String name, Supplier<Block> factory, Function<Block, Item> item) {
        RegistryObject<Block> block = BLOCKS.register(name, factory);
        TAB_ORDER.add(ModItems.ITEMS.register(name, () -> item.apply(block.get())));
        return block;
    }
}
