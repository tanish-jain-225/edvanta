import HeroSpline from "../components/ui/HeroSpline";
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
import {
  MessageSquare,
  Brain,
  Mic,
  MapPin,
  Video,
  FileCheck,
  ArrowRight,
  Check,
  Minus,
} from "lucide-react";

const features = [
  {
    icon: MessageSquare,
    title: "Doubt Solving",
    description:
      "Ask technical questions or paste code snippets for clear, step-by-step explanations with saved session history.",
    href: "/tools/doubt-solving",
  },
  {
    icon: Brain,
    title: "Interactive Quizzes",
    description:
      "Create custom quizzes by topic and difficulty, review detailed answer feedback, and log scores over time.",
    href: "/tools/quizzes",
  },
  {
    icon: Mic,
    title: "Voice Tutor",
    description:
      "Practice concepts out loud using speech recognition and adjustable voice synthesis for spoken tutoring.",
    href: "/tools/conversational-tutor",
  },
  {
    icon: MapPin,
    title: "Career Roadmaps",
    description:
      "Generate structured week-by-week learning plans with milestones, resource lists, progress checkboxes, and PDF export.",
    href: "/tools/roadmap",
  },
  {
    icon: Video,
    title: "Visual Content Explorer",
    description:
      "Search educational lectures and tutorials without leaving your study workspace.",
    href: "/tools/visual-content",
  },
  {
    icon: FileCheck,
    title: "Resume Analyzer",
    description:
      "Upload PDF or text resumes for ATS scoring, detected skills, role suggestions, and concrete revision notes.",
    href: "/tools/resume-analysis",
  },
];

const steps = [
  {
    number: "01",
    title: "Pick a study mode",
    description:
      "Open the tool that fits what you are working on—a question, a quiz, a roadmap, or a resume review.",
  },
  {
    number: "02",
    title: "Work with your material",
    description:
      "Enter a topic, paste code, speak aloud, or upload a PDF. Everything syncs to your account automatically.",
  },
  {
    number: "03",
    title: "Track what you finish",
    description:
      "Review past quizzes, check off roadmap milestones, and pick up saved conversations across devices.",
  },
];

const comparisons = [
  { feature: "Step-by-step code & concept chat", edvanta: true, others: true },
  { feature: "Voice-based conversational practice", edvanta: true, others: false },
  { feature: "Milestone roadmaps with PDF export", edvanta: true, others: false },
  { feature: "ATS resume scoring & TXT reports", edvanta: true, others: false },
  { feature: "Offline queue & local progress sync", edvanta: true, others: false },
  { feature: "Custom topic quiz generation", edvanta: true, others: true },
];

