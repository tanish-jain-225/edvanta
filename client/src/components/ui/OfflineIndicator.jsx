import { useState, useEffect, useRef } from 'react';
import { Wifi, WifiOff } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { processSyncQueue } from '../../lib/offlineStorage';
import { disableNetwork, enableNetwork } from 'firebase/firestore';
import { db } from '../../lib/firebase';

/**
 * Floating Offline Indicator
 * Shows at bottom-right when offline, and briefly when reconnecting online.
 */
export default function OfflineIndicator() {
  const initialOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
  const [isOnline, setIsOnline] = useState(initialOnline);
  const [showOnline, setShowOnline] = useState(false);
  const wasOfflineRef = useRef(!initialOnline);
  const { user } = useAuth();

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      enableNetwork(db).catch((err) => {
        console.error('Error enabling Firestore network:', err);
      });
    };

    const handleOffline = () => {
      wasOfflineRef.current = true;
      setIsOnline(false);
      disableNetwork(db).catch((err) => {
        console.error('Error disabling Firestore network:', err);
      });
    };

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      disableNetwork(db).catch((err) => {
        console.error('Error disabling Firestore network on init:', err);
      });
    } else {
      enableNetwork(db).catch((err) => {
        console.error('Error enabling Firestore network on init:', err);
      });
    }

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Trigger offline sync queue processing when coming online
  useEffect(() => {
    if (isOnline && user?.email) {
      processSyncQueue(user.email);
    }
  }, [isOnline, user?.email]);

  // Show "Online Mode" toast briefly only when recovering from an offline state
  useEffect(() => {
    if (isOnline && wasOfflineRef.current) {
      wasOfflineRef.current = false;
      setShowOnline(true);
      const timer = setTimeout(() => setShowOnline(false), 3000);
      return () => clearTimeout(timer);
    }
  }, [isOnline]);

  if (isOnline && !showOnline) return null;

  return (
    <div
      className={`fixed bottom-4 right-4 sm:bottom-6 sm:right-6 safe-area-bottom z-[220] transition-all duration-300 ${
        isOnline ? 'bg-green-700' : 'bg-orange-700'
      } text-white px-4 py-2.5 sm:py-3 rounded-lg shadow-lg flex items-center gap-2`}
      role="status"
      aria-live="polite"
    >
      {isOnline ? (
        <>
          <Wifi className="w-5 h-5 flex-shrink-0" aria-hidden="true" />
          <span className="text-sm font-medium">Online Mode</span>
        </>
      ) : (
        <>
          <WifiOff className="w-5 h-5 flex-shrink-0" aria-hidden="true" />
          <span className="text-sm font-medium">Offline Mode</span>
        </>
      )}
    </div>
  );
}
