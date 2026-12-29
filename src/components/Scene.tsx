import { useEffect, useRef } from 'react';
import './Scene.css';

const stills = import.meta.glob<string>('../assets/scenes/*.webp', { eager: true, import: 'default' });
const [WIDTH, HEIGHT] = [480, 270];

interface SceneProps {
  name: string;
  alt: string;
  /** Which part stays in view when the box is narrower than the picture: 0 is the left edge, 1 the right */
  focus: number;
  active: boolean;
  paused: boolean;
}

/** A pixel-art picture: the still first, then the moving version once the page has loaded. */
const Scene = ({ name, alt, focus, active, paused }: SceneProps) => {
  const box = useRef<HTMLDivElement>(null);
  const worker = useRef<Worker>(null);
  const isPaused = useRef(paused);

  useEffect(() => {
    isPaused.current = paused;
    worker.current?.postMessage({ paused });
  }, [paused]);

  useEffect(() => {
    if (!active || !('transferControlToOffscreen' in HTMLCanvasElement.prototype)) return;
    const parent = box.current!;
    const canvas = document.createElement('canvas');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;

    // Scale by a whole number of screen pixels, so every art pixel is the same size
    const resize = new ResizeObserver(() => {
      const { clientWidth, clientHeight } = parent;
      const scale =
        Math.ceil(Math.max(clientWidth / WIDTH, clientHeight / HEIGHT) * devicePixelRatio - 0.02) / devicePixelRatio;
      canvas.style.width = `${WIDTH * scale}px`;
      canvas.style.left = `${Math.round((clientWidth - WIDTH * scale) * focus)}px`;
      canvas.style.top = `${Math.round((clientHeight - HEIGHT * scale) * 0.55)}px`;
    });

    const start = () => {
      parent.append(canvas);
      resize.observe(parent);
      worker.current = new Worker(new URL('../scenes/worker.js', import.meta.url), { type: 'module' });
      worker.current.onmessage = () => canvas.classList.add('ready');
      const offscreen = canvas.transferControlToOffscreen();
      worker.current.postMessage({ scene: name, canvas: offscreen, paused: isPaused.current }, [offscreen]);
    };
    if (document.readyState === 'complete') start();
    else addEventListener('load', start);

    return () => {
      removeEventListener('load', start);
      resize.disconnect();
      worker.current?.terminate();
      worker.current = null;
      canvas.remove();
    };
  }, [active, name, focus]);

  return (
    <div ref={box} className="scene">
      <img
        src={stills[`../assets/scenes/${name}.webp`]}
        alt={alt}
        width={WIDTH}
        height={HEIGHT}
        loading={active ? 'eager' : 'lazy'}
        draggable={false}
        style={{ objectPosition: `${focus * 100}% 55%` }}
      />
    </div>
  );
};

export default Scene;
