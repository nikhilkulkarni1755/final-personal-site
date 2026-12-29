import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import Scene from './Scene';
import { usePaused } from '../hooks/usePaused';

interface PostPictureProps {
  name: string;
  alt: string;
  /** What the reader has done to the picture */
  state: unknown;
  /** Buttons laid over the picture */
  overlay?: ReactNode;
  /** What the picture shows now */
  caption: string;
  /** A control under the picture */
  children?: ReactNode;
}

/** The picture at the top of a blog post. It stops once scrolled past. */
const PostPicture = ({ name, alt, state, overlay, caption, children }: PostPictureProps) => {
  const figure = useRef<HTMLElement>(null);
  const [paused, setPaused] = usePaused();
  const [visible, setVisible] = useState(false);
  // An iPhone freezes a picture that is first drawn off screen
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      setVisible(entry.isIntersecting);
      setSeen((before) => before || entry.isIntersecting);
    });
    observer.observe(figure.current!);
    return () => observer.disconnect();
  }, []);

  return (
    <figure ref={figure} className="rounded-xl overflow-hidden border border-[#d0d0e0] dark:border-[#2a2a45] bg-[#f0f0f8] dark:bg-[#10101a]">
      <div className="relative aspect-video">
        <Scene name={name} alt={alt} fit active={seen} paused={paused || !visible} onPause={() => setPaused(!paused)} state={state} />
        {overlay}
      </div>
      <figcaption className="flex flex-wrap items-center gap-x-5 gap-y-3 p-4 text-[#001F3F] dark:text-[#e8e8f0]">
        {children}
        <span role="status" className="flex-1 basis-60 min-h-12">
          {caption}
        </span>
      </figcaption>
    </figure>
  );
};

export default PostPicture;
