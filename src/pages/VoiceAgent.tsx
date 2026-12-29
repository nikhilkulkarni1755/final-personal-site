import { motion } from 'framer-motion';
import LikeButton from '../components/LikeButton';
import { usePageAnalytics } from '../hooks/usePageAnalytics';
import { useMarketplace } from '../hooks/useMarketplace';
import UserBalance from '../components/marketplace/UserBalance';
import DrugCard from '../components/marketplace/DrugCard';
import PurchaseHistory from '../components/marketplace/PurchaseHistory';
import VoiceAgentInterface from '../components/marketplace/VoiceAgentInterface';

/**
 * VoiceAgent page - order from a simulated pharmacy by voice
 *
 * Features:
 * - Live drug inventory display with prices and stock
 * - User token balance (starts at 100 tokens)
 * - Voice agent interface for purchases
 * - Purchase history tracking
 * - Real-time updates after transactions
 *
 * Route: /voice-agent
 */
const VoiceAgent = () => {
  const { pageId, analytics } = usePageAnalytics('Voice ordering agent');
  const { drugs, userBalance, purchaseHistory, loading, refreshData, usingMockData } = useMarketplace();

  return (
    <div className="min-h-screen bg-white dark:bg-[#001F3F]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-20">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="text-center mb-16"
        >
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-[#001F3F] dark:text-white mb-4">
            Voice ordering agent
          </h1>
          <p className="text-lg sm:text-xl text-[#001F3F]/70 dark:text-white/70 max-w-2xl mx-auto">
            Order from a simulated pharmacy by voice
          </p>
          <p className="text-sm text-[#001F3F]/70 dark:text-white/60 mt-2">
            Start with 100 tokens • Varied pricing for experimentation
          </p>
        </motion.div>

        {/* Mock Data Notice */}
        {usingMockData && (
          <div className="mb-6 p-4 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg">
            <p className="text-sm text-blue-900 dark:text-blue-200">
              <strong>📦 Demo Mode:</strong> Currently showing mock data. To use real database, apply the migration in Supabase.
            </p>
          </div>
        )}

        {/* User Balance */}
        <UserBalance balance={userBalance} loading={loading} />

        {/* Voice Agent Interface */}
        <VoiceAgentInterface onPurchaseComplete={refreshData} />

        {/* Drug Grid */}
        <div className="mt-12">
          <h2 className="text-2xl font-bold text-[#001F3F] dark:text-white mb-6">
            Available medicines
          </h2>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {[...Array(4)].map((_, i) => (
                <div
                  key={i}
                  className="bg-white dark:bg-[#001F3F] border border-[#001F3F]/10 dark:border-white/10 rounded-lg p-6 animate-pulse"
                >
                  <div className="h-6 bg-[#001F3F]/10 dark:bg-white/10 rounded w-1/3 mb-4" />
                  <div className="h-4 bg-[#001F3F]/10 dark:bg-white/10 rounded w-full mb-2" />
                  <div className="h-4 bg-[#001F3F]/10 dark:bg-white/10 rounded w-2/3" />
                </div>
              ))}
            </div>
          ) : drugs.length === 0 ? (
            <div className="bg-white dark:bg-[#001F3F] border border-[#001F3F]/10 dark:border-white/10 rounded-lg p-8 text-center">
              <p className="text-[#001F3F]/70 dark:text-white/70">
                No medicines available. Please run the database migration to seed initial data.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {drugs.map((drug, index) => (
                <DrugCard key={drug.id} drug={drug} index={index} />
              ))}
            </div>
          )}
        </div>

        {/* Purchase History */}
        <PurchaseHistory history={purchaseHistory} />

        <div className="mt-16 flex justify-center">
          <LikeButton pageId={pageId} likeCount={analytics?.like_count} />
        </div>
      </div>
    </div>
  );
};

export default VoiceAgent;
