import { Suspense, lazy } from "react";
const HeroSpline = lazy(() => import("../components/ui/HeroSpline"));
import { Link } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { Button } from "../components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../components/ui/card";
import { Badge } from "../components/ui/badge";
import {
  MessageSquare,
  Brain,
  Mic,
  MapPin,
  Video,
  FileCheck,
  ArrowRight,
  CheckCircle,
  Zap,
} from "lucide-react";

const features = [
  {
    icon: MessageSquare,
    title: "Doubt Solving",
    description:
      "Get instant answers to your questions with our conversational AI tutor that provides step-by-step explanations.",
    gradient: "from-primary to-primary-600",
    href: "/tools/doubt-solving",
  },
  {
    icon: Brain,
    title: "Interactive Quizzes",
    description:
      "Generate custom quizzes from any topic with multiple difficulty levels, detailed explanations, and score tracking.",
    gradient: "from-emerald-500 to-teal-600",
    href: "/tools/quizzes",
  },
  {
    icon: Mic,
    title: "Voice Tutor",
    description:
      "Learn through natural speech conversation with AI voice synthesis, adjustable pace, and interactive tutoring.",
    gradient: "from-violet-500 to-indigo-600",
    href: "/tools/conversational-tutor",
  },
  {
    icon: MapPin,
    title: "Career Roadmaps",
    description:
      "Get personalized learning paths with week-by-week milestones, curated resources, PDF export, and progress tracking.",
    gradient: "from-amber-500 to-orange-600",
    href: "/tools/roadmap",
  },
  {
    icon: Video,
    title: "Visual Content Explorer",
    description:
      "Discover curated educational videos, lectures, and tutorials directly alongside your study workflow.",
    gradient: "from-blue-500 to-cyan-600",
    href: "/tools/visual-content",
  },
  {
    icon: FileCheck,
    title: "AI Resume Analyzer",
    description:
      "Receive ATS compatibility scoring, role recommendations, skill extraction, and actionable improvement plans.",
    gradient: "from-rose-500 to-pink-600",
    href: "/tools/resume-analysis",
  },
];

const steps = [
  {
    number: "01",
    title: "Choose Your Tool",
    description:
      "Select from our suite of AI-powered learning tools based on your current study goals.",
  },
  {
    number: "02",
    title: "Input Your Content",
    description:
      "Ask a question, upload a resume, pick a topic, or start a voice conversation with our AI systems.",
  },
  {
    number: "03",
    title: "Learn & Progress",
    description:
      "Engage with personalized content and track your learning milestones with unified analytics.",
  },
];

const comparisons = [
  { feature: "AI-Powered Content Generation", edvanta: true, others: false },
  { feature: "Voice-Based Learning", edvanta: true, others: false },
  { feature: "Career Roadmap Planning", edvanta: true, others: false },
  { feature: "ATS Resume Evaluation", edvanta: true, others: false },
  { feature: "Progress Analytics", edvanta: true, others: true },
  { feature: "Quiz Generation", edvanta: true, others: true },
];

