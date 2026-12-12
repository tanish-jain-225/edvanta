import { useState, useEffect, useRef, useCallback } from "react";
import { Button } from "./button";
import { X, Eye, Monitor, Clock, Zap } from "lucide-react";

// Configuration: Reminder interval in minutes
const REMINDER_INTERVAL_MINUTES = 20;
// Configuration: Auto tip change interval in seconds
const AUTO_TIP_CHANGE_SECONDS = 10;

const SCREEN_FATIGUE_TIPS = [
  {
    title: "Follow the 20-20-20 Rule",
    description:
      "Every 20 minutes, look at something 20 feet away for at least 20 seconds to relax your eye muscles.",
    icon: Eye,
  },
  {
    title: "Adjust Your Screen Brightness",
    description:
      "Match your screen brightness to your surroundings. Too bright or too dim can strain your eyes.",
    icon: Monitor,
  },
  {
    title: "Take Regular Breaks",
    description:
      "Stand up, stretch and walk around for 5-10 minutes every hour to reduce eye strain and improve circulation.",
    icon: Clock,
  },
  {
    title: "Blink More Frequently",
    description:
      "Remember to blink! When focused on screens, we blink less, causing dry eyes. Make conscious efforts to blink.",
    icon: Eye,
  },
  {
    title: "Optimize Your Workspace",
    description:
      "Position your screen 20-26 inches away, with the top at or below eye level to reduce neck strain.",
    icon: Monitor,
  },
  {
    title: "Use Proper Lighting",
    description:
      "Avoid glare by positioning your screen perpendicular to windows and use ambient lighting to reduce contrast.",
    icon: Zap,
  },
];