function Home() {
  const { user } = useAuth();

  return (
    <div className="min-h-[calc(100dvh-4rem)] bg-white flex flex-col">
      {/* Hero Section with Desktop Interactive Spline Background */}
      <HeroSpline />

      {/* Core Tools */}
      <section id="features" className="py-14 sm:py-16 lg:py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-10 sm:mb-12">
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-gray-900 tracking-tight mb-3">
              Six focused tools in one workspace
            </h2>
            <p className="text-base sm:text-lg text-gray-600 leading-relaxed">
              Built around the day-to-day study tasks students and developers
              actually do, with saved history across every tool.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {features.map((feature) => (
              <Link
                key={feature.title}
                to={user ? feature.href : "/auth/signup"}
                className="group block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
              >
                <Card
                  interactive
                  className="h-full border-gray-200 bg-white hover:border-primary/50 hover:shadow-sm"
                >
                  <CardHeader className="pb-2 flex flex-col items-start">
                    <div className="w-10 h-10 rounded-lg bg-primary-50 border border-primary-100 text-primary-700 flex items-center justify-center mb-3 flex-shrink-0">
                      <feature.icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <CardTitle className="text-base sm:text-lg font-semibold text-gray-900 group-hover:text-primary-700 transition-colors">
                      {feature.title}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <CardDescription className="text-sm text-gray-600 leading-relaxed">
                      {feature.description}
                    </CardDescription>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="py-14 sm:py-16 lg:py-20 bg-gray-50 border-y border-gray-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-10 sm:mb-12">
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-gray-900 tracking-tight mb-3">
              How it fits your workflow
            </h2>
            <p className="text-base sm:text-lg text-gray-600 leading-relaxed">
              No setup overhead. Open any tool, save your work automatically,
              and continue where you left off.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 sm:gap-6">
            {steps.map((step) => (
              <div
                key={step.number}
                className="bg-white rounded-xl border border-gray-200 p-5 sm:p-6 flex flex-col gap-2.5"
              >
                <span className="text-xs font-semibold font-mono text-primary-700 tracking-wider">
                  {step.number}
                </span>
                <h3 className="text-lg font-semibold text-gray-900">
                  {step.title}
                </h3>
                <p className="text-sm text-gray-600 leading-relaxed">
                  {step.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Comparison */}
      <section className="py-14 sm:py-16 lg:py-20 bg-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-10 sm:mb-12">
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-gray-900 tracking-tight mb-3">
              Everything connected, nothing fragmented
            </h2>
            <p className="text-base sm:text-lg text-gray-600 leading-relaxed">
              Instead of juggling separate chat tabs, quiz apps, and resume
              checkers, keep your study history under one roof.
            </p>
          </div>

          <Card className="overflow-hidden border-gray-200 shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-200">
                    <th
                      scope="col"
                      className="py-3.5 px-4 sm:px-6 text-gray-900 font-semibold text-sm"
                    >
                      Capability
                    </th>
                    <th
                      scope="col"
                      className="py-3.5 px-3 sm:px-6 font-semibold text-primary-700 text-sm text-center w-24 sm:w-36"
                    >
                      Edvanta
                    </th>
                    <th
                      scope="col"
                      className="py-3.5 px-3 sm:px-6 font-semibold text-gray-600 text-sm text-center w-24 sm:w-40"
                    >
                      Single-Tool Apps
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {comparisons.map((item, index) => (
                    <tr
                      key={item.feature}
                      className={`border-b border-gray-200/80 last:border-b-0 ${
                        index % 2 === 0 ? "bg-white" : "bg-gray-50/40"
                      }`}
                    >
                      <th
                        scope="row"
                        className="py-3.5 px-4 sm:px-6 font-medium text-gray-800 text-xs sm:text-sm"
                      >
                        {item.feature}
                      </th>
                      <td className="py-3.5 px-3 sm:px-6 text-center">
                        <div className="flex justify-center">
                          {item.edvanta ? (
                            <>
                              <Check className="h-4 w-4 text-primary-700" aria-hidden="true" />
                              <span className="sr-only">Included in Edvanta</span>
                            </>
                          ) : (
                            <>
                              <Minus className="h-4 w-4 text-gray-300" aria-hidden="true" />
                              <span className="sr-only">Not included in Edvanta</span>
                            </>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 px-3 sm:px-6 text-center">
                        <div className="flex justify-center">
                          {item.others ? (
                            <>
                              <Check className="h-4 w-4 text-gray-600" aria-hidden="true" />
                              <span className="sr-only">Included in single-tool apps</span>
                            </>
                          ) : (
                            <>
                              <Minus className="h-4 w-4 text-gray-300" aria-hidden="true" />
                              <span className="sr-only">Not included in single-tool apps</span>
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

      {/* Bottom CTA Section */}
      <section className="py-12 sm:py-16 bg-primary-700 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div className="max-w-xl space-y-2">
            <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
              Start your next study session
            </h2>
            <p className="text-sm sm:text-base text-primary-50 leading-relaxed">
              Sign in or create an account to save your quizzes, roadmaps, and
              tutor sessions across devices.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 flex-shrink-0">
            <Button
              size="lg"
              variant="outline"
              className="bg-white text-primary-700 hover:bg-gray-50 hover:text-primary-800 border-white font-semibold"
              asChild
            >
              <Link to={user ? "/dashboard" : "/auth/signup"}>
                {user ? "Go to Dashboard" : "Create Free Account"}
                <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-white border-t border-gray-200 py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <img
              src="/edvanta-logo.png"
              alt="Edvanta Logo"
              className="h-7 w-7 object-contain"
            />
            <span className="font-semibold text-gray-900 text-sm">Edvanta</span>
          </div>

          <nav aria-label="Footer navigation" className="flex flex-wrap items-center justify-center gap-5 text-sm text-gray-600">
            <a href="#features" className="hover:text-primary-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded">
              Tools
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

          <p className="text-xs text-gray-500">
            © {new Date().getFullYear()} Edvanta
          </p>
        </div>
      </footer>
    </div>
  );
}

export default Home;
