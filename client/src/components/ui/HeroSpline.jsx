import { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  MessageSquare,
  Brain,
  Mic,
  MapPin,
} from "lucide-react";
import { Button } from "./button";
import { useAuth } from "../../hooks/useAuth";

const SPLINE_SCENE_URL =
  "https://my.spline.design/nexbotrobotcharacterconcept-pEKDoPk1s0o4YIz9NCio81XB/";

const HERO_HIGHLIGHTS = [
  { icon: MessageSquare, label: "Doubt Solver" },
  { icon: Brain, label: "AI Quizzes" },
  { icon: Mic, label: "Voice Tutor" },
  { icon: MapPin, label: "Roadmaps" },
];

function getIsDesktop() {
  if (typeof window === "undefined") return true;
  if (typeof window.matchMedia === "function") {
    return window.matchMedia("(min-width: 1024px)").matches;
  }
  return window.innerWidth >= 1024;
}

function getPrefersReducedMotion() {
  if (typeof window === "undefined") return false;
  if (typeof window.matchMedia === "function") {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }
  return false;
}

function getIsSaveData() {
  if (typeof navigator === "undefined") return false;
  return Boolean(navigator.connection?.saveData);
}

/**
 * On Windows high-DPI displays and browser zoom levels (devicePixelRatio > 1),
 * the hosted Spline viewer scales its inner container by 1 / devicePixelRatio.
 * Compensating the iframe dimensions keeps the 3D background covering 100% of
 * the hero frame without margins or gaps across display scales and zoom levels.
 */
function getSplineScaleCompensation() {
  if (typeof window === "undefined") return 1;
  const platform = navigator.platform || navigator.userAgent || "";
  const isWindows = /Win/i.test(platform);
  const dpr = window.devicePixelRatio || 1;
  return isWindows && dpr > 1 ? Math.min(dpr, 3) : 1;
}

