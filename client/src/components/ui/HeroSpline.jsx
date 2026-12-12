import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { Button } from "./button";
import { useAuth } from "../../hooks/useAuth";

export default function HeroSpline() {
  const { user } = useAuth();

  return (
    <section className="relative w-full overflow-hidden bg-gradient-to-br from-primary-50 via-blue-50 to-primary-100">
      {/* Readability scrim on the left side for crisp text contrast at all screen sizes */}
      <div
        className="pointer-events-none absolute inset-y-0 left-0 z-10 w-full md:w-3/4 bg-gradient-to-r from-white/90 via-white/70 to-transparent md:from-white/85 md:via-white/45 md:to-transparent"
        aria-hidden="true"
      />

      {/* Overlay copy: centered vertically, interactive CTA */}
      <div className="pointer-events-none relative md:absolute md:inset-y-0 left-0 z-20 flex flex-col justify-center px-5 sm:px-10 md:px-16 lg:px-24 py-10 md:py-0 max-w-2xl">
        <span className="inline-flex w-fit items-center rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary-700 mb-3">
          AI-Powered Education Platform
        </span>
        <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold mb-3 sm:mb-4 leading-tight text-[#25696e]">
          Meet Your AI Learning Companion
        </h1>
        <p className="text-sm sm:text-base lg:text-lg text-gray-700 max-w-md leading-relaxed mb-6">
          Unlock interactive, visual and personalized education with Edvanta&apos;s
          AI suite. Experience smarter doubt solving, quizzes, voice tutoring, and
          career roadmaps.
        </p>
        <div className="pointer-events-auto flex flex-wrap items-center gap-3">
          <Button size="lg" variant="gradient" asChild>
            <Link to={user ? "/dashboard" : "/auth/signup"}>
              {user ? "Open Dashboard" : "Get Started Free"}
              <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
          {!user && (
            <Button size="lg" variant="outline" className="bg-white/90" asChild>
              <Link to="/auth/login">Sign In</Link>
            </Button>
          )}
        </div>
      </div>

      {/* 3D Robot container */}
      <div className="relative z-0 w-full flex justify-end">
        <div className="w-full md:w-[130vw] max-w-none h-[260px] sm:h-[340px] md:h-[500px] lg:h-[580px] md:-mr-[35vw] md:-ml-[10vw]">
          <iframe
            src="https://my.spline.design/nexbotrobotcharacterconcept-pEKDoPk1s0o4YIz9NCio81XB/"
            className="w-full h-full border-0 bg-transparent"
            allow="autoplay; fullscreen; xr-spatial-tracking"
            loading="lazy"
            title="3D AI Robot Companion"
          />
        </div>
      </div>
    </section>
  );
}
