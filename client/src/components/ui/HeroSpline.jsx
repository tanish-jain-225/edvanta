import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Sparkles, MousePointerClick } from "lucide-react";
import { Button } from "./button";
import { useAuth } from "../../hooks/useAuth";

const SPLINE_SCENE_URL =
  "https://my.spline.design/nexbotrobotcharacterconcept-pEKDoPk1s0o4YIz9NCio81XB/";

export default function HeroSpline() {
  const { user } = useAuth();
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  const [isSceneLoaded, setIsSceneLoaded] = useState(false);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => {
      setIsOnline(false);
      setIsSceneLoaded(false);
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  return (
    <section
      aria-label="Hero"
      className="relative w-full overflow-hidden min-h-[560px] sm:min-h-[620px] md:min-h-[560px] lg:min-h-[640px] xl:min-h-[700px] flex items-end md:items-center bg-gradient-to-br from-[#e7f5f6] via-[#ebf3fc] to-[#d7eff1]"
    >
      {/* Ambient decorative background glow while 3D scene loads or when offline */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
      >
        <div className="absolute -top-24 right-0 w-96 h-96 rounded-full bg-primary/15 blur-3xl" />
        <div className="absolute bottom-0 left-1/4 w-80 h-80 rounded-full bg-blue-300/20 blur-3xl" />
      </div>

      {/* Full-bleed interactive Spline 3D background layer */}
      {isOnline && (
        <div className="absolute inset-0 z-0 overflow-hidden">
          <div className="relative h-full w-full md:w-[126%] lg:w-[120%] xl:w-[116%] left-0">
            <iframe
              src={SPLINE_SCENE_URL}
              onLoad={() => setIsSceneLoaded(true)}
              className={`w-full h-full border-0 bg-transparent transition-opacity duration-500 ${
                isSceneLoaded ? "opacity-100" : "opacity-0"
              }`}
              allow="autoplay; fullscreen; xr-spatial-tracking"
              title="Interactive 3D AI Learning Companion"
            />
          </div>
        </div>
      )}

      {/* Readability gradient scrims: bottom sheet gradient on mobile, left gradient on desktop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[62%] md:inset-y-0 md:left-0 md:right-auto md:h-full md:w-3/5 z-10 bg-gradient-to-t from-white/95 via-white/80 to-transparent md:bg-gradient-to-r md:from-white/85 md:via-white/50 md:to-transparent"
      />

      {/* Foreground hero copy: pass-through pointer events on desktop so Spline tracks mouse everywhere */}
      <div className="relative z-20 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-48 sm:pt-56 pb-6 sm:pb-8 md:py-16 pointer-events-none">
        <div className="max-w-lg lg:max-w-xl pointer-events-auto md:pointer-events-none bg-white/80 backdrop-blur-md md:bg-transparent md:backdrop-blur-none p-5 sm:p-6 md:p-0 rounded-2xl border border-white/70 md:border-none shadow-lg md:shadow-none">
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-primary-50 border border-primary-100 px-3 py-1 text-xs font-semibold text-primary-700 mb-3 sm:mb-4">
            <Sparkles className="h-3.5 w-3.5 text-primary-600" aria-hidden="true" />
            AI-Powered Education Platform
          </span>

          <h1 className="text-2xl sm:text-4xl lg:text-5xl font-bold mb-3 sm:mb-4 leading-tight text-primary-700">
            Meet Your AI Learning Companion
          </h1>

          <p className="text-sm sm:text-base lg:text-lg text-gray-700 max-w-md leading-relaxed mb-5 sm:mb-6">
            Unlock interactive, visual, and personalized education with Edvanta&apos;s
            AI suite. Experience smarter doubt solving, quizzes, voice tutoring,
            and career roadmaps.
          </p>

          <div className="pointer-events-auto flex flex-wrap items-center gap-3">
            <Button size="lg" variant="gradient" className="w-full xs:w-auto" asChild>
              <Link to={user ? "/dashboard" : "/auth/signup"}>
                {user ? "Open Dashboard" : "Get Started Free"}
                <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>

            {!user && (
              <Button
                size="lg"
                variant="outline"
                className="w-full xs:w-auto bg-white/95"
                asChild
              >
                <Link to="/auth/login">Sign In</Link>
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Subtle interactive hint pill on desktop */}
      {isOnline && (
        <div
          aria-hidden="true"
          className="hidden md:inline-flex items-center gap-1.5 absolute bottom-4 right-6 z-20 pointer-events-none px-3 py-1.5 rounded-full bg-white/80 backdrop-blur-xs border border-white/80 text-xs font-medium text-gray-600 shadow-xs"
        >
          <MousePointerClick className="h-3.5 w-3.5 text-primary-600" />
          <span>Move cursor or drag to interact with 3D companion</span>
        </div>
      )}
    </section>
  );
}