export default function HeroSpline() {
  const { user } = useAuth();
  const sectionRef = useRef(null);
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  const [isDesktop, setIsDesktop] = useState(getIsDesktop);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(
    getPrefersReducedMotion
  );
  const [scaleComp, setScaleComp] = useState(getSplineScaleCompensation);
  const [isSceneLoaded, setIsSceneLoaded] = useState(false);
  const [isInView, setIsInView] = useState(true);
  const [isPageHidden, setIsPageHidden] = useState(
    typeof document !== "undefined" ? document.hidden : false
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => {
      setIsOnline(false);
      setIsSceneLoaded(false);
    };
    const handleVisibility = () => {
      setIsPageHidden(document.hidden);
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const handleResize = () => {
      const desktop = getIsDesktop();
      setIsDesktop(desktop);
      setScaleComp(getSplineScaleCompensation());
      if (!desktop) {
        setIsSceneLoaded(false);
      }
    };

    handleResize();

    if (typeof window.matchMedia === "function") {
      const desktopMql = window.matchMedia("(min-width: 1024px)");
      const motionMql = window.matchMedia("(prefers-reduced-motion: reduce)");

      const onDesktopChange = (e) => {
        setIsDesktop(e.matches);
        setScaleComp(getSplineScaleCompensation());
        if (!e.matches) setIsSceneLoaded(false);
      };
      const onMotionChange = (e) => {
        setPrefersReducedMotion(e.matches);
        if (e.matches) setIsSceneLoaded(false);
      };

      desktopMql.addEventListener?.("change", onDesktopChange);
      motionMql.addEventListener?.("change", onMotionChange);
      window.addEventListener("resize", handleResize);
      return () => {
        desktopMql.removeEventListener?.("change", onDesktopChange);
        motionMql.removeEventListener?.("change", onMotionChange);
        window.removeEventListener("resize", handleResize);
      };
    }

    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // Pause WebGL layer compositing when hero scrolls out of viewport
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined" || !sectionRef.current) {
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsInView(entry.isIntersecting);
      },
      { rootMargin: "150px 0px" }
    );

    observer.observe(sectionRef.current);
    return () => observer.disconnect();
  }, []);

  const showSpline =
    isDesktop && isOnline && !prefersReducedMotion && !getIsSaveData();
  const isSplineActive = isInView && !isPageHidden;

  // Keep layout dimensions at 122% x 100% (avoiding costly 2x-5x WebGL buffer allocation)
  // and let the GPU compositor scale out any Windows high-DPI 1/DPR shrink smoothly at 60fps.
  const iframeStyle = {
    width: "122%",
    height: "100%",
    ...(scaleComp !== 1
      ? {
          transform: `scale(${scaleComp})`,
          transformOrigin: "top left",
          willChange: "transform",
        }
      : {}),
  };

  return (
    <section
      ref={sectionRef}
      aria-label="Hero"
      className="relative w-full overflow-hidden bg-[#eef9f7] border-b border-gray-200/70 lg:h-[560px] xl:h-[620px] flex items-center"
    >
      {/* Desktop-only (lg+: >=1024px) full-bleed interactive Spline 3D background */}
      {showSpline && (
        <div
          className="hidden lg:block absolute inset-0 z-0 overflow-hidden bg-[#eef9f7]"
          style={{
            contain: "layout style paint",
            visibility: isSplineActive ? "visible" : "hidden",
            pointerEvents: isSplineActive ? "auto" : "none",
          }}
        >
          <iframe
            src={SPLINE_SCENE_URL}
            onLoad={() => setIsSceneLoaded(true)}
            style={iframeStyle}
            className={`absolute top-0 left-0 border-0 block bg-transparent transition-opacity duration-300 ${
              isSceneLoaded ? "opacity-100" : "opacity-0"
            }`}
            allow="autoplay; fullscreen; xr-spatial-tracking"
            title="Interactive 3D AI Learning Companion"
          />

          {/* Subtle left gradient scrim so hero typography stays clear at 1024px+ */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 w-[46%] bg-gradient-to-r from-[#eef9f7]/90 via-[#eef9f7]/55 to-transparent z-10"
          />
        </div>
      )}

      {/* Foreground Hero Content */}
      <div className="relative z-20 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 md:py-20 lg:py-0 lg:pointer-events-none">
        <div className="mx-auto text-center lg:mx-0 lg:text-left max-w-xl lg:max-w-[430px] xl:max-w-[490px] lg:pointer-events-none">
          <p className="text-xs font-semibold uppercase tracking-wider text-primary-700 mb-3">
            Edvanta Study Workspace
          </p>

          <h1 className="text-3xl sm:text-4xl lg:text-[2.65rem] xl:text-5xl font-bold tracking-tight mb-4 leading-[1.12] text-gray-900">
            Meet Your AI Learning Companion
          </h1>

          <p className="text-sm sm:text-base lg:text-lg text-gray-600 max-w-lg mx-auto lg:mx-0 leading-relaxed mb-7">
            Ask technical questions, practice with custom quizzes, rehearse out
            loud with voice tutoring, and map your study plan in one workspace.
          </p>

          <div className="pointer-events-auto flex flex-col xs:flex-row flex-wrap items-center justify-center lg:justify-start gap-3">
            <Button
              size="lg"
              variant="default"
              className="w-full xs:w-auto min-w-[170px] bg-primary-600 hover:bg-primary-700"
              asChild
            >
              <Link to={user ? "/dashboard" : "/auth/signup"}>
                {user ? "Open Dashboard" : "Get Started Free"}
                <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>

            {!user && (
              <Button
                size="lg"
                variant="outline"
                className="w-full xs:w-auto bg-white border-gray-300 text-gray-800 hover:bg-gray-50"
                asChild
              >
                <Link to="/auth/login">Sign In</Link>
              </Button>
            )}
          </div>

          {/* Mobile & Tablet summary strip (replaces Spline on <1024px) */}
          <div className="mt-8 grid grid-cols-2 sm:grid-cols-4 gap-2.5 lg:hidden pointer-events-auto">
            {HERO_HIGHLIGHTS.map((item) => (
              <div
                key={item.label}
                className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg bg-white border border-gray-200 text-xs font-medium text-gray-700"
              >
                <item.icon className="h-4 w-4 text-primary-600 flex-shrink-0" aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
