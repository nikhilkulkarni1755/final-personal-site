import { lazy, Suspense, useEffect } from 'react';
import { AnimatePresence } from 'framer-motion';
import { Routes, Route, useLocation } from 'react-router-dom';
import { ThemeProvider } from './hooks/useDarkMode';
import Header from './components/Header';
import Footer from './components/Footer';
import pages from './data/pages.json';
import topics from './data/links.json';

const Home = lazy(() => import('./pages/Home'));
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

function AppContent() {
  const { pathname } = useLocation();

  useEffect(() => {
    const page = [...pages, ...topics].find((page) => page.path === pathname);
    if (page) document.title = page.title;
  }, [pathname]);

  return (
    <div className="flex flex-col min-h-screen">
      <Header />
      <main className="flex-grow">
        {/* Entrance animations are for moving between pages: the first page shows at once */}
        <AnimatePresence initial={false}>
          <Suspense>
            <Routes>
              <Route path="/" element={<Home />} />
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
          </Suspense>
        </AnimatePresence>
      </main>
      {/* Topics fill the screen and have their own bar */}
      {!topics.some((topic) => topic.path === pathname) && <Footer />}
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
