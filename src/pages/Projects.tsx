import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import ProjectCard from '../components/ProjectCard';
import ContributionCard from '../components/ContributionCard';
import projectsData from '../data/projects.json';
import contributions from '../data/contributions.json';
import type { Project } from '../types';
import LikeButton from '../components/LikeButton';
import { usePageAnalytics } from '../hooks/usePageAnalytics';

const Projects = () => {
  const projects = projectsData as Project[];
  const { hash } = useLocation();

  // Track page analytics
  const { pageId, analytics } = usePageAnalytics('Projects');

  // React Router does not scroll to hash targets, so do it here
  useEffect(() => {
    if (!hash) return;
    document
      .getElementById(hash.slice(1))
      ?.scrollIntoView({ behavior: 'smooth' });
  }, [hash]);

  return (
    <div className="min-h-screen">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-20">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="text-center mb-16"
        >
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-[#001F3F] dark:text-white mb-4">
            Projects
          </h1>
          <p className="text-lg sm:text-xl text-[#001F3F]/70 dark:text-white/70 max-w-2xl mx-auto">
            A collection of my recent work in AI/ML, cloud infrastructure, and full-stack development
          </p>
        </motion.div>

        {/* Projects List */}
        <div className="space-y-20 sm:space-y-32">
          {projects.map((project, index) => (
            <ProjectCard key={project.id} project={project} index={index} />
          ))}
        </div>

        <h2 className="text-3xl sm:text-4xl font-bold text-[#001F3F] dark:text-white text-center mt-20 sm:mt-32 mb-10">
          Open source contributions
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {contributions.map((contribution) => (
            <ContributionCard key={contribution.id} contribution={contribution} />
          ))}
        </div>

        <div className="mt-16 flex justify-center">
          <LikeButton pageId={pageId} likeCount={analytics?.like_count} />
        </div>
      </div>
    </div>
  );
};

export default Projects;
