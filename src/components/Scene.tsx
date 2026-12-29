import { useEffect, useRef } from 'react';
import { Pause, Play } from 'lucide-react';
import './Scene.css';

const stills = import.meta.glob<string>('../assets/scenes/*.webp', { eager: true, import: 'default' });
const [WIDTH, HEIGHT] = [480, 270];

interface SceneProps {
  name: string;
  alt: string;
  /** Which part stays in view when the box is narrower than the picture: 0 is the left edge, 1 the right */
  focus?: number;
  active: boolean;
  paused: boolean;
  onPause: () => void;
  /** Passed to the picture's `show`, if it has one */
  state?: unknown;
}

/** A pixel-art picture: the still first, then the moving version once the page has loaded. */
const Scene = ({ name, alt, focus = 0.5, active, paused, onPause, state }: SceneProps) => {
  const box = useRef<HTMLDivElement>(null);
  const worker = useRef<Worker>(null);
  const latest = useRef({ paused, state });

  useEffect(() => {
    latest.current = { paused, state };
    worker.current?.postMessage(latest.current);
  }, [paused, state]);

  useEffect(() => {
    if (!active || !('transferControlToOffscreen' in HTMLCanvasElement.prototype)) return;
    const canvas = document.createElement('canvas');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;

    const start = () => {
      box.current!.append(canvas);
      worker.current = new Worker(new URL('../scenes/worker.js', import.meta.url), { type: 'module' });
      worker.current.onmessage = () => canvas.classList.add('ready');
      const offscreen = canvas.transferControlToOffscreen();
      worker.current.postMessage({ scene: name, canvas: offscreen, ...latest.current }, [offscreen]);
    };
    if (document.readyState === 'complete') start();
    else addEventListener('load', start);

    return () => {
      removeEventListener('load', start);
      worker.current?.terminate();
      worker.current = null;
      canvas.remove();
    };
  }, [active, name]);

  return (
    <div ref={box} className="scene" style={{ objectPosition: `${focus * 100}% 55%` }}>
      <img
        src={stills[`../assets/scenes/${name}.webp`]}
        alt={alt}
        width={WIDTH}
        height={HEIGHT}
        loading={active ? 'eager' : 'lazy'}
        draggable={false}
      />
      <button onClick={onPause} aria-label={paused ? 'Play picture' : 'Pause picture'}>
        {paused ? <><Play /> Play</> : <Pause />}
      </button>
    </div>
  );
};

export default Scene;
