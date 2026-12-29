import { Link } from 'react-router-dom';

const NotFound = () => (
  <div className="max-w-2xl mx-auto px-4 py-20 sm:py-32 text-center space-y-6">
    <h1 className="text-4xl sm:text-5xl font-bold text-[#001F3F] dark:text-white">Page not found</h1>
    <p className="text-lg text-[#001F3F]/70 dark:text-white/70">There's nothing at this address.</p>
    <Link
      to="/"
      className="inline-block px-6 py-3 bg-[#001F3F] dark:bg-white text-white dark:text-[#001F3F] rounded-lg hover:opacity-80 transition-opacity font-medium"
    >
      Go to the home page
    </Link>
  </div>
);

export default NotFound;
