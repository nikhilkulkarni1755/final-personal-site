import { useLayoutEffect, useState } from 'react';

/** Whether pictures are paused. They start that way for people who ask their device for less motion. */
export function usePaused() {
  const [paused, setPaused] = useState(false);

  useLayoutEffect(() => {
    // The first render has to match the saved HTML, so what this browser knows comes after
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPaused(matchMedia('(prefers-reduced-motion: reduce)').matches);
  }, []);

  return [paused, setPaused] as const;
}