function Home() {
  const { user } = useAuth();

  return (
    <div className="min-h-[calc(100dvh-4rem)] bg-background flex flex-col">
      {/* Hero Section with 3D Interactive Spline Background (lazy loaded) */}
      <Suspense
        fallback={
          <div className="min-h-[560px] sm:min-h-[620px] md:min-h-[560px] lg:min-h-[640px] xl:min-h-[700px] flex items-center justify-center bg-gradient-to-br from-[#e7f5f6] via-[#ebf3fc] to-[#d7eff1]">
            <div className="flex flex-col items-center space-y-4">
              <div className="relative flex items-center justify-center">
                <Zap className="h-8 w-8 text-primary-600 animate-pulse" aria-hidden="true" />
                <div className="absolute inset-0 rounded-full bg-primary/20 animate-ping" />
              </div>
              <div className="w-36 h-1.5 bg-primary-100 rounded-full overflow-hidden">
                <div className="h-full w-1/2 bg-gradient-to-r from-primary to-primary-600 animate-indeterminate rounded-full" />
              </div>
              <p className="text-sm text-gray-600">Loading 3D Experience...</p>
            </div>
          </div>
        }
      >
        <HeroSpline />
      </Suspense>

      {/* Features Section */}
      <section id="features" className="py-14 sm:py-16 lg:py-24 bg-surface">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col">
          <div className="flex flex-col items-center text-center mb-12 sm:mb-16">
            <Badge variant="secondary" className="mb-4 px-3.5 py-1.5 rounded-full inline-flex items-center gap-1.5">
              <Zap className="h-3.5 w-3.5" aria-hidden="true" />
              <span>AI Learning Suite</span>
            </Badge>
            <h2 className="text-2xl sm:text-4xl lg:text-5xl font-bold text-gray-900 mb-4 sm:mb-6">
              Everything You Need to Excel
            </h2>
            <p className="text-base sm:text-lg lg:text-xl text-gray-600 max-w-3xl mx-auto leading-relaxed">
              Our comprehensive platform combines modern AI with proven educational
              workflows to accelerate your learning journey.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 lg:gap-6">
            {features.map((feature, index) => (
              <Link
                key={index}
                to={user ? feature.href : "/auth/signup"}
                className="group block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
              >
                <Card
                  interactive
                  className="h-full border-border flex flex-col hover:border-primary/40 hover:shadow-xl"
                >
                  <CardHeader className="pb-3 flex flex-col items-start">
                    <div
                      className={`w-12 h-12 rounded-xl bg-gradient-to-r ${feature.gradient} flex items-center justify-center mb-4 group-hover:scale-105 transition-transform duration-300 shadow-md flex-shrink-0`}
                    >
                      <feature.icon className="h-6 w-6 text-white" aria-hidden="true" />
                    </div>
                    <CardTitle className="text-lg sm:text-xl font-semibold text-gray-900 group-hover:text-primary-700 transition-colors">
                      {feature.title}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="flex flex-col flex-1 justify-between gap-4">
                    <CardDescription className="text-gray-600 leading-relaxed">
                      {feature.description}
                    </CardDescription>
                    <span className="inline-flex items-center text-xs font-semibold text-primary-700 group-hover:text-primary-800">
                      {user ? "Open Tool" : "Try Free"}
                      <ArrowRight className="ml-1.5 h-3.5 w-3.5 transition-transform group-hover:translate-x-1" aria-hidden="true" />
                    </span>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="py-14 sm:py-16 lg:py-24 bg-background">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col">
          <div className="flex flex-col items-center text-center mb-12 sm:mb-16">
            <Badge variant="secondary" className="mb-4 px-3.5 py-1.5 rounded-full inline-flex items-center gap-1.5">
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Simple Workflow</span>
            </Badge>
            <h2 className="text-2xl sm:text-4xl lg:text-5xl font-bold text-gray-900 mb-4 sm:mb-6">
              How Edvanta Works
            </h2>
            <p className="text-base sm:text-lg lg:text-xl text-gray-600 max-w-3xl mx-auto leading-relaxed">
              Get started in three simple steps and transform your learning
              experience with AI-powered guidance.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 lg:gap-12">
            {steps.map((step, index) => (
              <div key={index} className="relative flex flex-col items-center text-center group">
                {index < steps.length - 1 && (
                  <div
                    aria-hidden="true"
                    className="hidden md:block absolute top-8 left-[calc(50%+3rem)] w-[calc(100%-3rem)] h-0.5 bg-gradient-to-r from-primary/50 to-transparent"
                  />
                )}
                <div className="relative mb-6 sm:mb-8 flex items-center justify-center">
                  <div className="w-16 h-16 rounded-full bg-gradient-to-r from-primary to-primary-600 text-white text-2xl font-bold flex items-center justify-center shadow-lg group-hover:scale-105 transition-transform duration-300 relative z-10">
                    {step.number}
                  </div>
                </div>
                <div className="flex flex-col items-center space-y-2.5 sm:space-y-3">
                  <h3 className="text-lg sm:text-xl font-semibold text-gray-900">
                    {step.title}
                  </h3>
                  <p className="text-sm sm:text-base text-gray-600 leading-relaxed max-w-xs">
                    {step.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Comparison */}
      <section className="py-14 sm:py-16 lg:py-24 bg-surface">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col">
          <div className="flex flex-col items-center text-center mb-12 sm:mb-16">
            <Badge variant="secondary" className="mb-4 px-3.5 py-1.5 rounded-full inline-flex items-center gap-1.5">
              <CheckCircle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Comparison</span>
            </Badge>
            <h2 className="text-2xl sm:text-4xl lg:text-5xl font-bold text-gray-900 mb-4 sm:mb-6">
              Why Choose Edvanta?
            </h2>
            <p className="text-base sm:text-lg lg:text-xl text-gray-600 max-w-2xl">
              See how we compare to traditional learning platforms and discover
              what sets us apart.
            </p>
          </div>

          <Card className="overflow-hidden shadow-xl border-border">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="bg-gray-50/90 border-b border-border">
                    <th
                      scope="col"
                      className="py-4 px-4 sm:px-6 text-gray-900 font-semibold text-sm sm:text-base"
                    >
                      Features
                    </th>
                    <th
                      scope="col"
                      className="py-4 px-3 sm:px-6 font-semibold text-primary-700 text-sm sm:text-lg text-center w-24 sm:w-36"
                    >
                      Edvanta
                    </th>
                    <th
                      scope="col"
                      className="py-4 px-3 sm:px-6 font-semibold text-gray-700 text-sm sm:text-base text-center w-24 sm:w-36"
                    >
                      Others
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {comparisons.map((item, index) => (
                    <tr
                      key={index}
                      className={`border-b border-border last:border-b-0 ${
                        index % 2 === 0 ? "bg-white" : "bg-gray-50/40"
                      } hover:bg-primary/5 transition-colors duration-200`}
                    >
                      <th
                        scope="row"
                        className="py-3.5 sm:py-4 px-4 sm:px-6 font-medium text-gray-900 text-xs sm:text-sm lg:text-base"
                      >
                        {item.feature}
                      </th>
                      <td className="py-3.5 sm:py-4 px-3 sm:px-6 text-center">
                        <div className="flex justify-center">
                          {item.edvanta ? (
                            <>
                              <CheckCircle className="h-5 w-5 text-green-600" aria-hidden="true" />
                              <span className="sr-only">Included in Edvanta</span>
                            </>
                          ) : (
                            <>
                              <div className="w-5 h-5 rounded-full bg-gray-200" aria-hidden="true" />
                              <span className="sr-only">Not included in Edvanta</span>
                            </>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 sm:py-4 px-3 sm:px-6 text-center">
                        <div className="flex justify-center">
                          {item.others ? (
                            <>
                              <CheckCircle className="h-5 w-5 text-green-600" aria-hidden="true" />
                              <span className="sr-only">Included in Others</span>
                            </>
                          ) : (
                            <>
                              <div className="w-5 h-5 rounded-full bg-gray-200" aria-hidden="true" />
                              <span className="sr-only">Not included in Others</span>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-14 sm:py-16 lg:py-24 bg-gradient-to-r from-primary to-primary-700 relative overflow-hidden">
        {/* Background decoration */}
        <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-br from-primary/90 to-primary-800/95" />
        <div aria-hidden="true" className="hidden sm:block absolute top-0 right-0 w-96 h-96 bg-white/10 rounded-full transform translate-x-32 -translate-y-32" />
        <div aria-hidden="true" className="hidden sm:block absolute bottom-0 left-0 w-64 h-64 bg-white/5 rounded-full transform -translate-x-20 translate-y-20" />

        <div className="relative max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col items-center justify-center text-center min-h-[300px] sm:min-h-[360px]">
          <div className="flex flex-col items-center space-y-5 sm:space-y-6">
            <h2 className="text-2xl sm:text-4xl lg:text-5xl font-bold text-white">
              Ready to Transform Your Learning?
            </h2>
            <p className="text-base sm:text-lg lg:text-xl text-white/95 max-w-2xl">
              Join students and professionals using Edvanta to accelerate
              their growth and achieve their learning goals.
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <Button
                size="lg"
                variant="outline"
                className="bg-white text-primary-700 hover:bg-gray-50 hover:text-primary-800 border-white h-auto px-7 sm:px-8 py-3.5 text-base sm:text-lg font-semibold shadow-lg hover:shadow-xl transition-all duration-300 flex items-center"
                asChild
              >
                <Link to={user ? "/dashboard" : "/auth/signup"}>
                  {user ? "Go to Dashboard" : "Get Started Now"}
                  <ArrowRight className="ml-2 h-5 w-5" aria-hidden="true" />
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-white border-t border-gray-200 py-8 sm:py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <img
              src="/edvanta-logo.png"
              alt="Edvanta Logo"
              className="h-8 w-8 object-contain"
            />
            <div>
              <span className="font-bold text-primary-700 text-base">Edvanta</span>
              <p className="text-xs text-gray-500">AI-Powered Education Platform</p>
            </div>
          </div>

          <nav aria-label="Footer navigation" className="flex flex-wrap items-center justify-center gap-4 sm:gap-6 text-sm text-gray-600">
            <a href="#features" className="hover:text-primary-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded">
              Features
            </a>
            {user ? (
              <Link to="/dashboard" className="hover:text-primary-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded">
                Dashboard
              </Link>
            ) : (
              <>
                <Link to="/auth/login" className="hover:text-primary-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded">
                  Login
                </Link>
                <Link to="/auth/signup" className="hover:text-primary-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded">
                  Sign Up
                </Link>
              </>
            )}
          </nav>

          <p className="text-xs text-gray-500 text-center sm:text-right">
            © {new Date().getFullYear()} Edvanta. All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  );
}

export default Home;
