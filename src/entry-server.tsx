import { StrictMode } from 'react';
import { prerender } from 'react-dom/static';
import { StaticRouter } from 'react-router-dom';
import App from './App';

// The whole page goes in one piece, so it is readable before (or without) any script.
export const render = async (path: string) => {
  const { prelude } = await prerender(
    <StrictMode>
      <StaticRouter location={path}>
        <App />
      </StaticRouter>
    </StrictMode>,
    { progressiveChunkSize: Infinity }
  );
  return new Response(prelude).text();
};
