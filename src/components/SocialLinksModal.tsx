import type { RefObject } from 'react';
import { X, Github, Linkedin, Mail, Twitter } from 'lucide-react';
import { Link } from 'react-router-dom';
import socialLinks from '../data/social.json';
import topics from '../data/links.json';

const iconMap: Record<string, React.ComponentType<{ className?: string }>> = {
  github: Github,
  linkedin: Linkedin,
  mail: Mail,
  twitter: Twitter,
};

const SocialLinksModal = ({ dialog }: { dialog: RefObject<HTMLDialogElement | null> }) => {
  const onClose = () => dialog.current?.close();

  return (
    <dialog
      ref={dialog}
      aria-labelledby="site-menu-title"
      className="m-4 mr-[calc(1rem+env(safe-area-inset-right))] ml-auto w-[calc(100%-2rem)] max-w-sm max-h-[calc(100dvh-2rem)] bg-transparent backdrop:bg-black/50 backdrop:backdrop-blur-sm"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="bg-white dark:bg-[#001F3F] rounded-lg shadow-2xl border border-[#001F3F]/10 dark:border-white/10">
        {/* Header */}
        <div className="flex justify-between items-center p-4 border-b border-[#001F3F]/10 dark:border-white/10">
          <h2 id="site-menu-title" className="text-lg font-semibold text-[#001F3F] dark:text-white">Menu</h2>
          <button
            onClick={onClose}
            className="p-3 -m-2 rounded-lg hover:bg-[#001F3F]/5 dark:hover:bg-white/5 transition-colors"
            aria-label="Close menu"
          >
            <X className="w-5 h-5 text-[#001F3F] dark:text-white" />
          </button>
        </div>

        {/* Navigation Links */}
        <div className="p-4 border-b border-[#001F3F]/10 dark:border-white/10">
          <nav className="grid grid-cols-2 gap-1" aria-label="Site">
            {[
              ...topics.map((topic) => ({ to: topic.path, label: topic.name })),
              { to: '/projects', label: 'Projects' },
              { to: '/blog', label: 'Blog' },
              { to: '/about', label: 'About' },
              { to: '/privacy-policy', label: 'Privacy' },
            ].map((link) => (
              <Link
                key={link.to}
                to={link.to}
                onClick={onClose}
                className="px-3 py-3 rounded-lg text-[#001F3F] dark:text-white hover:bg-[#001F3F]/5 dark:hover:bg-white/5 transition-colors text-left"
              >
                {link.label}
              </Link>
            ))}
            <a
              href="https://drive.google.com/file/d/1lEbvJPA_pyGYIsArTv9l0f1p0aD72H49/view"
              target="_blank"
              rel="noopener noreferrer"
              onClick={onClose}
              className="px-3 py-3 rounded-lg text-[#001F3F] dark:text-white hover:bg-[#001F3F]/5 dark:hover:bg-white/5 transition-colors text-left"
            >
              Resume
            </a>
          </nav>
        </div>

        {/* Social Links */}
        <div className="p-4">
          <h3 id="site-menu-social" className="text-sm font-medium text-[#001F3F]/70 dark:text-white/60 mb-3">
            Connect
          </h3>
          <nav className="grid grid-cols-2 gap-1" aria-labelledby="site-menu-social">
            {socialLinks.map((link) => {
              const Icon = iconMap[link.icon] || Mail;
              return (
                <a
                  key={link.name}
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center space-x-3 px-3 py-3 rounded-lg text-[#001F3F] dark:text-white hover:bg-[#001F3F]/5 dark:hover:bg-white/5 transition-colors"
                >
                  <Icon className="w-5 h-5" />
                  <span>{link.name}</span>
                </a>
              );
            })}
          </nav>
        </div>
      </div>
    </dialog>
  );
};

export default SocialLinksModal;
