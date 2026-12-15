package com.allaboard.block;

import net.minecraft.core.Direction;
import net.minecraft.world.phys.shapes.Shapes;
import net.minecraft.world.phys.shapes.VoxelShape;

import java.util.EnumMap;
import java.util.Map;

/** Builds per-facing shapes from boxes drawn for a block that faces NORTH (pixel units, 0-16). */
public final class ShapeUtil {
    private ShapeUtil() {}

    public static Map<Direction, VoxelShape> horizontal(double[]... northBoxes) {
        Map<Direction, VoxelShape> map = new EnumMap<>(Direction.class);
        for (Direction dir : Direction.Plane.HORIZONTAL) {
            VoxelShape shape = Shapes.empty();
            for (double[] b : northBoxes) {
                shape = Shapes.or(shape, rotated(b, dir));
            }
            map.put(dir, shape.optimize());
        }
        return map;
    }

    /** Rotates a box (pixel units) clockwise seen from above by the given number of quarter turns. */
    public static VoxelShape rotate(double[] b, int quarterTurns) {
        double x1 = b[0], z1 = b[2], x2 = b[3], z2 = b[5];
        for (int i = 0; i < (quarterTurns & 3); i++) {
            double nx1 = 16 - z2, nx2 = 16 - z1;
            z1 = x1;
            z2 = x2;
            x1 = nx1;
            x2 = nx2;
        }
        return box(x1, b[1], z1, x2, b[4], z2);
    }

    /** Rotates a north-facing box clockwise (seen from above) to the given facing. */
    private static VoxelShape rotated(double[] b, Direction dir) {
        double x1 = b[0], y1 = b[1], z1 = b[2], x2 = b[3], y2 = b[4], z2 = b[5];
        return switch (dir) {
            case EAST -> box(16 - z2, y1, x1, 16 - z1, y2, x2);
            case SOUTH -> box(16 - x2, y1, 16 - z2, 16 - x1, y2, 16 - z1);
            case WEST -> box(z1, y1, 16 - x2, z2, y2, 16 - x1);
            default -> box(x1, y1, z1, x2, y2, z2);
        };
    }

    private static VoxelShape box(double x1, double y1, double z1, double x2, double y2, double z2) {
        return Shapes.box(x1 / 16, y1 / 16, z1 / 16, x2 / 16, y2 / 16, z2 / 16);
    }
}
