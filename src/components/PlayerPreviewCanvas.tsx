import { useEffect, useRef } from 'react';
import {
  drawAbyssCloakPreview,
  drawChibiSlime,
  drawFloatingAshuraRing,
  drawFloatingElderCore,
  drawFloatingRuneTablet,
  drawStaticScarfTail,
  drawTyrantTail,
  getPlayerSpriteSet,
  visualSelectionFromEquipped,
} from '../game/playerSprites';
import { EquipmentSlot, PlayerComputedStats } from '../game/types';

export type PreviewPose = 'IDLE' | 'RUN' | 'ATTACK' | 'PARRY';

interface PlayerPreviewCanvasProps {
  equipped: Record<EquipmentSlot, string | null>;
  stats: PlayerComputedStats;
  pose: PreviewPose;
}

const LOGICAL_W = 56;
const LOGICAL_H = 44;

export function PlayerPreviewCanvas({ equipped, stats, pose }: PlayerPreviewCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;

    const sprites = getPlayerSpriteSet(
      visualSelectionFromEquipped(
        equipped,
        stats.weaponPalette,
        stats.accessoryVisualStyle,
        stats.accessoryPrimaryColor,
        stats.accessoryAccentColor,
        stats.evolvedIds
      )
    );

    let rafId = 0;
    const footX = 26;
    const footY = 36;

    const render = (now: number) => {
      ctx.clearRect(0, 0, LOGICAL_W, LOGICAL_H);

      // Subtle arena floor plate
      ctx.fillStyle = '#090f1d';
      ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
      ctx.fillStyle = '#121b30';
      ctx.fillRect(0, footY, LOGICAL_W, LOGICAL_H - footY);
      ctx.fillStyle = '#29395b';
      ctx.fillRect(0, footY, LOGICAL_W, 1);

      // Soft ground contact shadow
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(footX - 8, footY - 1, 16, 2);

      const spritePose =
        pose === 'RUN' ? 'run1' : pose === 'ATTACK' ? 'attack' : pose === 'PARRY' ? 'parry' : 'idle';

      // Animated accessory behind player
      if (stats.accessoryVisualStyle === 'cloak') {
        drawStaticScarfTail(
          ctx,
          footX,
          footY,
          1,
          now,
          stats.equippedBodyId,
          stats.accessoryPrimaryColor,
          stats.accessoryAccentColor,
          pose === 'RUN',
          stats.equippedLegsId,
          spritePose
        );
      } else if (stats.accessoryVisualStyle === 'abyss_cloak') {
        drawAbyssCloakPreview(
          ctx,
          footX,
          footY,
          now,
          stats.accessoryPrimaryColor,
          stats.accessoryAccentColor
        );
      } else if (stats.accessoryVisualStyle === 'emblem') {
        drawFloatingRuneTablet(
          ctx,
          footX,
          footY,
          1,
          now,
          stats.accessoryPrimaryColor,
          stats.accessoryAccentColor
        );
      } else if (stats.accessoryVisualStyle === 'slime_pet') {
        drawChibiSlime(
          ctx,
          footX - 13,
          footY,
          1,
          now,
          pose === 'RUN',
          stats.accessoryPrimaryColor,
          stats.accessoryAccentColor
        );
      } else if (stats.accessoryVisualStyle === 'tail') {
        drawTyrantTail(
          ctx,
          footX,
          footY,
          1,
          now,
          pose === 'RUN',
          stats.accessoryPrimaryColor,
          stats.accessoryAccentColor,
          stats.equippedBodyId,
          stats.equippedLegsId,
          spritePose
        );
      } else if (stats.accessoryVisualStyle === 'elder_core') {
        drawFloatingElderCore(
          ctx,
          footX,
          footY,
          1,
          now,
          stats.accessoryPrimaryColor,
          stats.accessoryAccentColor
        );
      } else if (stats.accessoryVisualStyle === 'ashura_ring') {
        drawFloatingAshuraRing(
          ctx,
          footX,
          footY,
          1,
          now,
          stats.accessoryPrimaryColor,
          stats.accessoryAccentColor,
          stats.equippedBodyId,
          stats.equippedLegsId,
          spritePose
        );
      }

      let spr = sprites.idle;
      if (pose === 'RUN') {
        const runFrames = [sprites.run1, sprites.run2, sprites.run3, sprites.run4];
        spr = runFrames[Math.floor(now / 115) % 4];
      } else if (pose === 'ATTACK') {
        spr = sprites.attack;
      } else if (pose === 'PARRY') {
        spr = sprites.parry;
      }

      ctx.drawImage(spr, footX - sprites.anchorX, footY - sprites.anchorY);

      // Show a crisp subtle slash arc accent on ATTACK preview
      if (pose === 'ATTACK') {
        ctx.fillStyle = stats.weaponPalette.slashLight;
        const pulse = Math.sin(now * 0.01);
        if (pulse > -0.2) {
          ctx.fillRect(footX + 14, footY - 14, 2, 1);
          ctx.fillRect(footX + 16, footY - 13, 1, 3);
          ctx.fillRect(footX + 15, footY - 10, 2, 1);
        }
      }

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, [equipped, stats, pose]);

  return (
    <canvas
      ref={canvasRef}
      width={LOGICAL_W}
      height={LOGICAL_H}
      className="w-full h-full block pixel-canvas"
      style={{ imageRendering: 'pixelated' }}
    />
  );
}
