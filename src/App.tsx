/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef } from 'react';
import { GameEngine } from './game/engine';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.focus();
    const engine = new GameEngine(canvas);
    return engine.mount();
  }, []);

  return (
    <main className="w-screen h-screen bg-[#040408] flex items-center justify-center overflow-hidden select-none">
      <canvas
        ref={canvasRef}
        width={1280}
        height={720}
        tabIndex={0}
        aria-label="TITAN PARRY"
        className="max-w-full max-h-full aspect-video pixel-canvas shadow-[0_0_70px_rgba(0,0,0,0.95)] bg-[#070810] outline-none"
      />
    </main>
  );
}
