import { BrowserRouter as Router, Navigate, Routes, Route } from 'react-router-dom';
import { ThemeProvider } from './hooks/useDarkMode';
import Header from './components/Header';
import Footer from './components/Footer';
import Home from './pages/Home';
import Projects from './pages/Projects';
import Blog from './pages/Blog';
import BlogPost from './pages/BlogPost';
import InterestingFinds from './pages/InterestingFinds';
import FindDetail from './pages/FindDetail';
import Bot from './pages/Bot';
import About from './pages/About';
import Privacy from './pages/Privacy';
import VoiceAgent from './pages/VoiceAgent';
import MatmulTutorial from './pages/MatmulTutorial';
import LinkedinAgentPost from './pages/LinkedinAgentPost';
import DockerSecretsPost from './pages/DockerSecretsPost';
import FireworksAI from './pages/FireworksAI';

function AppContent() {
  return (
    <div className="flex flex-col min-h-screen">
      <Header />
      <main className="flex-grow">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/projects" element={<Projects />} />
          <Route path="/blog" element={<Blog />} />
          <Route path="/blog/matmul-to-ai" element={<MatmulTutorial />} />
          <Route path="/blog/linkedin-agent" element={<LinkedinAgentPost />} />
          <Route path="/blog/docker-secrets-injection" element={<DockerSecretsPost />} />
          <Route path="/blog/:slug" element={<BlogPost />} />
          <Route path="/apps" element={<Navigate to="/projects" replace />} />
          <Route path="/interesting-finds" element={<InterestingFinds />} />
          <Route path="/interesting-finds/:slug" element={<FindDetail />} />
          <Route path="/bot" element={<Bot />} />
          <Route path="/about" element={<About />} />
          <Route path="/privacy-policy" element={<Privacy />} />
          <Route path="/voice-agent" element={<VoiceAgent />} />
          <Route path="/spearfishing/voice-agent" element={<Navigate to="/voice-agent" replace />} />
          <Route path="/inference-end-to-end" element={<FireworksAI />} />
          <Route path="/spearfishing/fireworks-ai" element={<Navigate to="/inference-end-to-end" replace />} />
        </Routes>
      </main>
      <Footer />
    </div>
  );
}

function App() {
  return (
    <ThemeProvider>
      <Router>
        <AppContent />
      </Router>
    </ThemeProvider>
  );
}

export default App;
