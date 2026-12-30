import { lazy, Suspense, useEffect, useRef } from 'react';
import { AnimatePresence } from 'framer-motion';
import { Routes, Route, useLocation, useNavigationType } from 'react-router-dom';
import { ThemeProvider } from './hooks/useDarkMode';
import Header from './components/Header';
import Footer from './components/Footer';
import pages from './data/pages.json';
import topics from './data/links.json';

const Topics = lazy(() => import('./pages/Topics'));
const Projects = lazy(() => import('./pages/Projects'));
const Blog = lazy(() => import('./pages/Blog'));
const BlogPost = lazy(() => import('./pages/BlogPost'));
const InterestingFinds = lazy(() => import('./pages/InterestingFinds'));
const FindDetail = lazy(() => import('./pages/FindDetail'));
const Bot = lazy(() => import('./pages/Bot'));
const About = lazy(() => import('./pages/About'));
const Privacy = lazy(() => import('./pages/Privacy'));
const VoiceAgent = lazy(() => import('./pages/VoiceAgent'));
const MatmulTutorial = lazy(() => import('./pages/MatmulTutorial'));
const LinkedinAgentPost = lazy(() => import('./pages/LinkedinAgentPost'));
const DockerSecretsPost = lazy(() => import('./pages/DockerSecretsPost'));
const FireworksAI = lazy(() => import('./pages/FireworksAI'));
const NotFound = lazy(() => import('./pages/NotFound'));

const isTopic = (path: string) => topics.some((topic) => topic.path === path);

/** Sits beside the page, so it runs once a new page has loaded, not when a link is clicked */
function PageChange() {
  const { pathname, hash } = useLocation();
  const type = useNavigationType();
  const last = useRef(pathname);

  useEffect(() => {
    const from = last.current;
    last.current = pathname;
    const page = [...pages, ...topics].find((page) => page.path === pathname);
    if (page) document.title = page.title;
    // The first page needs no help, and Topics looks after moving between its own
    if (from === pathname || (isTopic(from) && isTopic(pathname))) return;
    if (type === 'PUSH' && !hash) scrollTo({ top: 0, behavior: 'instant' });
    // Screen readers read out the heading that gets focus
    const heading = [...document.querySelectorAll<HTMLElement>('main h1')].find((h1) => !h1.closest('[inert]'));
    if (!heading) return;
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
  }, [pathname, hash, type]);

  return null;
}

function AppContent() {
  const { pathname } = useLocation();

  return (
    <div className="flex flex-col min-h-svh pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)]">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[60] focus:px-4 focus:py-3 focus:rounded-lg bg-[#001F3F] dark:bg-white text-white dark:text-[#001F3F]"
      >
        Skip to content
      </a>
      <Header />
      <main id="main" tabIndex={-1} className="flex-grow outline-none">
        {/* Entrance animations are for moving between pages: the first page shows at once */}
        <AnimatePresence initial={false}>
          <Suspense>
            <Routes>
              {topics.map(({ path }) => (
                <Route key="topic" path={path} element={<Topics />} />
              ))}
              <Route path="/projects" element={<Projects />} />
              <Route path="/blog" element={<Blog />} />
              <Route path="/blog/matmul-to-ai" element={<MatmulTutorial />} />
              <Route path="/blog/linkedin-agent" element={<LinkedinAgentPost />} />
              <Route path="/blog/docker-secrets-injection" element={<DockerSecretsPost />} />
              <Route path="/blog/:slug" element={<BlogPost />} />
              <Route path="/interesting-finds" element={<InterestingFinds />} />
              <Route path="/interesting-finds/:slug" element={<FindDetail />} />
              <Route path="/bot" element={<Bot />} />
              <Route path="/about" element={<About />} />
              <Route path="/privacy-policy" element={<Privacy />} />
              <Route path="/voice-agent" element={<VoiceAgent />} />
              <Route path="/inference-end-to-end" element={<FireworksAI />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
            <PageChange />
          </Suspense>
        </AnimatePresence>
      </main>
      {/* Topics fill the screen and have their own bar */}
      {!isTopic(pathname) && <Footer />}
    </div>
  );
}

function App() {
  return (
    <ThemeProvider>
      <AppContent />
    </ThemeProvider>
  );
}

export default App;
