package com.allaboard.entity;

import com.allaboard.block.SeatBlock;
import com.allaboard.registry.ModEntities;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.network.protocol.Packet;
import net.minecraft.network.protocol.game.ClientGamePacketListener;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.vehicle.DismountHelper;
import net.minecraft.world.level.Level;
import net.minecraft.world.phys.Vec3;
import net.minecraftforge.network.NetworkHooks;

/** Invisible entity a player rides while sitting in a {@link SeatBlock}. Removes itself when empty. */
public class SeatEntity extends Entity {
    public SeatEntity(EntityType<? extends SeatEntity> type, Level level) {
        super(type, level);
        this.noPhysics = true;
    }

    public SeatEntity(Level level, BlockPos pos, Direction facing) {
        this(ModEntities.SEAT.get(), level);
        setPos(pos.getX() + 0.5, pos.getY() + SeatBlock.SIT_HEIGHT, pos.getZ() + 0.5);
        setYRot(facing.toYRot());
        setXRot(0);
    }

    @Override
    public void tick() {
        super.tick();
        if (level().isClientSide) {
            return;
        }
        BlockPos pos = blockPosition();
        if (getPassengers().isEmpty() || !(level().getBlockState(pos).getBlock() instanceof SeatBlock)) {
            ejectPassengers();
            discard();
        }
    }

    @Override
    public double getPassengersRidingOffset() {
        return 0.0;
    }

    @Override
    protected void positionRider(Entity passenger, MoveFunction move) {
        super.positionRider(passenger, move);
        if (passenger instanceof LivingEntity living && tickCount < 2) {
            // Face forward out of the seat when first sitting down.
            living.setYRot(getYRot());
            living.setYHeadRot(getYRot());
            living.yBodyRot = getYRot();
        }
    }

    @Override
    public Vec3 getDismountLocationForPassenger(LivingEntity passenger) {
        BlockPos seat = blockPosition();
        Direction front = Direction.fromYRot(getYRot());
        Direction[] order = {front, front.getClockWise(), front.getCounterClockWise(), front.getOpposite()};
        for (Direction dir : order) {
            for (BlockPos candidate : new BlockPos[]{seat.relative(dir), seat.relative(dir).below()}) {
                Vec3 spot = DismountHelper.findSafeDismountLocation(passenger.getType(), level(), candidate, true);
                if (spot != null) {
                    return spot;
                }
            }
        }
        return new Vec3(getX(), seat.getY() + 1.0, getZ());
    }

    @Override
    protected void defineSynchedData() {
    }

    @Override
    protected void readAdditionalSaveData(CompoundTag tag) {
    }

    @Override
    protected void addAdditionalSaveData(CompoundTag tag) {
    }

    @Override
    public boolean shouldBeSaved() {
        return false;
    }

    @Override
    public Packet<ClientGamePacketListener> getAddEntityPacket() {
        return NetworkHooks.getEntitySpawningPacket(this);
    }
}
