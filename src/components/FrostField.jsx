import { useEffect, useRef } from "react";

export default function FrostField({ pointerRef }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reduce = media.matches;
    let raf = 0;
    let width = 0;
    let height = 0;
    const shards = [];

    const seed = () => {
      shards.length = 0;
      const count = Math.max(70, Math.round((width * height) / 18000));
      for (let i = 0; i < count; i += 1) {
        const dendrite = Math.random() > 0.84;
        const bright = Math.random() > 0.78;
        shards.push({
          x: Math.random() * width,
          y: Math.random() * height,
          len: dendrite ? 8 + Math.random() * 18 : 16 + Math.random() * 54,
          thick: bright ? 1.15 : 0.55,
          v: Math.random() * 0.11 + 0.02,
          drift: (Math.random() - 0.5) * 0.08,
          angle: dendrite ? Math.random() * Math.PI : (Math.random() - 0.5) * 0.55,
          spin: (Math.random() - 0.5) * 0.002,
          a: bright ? 0.35 + Math.random() * 0.4 : 0.08 + Math.random() * 0.16,
          bright,
        });
      }
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seed();
    };

    const draw = () => {
      ctx.clearRect(0, 0, width, height);
      const pointer = pointerRef.current;

      if (pointer) {
        const glow = ctx.createRadialGradient(
          pointer.x,
          pointer.y,
          10,
          pointer.x,
          pointer.y,
          220
        );
        glow.addColorStop(0, "rgba(255, 255, 255, 0.07)");
        glow.addColorStop(1, "rgba(255, 255, 255, 0)");
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, width, height);
      }

      for (const shard of shards) {
        if (!reduce) {
          shard.y += shard.v;
          shard.x += shard.drift;
          shard.angle += shard.spin;
          if (pointer) {
            const dx = shard.x - pointer.x;
            const dy = shard.y - pointer.y;
            const dist = Math.hypot(dx, dy);
            const reach = 190;
            if (dist < reach && dist > 0.01) {
              const push = (1 - dist / reach) * 1.35;
              shard.x += (dx / dist) * push;
              shard.y += (dy / dist) * push;
              shard.angle += 0.01;
            }
          }
          if (shard.y > height + 20) {
            shard.y = -20;
            shard.x = Math.random() * width;
          }
          if (shard.x < -40) shard.x = width + 40;
          if (shard.x > width + 40) shard.x = -40;
        }

        ctx.save();
        ctx.translate(shard.x, shard.y);
        ctx.rotate(shard.angle);
        ctx.fillStyle = shard.bright
          ? `rgba(244, 248, 252, ${shard.a})`
          : `rgba(176, 192, 214, ${shard.a})`;
        ctx.fillRect(-shard.len / 2, -shard.thick / 2, shard.len, shard.thick);
        ctx.restore();
      }

      if (!reduce) raf = requestAnimationFrame(draw);
    };

    const onReduce = () => {
      reduce = media.matches;
      if (!reduce) {
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(draw);
      }
    };

    resize();
    draw();
    window.addEventListener("resize", resize);
    media.addEventListener("change", onReduce);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      media.removeEventListener("change", onReduce);
    };
  }, [pointerRef]);

  return <canvas ref={canvasRef} className="frost" aria-hidden="true" />;
}