export function ScreenFatigueReminder() {
  const [isVisible, setIsVisible] = useState(false);
  const [currentTip, setCurrentTip] = useState(0);

  const [isTransitioning, setIsTransitioning] = useState(false);
  const [tipCycleKey, setTipCycleKey] = useState(0); // Key to reset the auto-cycle timer
  const reminderTimerRef = useRef(null);
  const transitionTimerRef = useRef(null);

  const showReminder = useCallback(() => {
    if (document.hidden) {
      clearTimeout(reminderTimerRef.current);
      reminderTimerRef.current = setTimeout(() => showReminder(), 2 * 60 * 1000);
      return;
    }

    const randomTipIndex = Math.floor(
      Math.random() * SCREEN_FATIGUE_TIPS.length
    );
    setCurrentTip(randomTipIndex);
    setIsVisible(true);

    localStorage.setItem("screenFatigueLastShown", Date.now().toString());
  }, []);

  useEffect(() => {
    const lastReminderTime = localStorage.getItem("screenFatigueLastShown");
    const parsedTime = lastReminderTime ? parseInt(lastReminderTime, 10) : NaN;
    const now = Date.now();
    const reminderIntervalMs = REMINDER_INTERVAL_MINUTES * 60 * 1000;

    if (Number.isFinite(parsedTime) && parsedTime <= now) {
      const timeSinceLastReminder = now - parsedTime;
      if (timeSinceLastReminder < reminderIntervalMs) {
        const remainingTime = reminderIntervalMs - timeSinceLastReminder;
        reminderTimerRef.current = setTimeout(() => showReminder(), remainingTime);
        return () => {
          clearTimeout(reminderTimerRef.current);
          clearTimeout(transitionTimerRef.current);
        };
      }
    }

    reminderTimerRef.current = setTimeout(() => {
      showReminder();
    }, reminderIntervalMs);

    return () => {
      clearTimeout(reminderTimerRef.current);
      clearTimeout(transitionTimerRef.current);
    };
  }, [showReminder]);

  // Auto-cycle through tips every 10 seconds when visible
  useEffect(() => {
    if (!isVisible) return;

    const interval = setInterval(() => {
      setIsTransitioning(true);

      clearTimeout(transitionTimerRef.current);
      transitionTimerRef.current = setTimeout(() => {
        setCurrentTip((prev) => (prev + 1) % SCREEN_FATIGUE_TIPS.length);
        setIsTransitioning(false);
      }, 150);
    }, AUTO_TIP_CHANGE_SECONDS * 1000);

    return () => {
      clearInterval(interval);
      clearTimeout(transitionTimerRef.current);
    };
  }, [isVisible, tipCycleKey]);

  const handleClose = useCallback(() => {
    setIsVisible(false);

    clearTimeout(reminderTimerRef.current);
    reminderTimerRef.current = setTimeout(() => {
      showReminder();
    }, REMINDER_INTERVAL_MINUTES * 60 * 1000);
  }, [showReminder]);

  // Close on Escape key & prevent background scroll when dialog is open
  useEffect(() => {
    if (!isVisible) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        handleClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isVisible, handleClose]);

  const handleNextTip = () => {
    setIsTransitioning(true);

    clearTimeout(transitionTimerRef.current);
    transitionTimerRef.current = setTimeout(() => {
      setCurrentTip((prev) => (prev + 1) % SCREEN_FATIGUE_TIPS.length);
      setIsTransitioning(false);
    }, 150);

    setTipCycleKey((prev) => prev + 1);
  };

  if (!isVisible) return null;

  const tip = SCREEN_FATIGUE_TIPS[currentTip];
  const IconComponent = tip.icon;

  return (
    <div
      className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center z-[230] p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="fatigue-modal-title"
        className="bg-white rounded-2xl shadow-2xl border border-gray-200 w-full max-w-md max-h-[90dvh] flex flex-col overflow-hidden animate-fadeIn"
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-primary to-primary-600 p-4 sm:p-5 text-white flex-shrink-0 relative">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Close reminder"
            onClick={handleClose}
            className="absolute top-3 right-3 h-10 w-10 text-white hover:bg-white/20 hover:text-white"
          >
            <X className="h-5 w-5 text-white" aria-hidden="true" />
          </Button>

          <div className="flex items-center gap-3 pr-11">
            <div className="w-9 h-9 bg-white/20 rounded-full flex items-center justify-center flex-shrink-0">
              <Eye className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 id="fatigue-modal-title" className="text-lg sm:text-xl font-bold text-white">
                Screen Fatigue Reminder
              </h2>
              <p className="text-primary-50 text-xs sm:text-sm">Time for a healthy break!</p>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="p-5 sm:p-6 overflow-y-auto flex-1 min-h-0">
          <div className="space-y-4">
            <div
              className={`text-center space-y-3 transition-opacity duration-300 ease-in-out ${
                isTransitioning ? "opacity-50" : "opacity-100"
              }`}
            >
              <div className="w-11 h-11 bg-primary-50 border border-primary-100 rounded-full flex items-center justify-center mx-auto">
                <IconComponent className="h-5 w-5 text-primary-600" aria-hidden="true" />
              </div>
              <h3 className="text-base sm:text-lg font-bold text-gray-900">{tip.title}</h3>
              <p className="text-gray-600 leading-relaxed text-sm max-w-md mx-auto">
                {tip.description}
              </p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-primary-100 bg-primary-50/70 flex-shrink-0">
          {/* Action buttons */}
          <div className="grid grid-cols-2 gap-3 mb-3">
            <Button
              type="button"
              variant="ghost"
              onClick={handleClose}
              className="min-h-[42px] sm:min-h-9 text-sm text-gray-700 hover:bg-white"
            >
              Close
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={handleNextTip}
              className="min-h-[42px] sm:min-h-9 text-sm bg-white"
            >
              Next Tip
            </Button>
          </div>

          {/* Tip counter */}
          <div className="text-center space-y-2">
            <p className="text-xs sm:text-sm text-gray-600">
              Health Tip {currentTip + 1} of {SCREEN_FATIGUE_TIPS.length}
            </p>
            <div className="flex justify-center gap-1.5" aria-hidden="true">
              {SCREEN_FATIGUE_TIPS.map((_, index) => (
                <div
                  key={index}
                  className={`h-1.5 rounded-full transition-all duration-300 ${
                    index === currentTip
                      ? "bg-primary-600 w-6"
                      : "bg-primary-200 w-1.5"
                  }`}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
