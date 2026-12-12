import { useState, useEffect } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../../components/ui/card";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Badge } from "../../components/ui/badge";
import { Progress } from "../../components/ui/progress";
import { PageHeader } from "../../components/ui/PageHeader";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "../../components/ui/tabs";
import { useAuth } from "../../hooks/useAuth";
import {
  Brain,
  CheckCircle,
  X,
  Trophy,
  Target,
  BarChart,
  Plus,
  Loader2,
  XCircle,
  Trash2,
  AlertCircle,
} from "lucide-react";
import { useLocation } from "react-router-dom";
import { toast } from "sonner";
import { getCachedData, setCachedData, queueSyncAction } from "../../lib/offlineStorage";
import { edvantaAPI } from "../../lib/api";

export function Quizzes() {
  const location = useLocation();
  const [quizzes, setQuizzes] = useState([]);
  const [currentQuiz, setCurrentQuiz] = useState(null);
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [answers, setAnswers] = useState({});
  const [showResults, setShowResults] = useState(false);
  const [results, setResults] = useState(null);
  // Set isLoading to true by default to show loading immediately on page load
  const [isLoading, setIsLoading] = useState(true);
  const [showQuizModal, setShowQuizModal] = useState(false);

  // Get data passed from Dashboard
  const roadmapData = location.state;

  // Create quiz form state - initialize with roadmap title if available
  const [newQuizTopic, setNewQuizTopic] = useState(roadmapData?.quizTopic || "");
  const [difficulty, setDifficulty] = useState("easy");
  const [numberOfQuestions, setNumberOfQuestions] = useState(10);
  const [isGenerating, setIsGenerating] = useState(false);

  // Set active tab to "create" if coming from roadmap
  const [activeTab, setActiveTab] = useState(roadmapData?.fromRoadmap ? "create" : "browse");
  const [confirmAction, setConfirmAction] = useState(null);

  // Quiz history state
  const [quizHistory, setQuizHistory] = useState([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== "undefined" ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  // Get user data from Firebase authentication
  const { user, userProfile, loading: authLoading } = useAuth();

  // Create current user object from Firebase auth data
  const currentUser = {
    email: user?.email || "anonymous@example.com",
    name:
      userProfile?.displayName ||
      user?.displayName ||
      userProfile?.name ||
      "Anonymous User",
    uid: user?.uid,
    photoURL: userProfile?.photoURL || user?.photoURL,
  };

  // Load quizzes when component mounts or user changes
  useEffect(() => {
    // Set loading state to true immediately when component mounts
    setIsLoading(true);

    if (!authLoading) {
      loadQuizzes();
    }
  }, [user?.email, authLoading]);

  // Scroll to top when component mounts
  useEffect(() => {
    window.scrollTo({
      top: 0,
      behavior: 'smooth'
    });
  }, []);

  // Load history when history tab is active or user changes
  useEffect(() => {
    if (activeTab === "history") {
      // Set loading state to true immediately when switching to history tab
      setIsLoadingHistory(true);

      if (!authLoading) {
        loadQuizHistory();
      }
    }
  }, [activeTab, user?.email, authLoading]);

  const loadQuizzes = async () => {
    try {
      // Start time is recorded at the beginning to ensure full minimum loading time
      const startTime = Date.now();

      // Only fetch quizzes if user is authenticated
      if (!user?.email) {
        setQuizzes([]);
        // Still enforce minimum loading time even if no user
        await enforceMinimumLoadingTime(startTime);
        setIsLoading(false);
        return;
      }

      if (!navigator.onLine) {
        const cached = getCachedData(user.email, "quizzes", []);
        setQuizzes(cached);
        await enforceMinimumLoadingTime(startTime);
        setIsLoading(false);
        return;
      }

      const result = await edvantaAPI.getUserQuizzes(user.email);
      if (result.success) {
        const data = result.data || [];
        setQuizzes(data);
        setCachedData(user.email, "quizzes", data);
      } else {
        const cached = getCachedData(user.email, "quizzes", []);
        setQuizzes(cached);
      }

      // Ensure minimum loading time of 1 second
      await enforceMinimumLoadingTime(startTime);
    } catch (error) {
      console.error("Failed to load quizzes:", error);
      if (user?.email) {
        const cached = getCachedData(user.email, "quizzes", []);
        setQuizzes(cached);
      }
    } finally {
      setIsLoading(false);
    }
  };

  // This helper ensures a minimum loading time for better UX
  const enforceMinimumLoadingTime = async (startTime, minimumTime = 1000) => {
    const elapsedTime = Date.now() - startTime;
    const remainingTime = Math.max(0, minimumTime - elapsedTime);

    if (remainingTime > 0) {
      // Create a promise that resolves after the remaining time
      return new Promise((resolve) => setTimeout(resolve, remainingTime));
    }

    return Promise.resolve(); // No need to wait if minimum time already passed
  };

  const loadQuizHistory = async () => {
    try {
      // Start time is recorded at the beginning to ensure full minimum loading time
      const startTime = Date.now();

      // Only fetch quiz history if user is authenticated
      if (!user?.email) {
        setQuizHistory([]);
        // Still enforce minimum loading time even if no user
        await enforceMinimumLoadingTime(startTime);
        setIsLoadingHistory(false);
        return;
      }

      if (!navigator.onLine) {
        const cached = getCachedData(user.email, "quiz_history", []);
        setQuizHistory(cached);
        await enforceMinimumLoadingTime(startTime);
        setIsLoadingHistory(false);
        return;
      }

      const result = await edvantaAPI.getQuizHistory(user.email);
      if (result.success) {
        const data = result.data || [];
        setQuizHistory(data);
        setCachedData(user.email, "quiz_history", data);
      } else {
        const cached = getCachedData(user.email, "quiz_history", []);
        setQuizHistory(cached);
      }

      // Ensure minimum loading time of 1 second
      await enforceMinimumLoadingTime(startTime);
    } catch (error) {
      console.error("Failed to load quiz history:", error);
      if (user?.email) {
        const cached = getCachedData(user.email, "quiz_history", []);
        setQuizHistory(cached);
      }
    } finally {
      setIsLoadingHistory(false);
    }
  };

  const clearQuizHistory = async () => {
    try {
      // Only allow clearing if user is authenticated
      if (!user?.email) {
        toast.error("Please login to manage quiz history.");
        return;
      }

      if (!navigator.onLine) {
        setQuizHistory([]);
        setCachedData(user.email, "quiz_history", []);
        queueSyncAction(user.email, "CLEAR_QUIZ_HISTORY", { userEmail: user.email });
        toast.success("Quiz history cleared locally.");
        return;
      }

      const result = await edvantaAPI.clearQuizHistory(user.email);

      if (result.success) {
        // Clear local state
        setQuizHistory([]);
        setCachedData(user.email, "quiz_history", []);
        toast.success("Quiz history cleared.");
      } else {
        throw new Error(result.error?.message || "Failed to clear quiz history");
      }
    } catch (error) {
      console.error("Failed to clear quiz history:", error);
      toast.error("Failed to clear quiz history. Please try again.");
    }
  };

  const generateQuiz = async () => {
    if (!newQuizTopic.trim()) return;

    // Check if user is authenticated before generating quiz
    if (!user) {
      toast.error("Please login to generate and save quizzes.");
      return;
    }

    try {
      setIsGenerating(true);
      // Record start time to enforce minimum loading time
      const startTime = Date.now();

      // Generate quiz
      const generateResult = await edvantaAPI.generateQuiz(
        newQuizTopic,
        difficulty,
        numberOfQuestions
      );

      if (!generateResult.success) {
        throw new Error(generateResult.error?.message || "Failed to generate quiz");
      }

      const quizData = generateResult.data;

      // Save quiz to browsing list
      const saveResult = await edvantaAPI.saveQuiz(quizData, user.email);

      if (saveResult.success) {
        // Ensure minimum loading time of 1 second
        await enforceMinimumLoadingTime(startTime);

        // Reload quizzes
        await loadQuizzes();
        // Reset form
        setNewQuizTopic("");
        setDifficulty("easy");
        setNumberOfQuestions(10);
        // Switch to browse tab
        setActiveTab("browse");
      } else {
        throw new Error(saveResult.error?.message || "Failed to save quiz");
      }
    } catch (error) {
      console.error("Failed to generate quiz:", error);
      toast.error("Failed to generate quiz. Please try again.");
    } finally {
      setIsGenerating(false);
    }
  };

  // Background synchronization listener
  useEffect(() => {
    const handleSyncComplete = (event) => {
      if (event.detail && event.detail.type === "quiz") {
        if (user?.email) {
          loadQuizzes();
          loadQuizHistory();
        }
      }
    };
    window.addEventListener("edvanta-sync-complete", handleSyncComplete);
    return () => window.removeEventListener("edvanta-sync-complete", handleSyncComplete);
  }, [user?.email]);

  const startQuiz = (quiz) => {
    if (!quiz.quiz_data) return;

    setCurrentQuiz(quiz);
    setCurrentQuestion(0);
    setAnswers({});
    setShowResults(false);
    setResults(null);
    setShowQuizModal(true);
  };

  const closeQuizModal = () => {
    setShowQuizModal(false);
    setCurrentQuiz(null);
    setCurrentQuestion(0);
    setAnswers({});
    setShowResults(false);
    setResults(null);
  };

  const deleteQuiz = async (quizId) => {
    try {
      if (!navigator.onLine) {
        // Delete locally and cache updated state immediately
        const updatedQuizzes = quizzes.filter((q) => q.id !== quizId);
        setQuizzes(updatedQuizzes);
        setCachedData(user.email, "quizzes", updatedQuizzes);
        queueSyncAction(user.email, "DELETE_QUIZ", { quizId });
        toast.success("Quiz deleted locally.");
        return;
      }

      const result = await edvantaAPI.deleteQuiz(quizId, user?.email);

      if (result.success) {
        // Reload quizzes to update the list
        await loadQuizzes();
        toast.success("Quiz deleted.");
      } else {
        throw new Error(result.error?.message || "Failed to delete quiz");
      }
    } catch (error) {
      console.error("Failed to delete quiz:", error);
      toast.error("Failed to delete quiz. Please try again.");
    }
  };

  const handleAnswer = (questionId, answer) => {
    setAnswers((prev) => ({ ...prev, [questionId]: answer }));
  };

  const nextQuestion = () => {
    if (currentQuestion < currentQuiz.quiz_data.questions.length - 1) {
      setCurrentQuestion((prev) => prev + 1);
    } else {
      submitQuiz();
    }
  };

  const prevQuestion = () => {
    setCurrentQuestion((prev) => Math.max(0, prev - 1));
  };

  const logQuizCompletion = async (quizData, results) => {
    const completionData = {
      quizId: quizData.id,
      quizTitle: quizData.title,
      topic: quizData.quiz_data.topic,
      difficulty: quizData.quiz_data.difficulty,
      totalQuestions: results.total,
      correctAnswers: results.score,
      percentage: results.percentage,
      completedAt: new Date().toISOString(),
      timeTaken: "Not tracked", // Could be enhanced to track actual time
      user_email: currentUser.email,
      userId: currentUser.email, // Use actual user email from Firebase
      userUid: currentUser.uid, // Also store Firebase UID for better user identification
    };

    try {
      // Post to quiz-history endpoint using edvantaAPI
      const result = await edvantaAPI.logQuizHistory(completionData);

      if (result.success) {
        // Reload history if on history tab
        if (activeTab === "history") {
          await loadQuizHistory();
        }
      } else {
        console.warn(
          "⚠️ Failed to log quiz completion to history:",
          result.error
        );
      }
    } catch (error) {
      console.error("❌ Error logging quiz completion to history:", error);
    }
  };

  const submitQuiz = async () => {
    try {
      const answersArray = Object.entries(answers).map(([id, answer]) => ({
        id: parseInt(id),
        answer: answer,
      }));

      if (!navigator.onLine) {
        // Perform client-side grading of questions
        const questions = currentQuiz.quiz_data.questions;
        const total = questions.length;
        let score = 0;
        
        const feedback = questions.map((question) => {
          const userAnswer = answers[question.id];
          const correctAnswer = question.correctAnswer;
          const isCorrect = userAnswer === correctAnswer;
          if (isCorrect) score++;
          
          return {
            question_id: question.id,
            question: question.question,
            user_answer: userAnswer,
            correct_answer: correctAnswer,
            is_correct: isCorrect,
            options: question.options
          };
        });

        const percentage = Math.round((score / total) * 100);
        const resultData = {
          score,
          total,
          percentage,
          feedback
        };

        // Cache the history locally and queue for background sync
        const completionData = {
          id: `history-temp-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
          quizId: currentQuiz.id,
          quizTitle: currentQuiz.title,
          topic: currentQuiz.quiz_data.topic,
          difficulty: currentQuiz.quiz_data.difficulty,
          totalQuestions: total,
          correctAnswers: score,
          percentage,
          completedAt: new Date().toISOString(),
          timeTaken: "Not tracked",
          userId: currentUser.email,
          userUid: currentUser.uid,
          isOfflineLogged: true
        };

        const currentHistory = getCachedData(user.email, "quiz_history", []);
        const updatedHistory = [completionData, ...currentHistory];
        setCachedData(user.email, "quiz_history", updatedHistory);
        setQuizHistory(updatedHistory);

        // Queue action for syncing with the database once online
        queueSyncAction(user.email, "LOG_QUIZ_HISTORY", completionData);

        setResults(resultData);
        setShowResults(true);
        return;
      }

      const result = await edvantaAPI.submitQuiz(currentQuiz.id, answersArray);

      if (result.success) {
        const resultData = result.data;

        // Log quiz completion to history endpoint
        await logQuizCompletion(currentQuiz, resultData);

        setResults(resultData);
        setShowResults(true);
      } else {
        throw new Error(result.error?.message || "Failed to submit quiz");
      }
    } catch (error) {
      console.error("Failed to submit quiz:", error);
      toast.error("Failed to submit quiz. Please try again.");
    }
  };

  // Close Quiz Modal on Escape key and lock background scroll
  useEffect(() => {
    if (!showQuizModal || !currentQuiz) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        closeQuizModal();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [showQuizModal, currentQuiz]);

  const renderQuizModal = () => {
    if (!showQuizModal || !currentQuiz) return null;

    if (showResults && results) {
      return (
        <div
          className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center z-[200] p-3 sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeQuizModal();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="quiz-results-title"
            className="bg-white border border-gray-200 rounded-xl sm:rounded-2xl shadow-2xl max-w-[95vw] sm:max-w-2xl lg:max-w-4xl w-full max-h-[92dvh] flex flex-col overflow-hidden"
          >
            {/* Results Header */}
            <div className="p-4 sm:p-6 text-center border-b border-gray-200 flex-shrink-0">
              <div className="w-12 h-12 sm:w-16 sm:h-16 mx-auto mb-3 sm:mb-4 bg-green-100 rounded-full flex items-center justify-center">
                <Trophy className="h-6 w-6 sm:h-8 sm:w-8 text-green-600" aria-hidden="true" />
              </div>
              <h2 id="quiz-results-title" className="text-xl sm:text-2xl font-bold mb-1.5 break-words">
                Quiz Complete!
              </h2>
              <p className="text-sm sm:text-base text-gray-600 mb-3 px-2 break-words">
                You scored {results.percentage}% on {currentQuiz.title}
              </p>
              <div
                className={`text-3xl sm:text-4xl font-bold ${results.percentage >= 80
                  ? "text-green-700"
                  : results.percentage >= 60
                    ? "text-amber-700"
                    : "text-red-600"
                  }`}
              >
                {results.score}/{results.total}
              </div>
            </div>

            {/* Results Content */}
            <div className="p-4 sm:p-6 space-y-3 sm:space-y-4 flex-1 min-h-0 overflow-y-auto bg-gray-50/50">
              {results.feedback.map((item) => (
                <div
                  key={item.question_id}
                  className="p-3.5 sm:p-4 border border-gray-200 rounded-xl bg-white"
                >
                  <div className="flex items-start gap-2.5 sm:gap-3">
                    {item.is_correct ? (
                      <CheckCircle className="h-5 w-5 text-green-600 mt-0.5 flex-shrink-0" aria-hidden="true" />
                    ) : (
                      <X className="h-5 w-5 text-red-600 mt-0.5 flex-shrink-0" aria-hidden="true" />
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="text-sm sm:text-base font-medium text-gray-900 mb-2 break-words">
                        {item.question}
                      </p>
                      <div className="text-xs sm:text-sm space-y-1 text-gray-700">
                        <p className="break-words">
                          <span className="font-medium">Your answer:</span>{" "}
                          {item.user_answer || "Not answered"}
                        </p>
                        <p className="break-words">
                          <span className="font-medium">Correct answer:</span>{" "}
                          {item.correct_answer}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Results Footer */}
            <div className="p-4 sm:p-5 border-t border-gray-200 bg-white flex justify-center flex-shrink-0">
              <Button onClick={closeQuizModal} className="w-full sm:w-auto px-8">
                Back to Quizzes
              </Button>
            </div>
          </div>
        </div>
      );
    }

    const question = currentQuiz.quiz_data.questions[currentQuestion];
    const progress =
      ((currentQuestion + 1) / currentQuiz.quiz_data.questions.length) * 100;

    return (
      <div
        className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center z-[200] p-3 sm:p-4"
        onClick={(e) => {
          if (e.target === e.currentTarget) closeQuizModal();
        }}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="active-quiz-title"
          className="bg-white border border-gray-200 rounded-xl sm:rounded-2xl shadow-2xl max-w-[95vw] sm:max-w-2xl lg:max-w-4xl w-full max-h-[92dvh] flex flex-col overflow-hidden"
        >
          {/* Quiz Header - fixed at top */}
          <div className="p-4 sm:p-6 border-b border-gray-200 flex-shrink-0 bg-white">
            <div className="flex items-start sm:items-center justify-between mb-3 sm:mb-4 gap-3">
              <div className="min-w-0 flex-1">
                <h2 id="active-quiz-title" className="text-base sm:text-xl font-bold flex items-center gap-2 min-w-0">
                  <Brain className="h-5 w-5 text-primary-600 flex-shrink-0" aria-hidden="true" />
                  <span className="truncate">{currentQuiz.title}</span>
                </h2>
                <p className="text-xs sm:text-sm text-gray-600 mt-0.5">
                  Question {currentQuestion + 1} of {currentQuiz.quiz_data.questions.length}
                </p>
              </div>
              <div className="flex items-center flex-shrink-0">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={closeQuizModal}
                  className="text-xs h-9"
                >
                  <XCircle className="h-4 w-4 mr-1.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Exit Quiz</span>
                  <span className="sm:hidden">Exit</span>
                </Button>
              </div>
            </div>
            <Progress value={progress} className="bg-gray-200" />
          </div>

          {/* Question Content - scrollable middle */}
          <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6">
            <h3 className="text-base sm:text-lg font-medium text-gray-900 mb-4 sm:mb-6 break-words">
              {question.question}
            </h3>

            <div className="space-y-2.5 sm:space-y-3 mb-2">
              {question.options.map((option, index) => (
                <label
                  key={index}
                  className={`flex items-start p-3.5 sm:p-4 border rounded-xl cursor-pointer transition-all ${answers[question.id] === option
                    ? "border-primary bg-primary-50/70 shadow-xs"
                    : "border-gray-200 hover:bg-gray-50"
                    }`}
                >
                  <input
                    type="radio"
                    name={`question-${question.id}`}
                    value={option}
                    checked={answers[question.id] === option}
                    onChange={() => handleAnswer(question.id, option)}
                    className="mr-3 mt-1 flex-shrink-0 accent-primary"
                  />
                  <span className="text-sm sm:text-base text-gray-800 break-words">
                    {option}
                  </span>
                </label>
              ))}
            </div>
          </div>

          {/* Navigation - fixed at bottom */}
          <div className="flex flex-col sm:flex-row justify-between gap-2.5 sm:gap-3 flex-shrink-0 bg-gray-50 border-t border-gray-200 p-4 sm:p-5">
            <Button
              type="button"
              variant="outline"
              onClick={prevQuestion}
              disabled={currentQuestion === 0}
              className="text-sm order-2 sm:order-1 min-h-[42px] sm:min-h-0"
            >
              Previous
            </Button>
            <Button
              type="button"
              onClick={nextQuestion}
              disabled={answers[question.id] === undefined}
              className="text-sm order-1 sm:order-2 min-h-[42px] sm:min-h-0"
            >
              {currentQuestion === currentQuiz.quiz_data.questions.length - 1 ? (
                <>
                  <span className="hidden sm:inline">Submit Quiz</span>
                  <span className="sm:hidden">Submit</span>
                </>
              ) : (
                "Next"
              )}
            </Button>
          </div>
        </div>
      </div>
    );
  };

  // Clear the location state after using it to prevent it persisting on refresh
  useEffect(() => {
    if (roadmapData?.fromRoadmap) {
      // Replace the current history entry to remove the state
      window.history.replaceState(null, '', location.pathname);
    }
  }, [roadmapData, location.pathname]);

  // Don't render until auth state is determined
  if (authLoading) {
    return (
      <div className="flex items-center justify-center min-h-[calc(100dvh-8rem)]">
        <Loader2 className="h-8 w-8 animate-spin text-primary-600" />
      </div>
    );
  }

  return (
    <div className="space-y-5 sm:space-y-6 max-w-6xl mx-auto">
      <PageHeader
        icon={Brain}
        title="Interactive Quizzes"
        description="Test your knowledge with AI-generated quizzes and track your progress."
        badge={
          roadmapData?.fromRoadmap ? (
            <Badge variant="secondary" className="max-w-full truncate">
              From Roadmap: {roadmapData.quizTopic}
            </Badge>
          ) : null
        }
      />

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="w-full sm:w-auto grid grid-cols-3 sm:inline-flex gap-1">
          <TabsTrigger value="browse" className="text-xs sm:text-sm py-2">
            <span className="hidden sm:inline">Browse Quizzes</span>
            <span className="sm:hidden">Browse</span>
          </TabsTrigger>
          <TabsTrigger value="create" className="text-xs sm:text-sm py-2">
            <span className="hidden sm:inline">Create Quiz</span>
            <span className="sm:hidden">Create</span>
          </TabsTrigger>
          <TabsTrigger value="history" className="text-xs sm:text-sm py-2">
            <span className="hidden sm:inline">Quiz History</span>
            <span className="sm:hidden">History</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="browse" className="space-y-4 sm:space-y-6">
          {isLoading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="h-6 w-6 animate-spin text-primary-600" />
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-4 sm:gap-5">
              {quizzes.map((quiz) => (
                <Card
                  key={quiz.id}
                  interactive
                  className="group hover:shadow-xl h-full flex flex-col bg-gradient-to-br from-white to-gray-50/50 border border-gray-200/80 hover:border-primary/30"
                >
                  {/* Card Header - Redesigned */}
                  <CardHeader className="pb-3 sm:pb-4">
                    {/* Top Row - Category & Status */}
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2 sm:mb-3">
                      <Badge
                        variant="secondary"
                        className="text-[11px] sm:text-xs max-w-full truncate"
                      >
                        {quiz.category}
                      </Badge>
                      {quiz.completed && (
                        <Badge
                          variant="success"
                          className="text-[11px] sm:text-xs bg-green-100 text-green-800 border-green-200 hover:bg-green-100"
                        >
                          <Trophy className="h-3 w-3 mr-1" aria-hidden="true" />
                          <span>{quiz.score}%</span>
                        </Badge>
                      )}
                    </div>

                    {/* Title */}
                    <CardTitle className="text-sm sm:text-base lg:text-lg font-bold text-gray-900 line-clamp-2 leading-tight mb-1 sm:mb-2 group-hover:text-primary transition-colors">
                      {quiz.title}
                    </CardTitle>

                    {/* Description */}
                    <CardDescription className="text-xs sm:text-sm text-gray-600 line-clamp-2 sm:line-clamp-3 leading-relaxed">
                      {quiz.description}
                    </CardDescription>
                  </CardHeader>

                  {/* Card Content - Redesigned */}
                  <CardContent className="flex-1 flex flex-col justify-between pt-0">
                    {/* Quiz Stats */}
                    <div className="space-y-2 sm:space-y-3 mb-4">
                      {/* Stats Row */}
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3 sm:gap-4">
                          {/* Questions Count */}
                          <div className="flex items-center gap-1 text-gray-600">
                            <div className="flex items-center justify-center w-6 h-6 sm:w-7 sm:h-7 bg-blue-50 rounded-full">
                              <Target className="h-3 w-3 sm:h-4 sm:w-4 text-blue-600" />
                            </div>
                            <span className="text-xs sm:text-sm font-medium">
                              <span className="hidden xs:inline">
                                {quiz.questions} questions
                              </span>
                              <span className="xs:hidden">
                                {quiz.questions}q
                              </span>
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Difficulty Badge */}
                      <div className="flex items-center justify-between">
                        <Badge
                          variant={
                            quiz.difficulty === "Easy"
                              ? "secondary"
                              : quiz.difficulty === "Medium"
                                ? "warning"
                                : "destructive"
                          }
                          className={`text-xs px-2 py-1 font-medium ${quiz.difficulty === "Easy"
                            ? "bg-green-100 text-green-700 border-green-200"
                            : quiz.difficulty === "Medium"
                              ? "bg-yellow-100 text-yellow-700 border-yellow-200"
                              : "bg-red-100 text-red-700 border-red-200"
                            }`}
                        >
                          {quiz.difficulty}
                        </Badge>

                        {/* Progress indicator for completed quizzes */}
                        {quiz.completed && (
                          <div className="flex items-center gap-1">
                            <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                            <span className="text-xs text-green-600 font-medium hidden sm:inline">
                              Completed
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Action Buttons - Redesigned */}
                    <div className="flex flex-col xs:flex-row gap-2">
                      <Button
                        className="flex-1 h-9 sm:h-10 text-xs sm:text-sm font-medium bg-primary hover:bg-primary/90 text-white shadow-sm hover:shadow-md transition-all duration-200"
                        onClick={() => startQuiz(quiz)}
                      >
                        <span>Start</span>
                      </Button>

                      <Button
                        type="button"
                        variant="outline"
                        onClick={(e) => {
                          e.stopPropagation();
                          setConfirmAction({ type: "deleteQuiz", quizId: quiz.id, title: quiz.title });
                        }}
                        className="xs:w-auto w-full h-9 sm:h-10 px-3 sm:px-4 text-xs sm:text-sm text-gray-600 hover:text-red-600 hover:border-red-300 hover:bg-red-50 border-gray-300"
                        title="Delete quiz"
                      >
                        <span>Delete</span>
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {!isLoading && quizzes.length === 0 && (
            <div className="text-center py-8 sm:py-12">
              <Brain className="h-8 w-8 sm:h-12 sm:w-12 text-gray-400 mx-auto mb-4" />
              {user ? (
                <>
                  <p className="text-sm sm:text-base text-gray-600 mb-4">
                    No quizzes available yet.
                  </p>
                  <Button
                    onClick={() => setActiveTab("create")}
                    className="text-sm"
                  >
                    Create Your First Quiz
                  </Button>
                </>
              ) : (
                <>
                  <p className="text-sm sm:text-base text-gray-600 mb-4">
                    Please login to view and create quizzes.
                  </p>
                  <p className="text-xs sm:text-sm text-gray-500">
                    Your quizzes will be saved to your account.
                  </p>
                </>
              )}
            </div>
          )}
        </TabsContent>

        <TabsContent value="create" className="space-y-4 sm:space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg sm:text-xl">
                <Plus className="h-4 w-4 sm:h-5 sm:w-5" />
                Generate New Quiz
                {roadmapData?.fromRoadmap && (
                  <Badge variant="secondary" className="ml-2 bg-green-100 text-green-700 text-xs">
                    From Roadmap
                  </Badge>
                )}
              </CardTitle>
              <CardDescription className="text-sm">
                {roadmapData?.fromRoadmap
                  ? `Create a quiz based on your "${roadmapData.quizTopic}" roadmap.`
                  : "Create a custom quiz from any topic using AI."
                }
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {!isOnline && (
                <div className="p-4 bg-orange-50 border border-orange-200 rounded-lg text-orange-800 flex items-start gap-3 text-sm mb-2">
                  <AlertCircle className="w-5 h-5 flex-shrink-0 text-orange-500 mt-0.5" />
                  <div>
                    <span className="font-semibold block">Offline Mode</span>
                    <span>AI Quiz generation requires an active internet connection. You can still review and attempt all of your previously saved quizzes in the <strong>Browse Quizzes</strong> tab.</span>
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <label htmlFor="quiz-topic-input" className="text-sm font-medium text-gray-700">Quiz Topic</label>
                <Input
                  id="quiz-topic-input"
                  placeholder="Enter a topic (e.g., Python loops, React hooks, etc.)"
                  value={newQuizTopic}
                  onChange={(e) => setNewQuizTopic(e.target.value)}
                  className="text-base sm:text-sm"
                  disabled={!isOnline}
                />
                {roadmapData?.fromRoadmap && (
                  <p className="text-xs text-primary-700 flex items-center gap-1">
                    <Brain className="h-3 w-3" aria-hidden="true" />
                    Topic automatically filled from your roadmap
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label htmlFor="quiz-difficulty-select" className="text-sm font-medium text-gray-700">Difficulty</label>
                  <select
                    id="quiz-difficulty-select"
                    className="w-full h-11 px-3 py-2 text-base sm:text-sm bg-white border border-gray-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    value={difficulty}
                    onChange={(e) => setDifficulty(e.target.value)}
                    disabled={!isOnline}
                  >
                    <option value="easy">Easy</option>
                    <option value="medium">Medium</option>
                    <option value="hard">Hard</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <label htmlFor="quiz-count-select" className="text-sm font-medium text-gray-700">
                    Number of Questions
                  </label>
                  <select
                    id="quiz-count-select"
                    className="w-full h-11 px-3 py-2 text-base sm:text-sm bg-white border border-gray-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    value={numberOfQuestions}
                    onChange={(e) =>
                      setNumberOfQuestions(parseInt(e.target.value, 10))
                    }
                    disabled={!isOnline}
                  >
                    <option value={5}>5 questions</option>
                    <option value={10}>10 questions</option>
                    <option value={15}>15 questions</option>
                    <option value={20}>20 questions</option>
                  </select>
                </div>
              </div>

              <Button
                className="w-full text-sm sm:text-base"
                disabled={!newQuizTopic.trim() || isGenerating || !user || !isOnline}
                onClick={generateQuiz}
                title={!user ? "Please login to generate quizzes" : !isOnline ? "AI Quiz generation requires an internet connection" : ""}
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="h-4 w-4 sm:h-5 sm:w-5 mr-2 animate-spin" />
                    <span className="hidden sm:inline">
                      Creating your quiz...
                    </span>
                    <span className="sm:hidden">Creating...</span>
                  </>
                ) : !user ? (
                  <>
                    <span className="hidden sm:inline">
                      Login to Generate Quiz
                    </span>
                    <span className="sm:hidden">Login Required</span>
                  </>
                ) : !isOnline ? (
                  <>
                    <span className="hidden sm:inline">Offline (Disabled)</span>
                    <span className="sm:hidden">Offline</span>
                  </>
                ) : (
                  <>
                    <span className="hidden sm:inline">Generate Quiz</span>
                    <span className="sm:hidden">Generate</span>
                  </>
                )}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="history" className="space-y-4 sm:space-y-6">
          <Card>
            <CardHeader>
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <CardTitle className="flex items-center gap-2 text-lg sm:text-xl">
                    <BarChart className="h-4 w-4 sm:h-5 sm:w-5" />
                    Quiz History
                  </CardTitle>
                  <CardDescription className="text-sm">
                    Track your quiz performance over time and review your
                    progress.
                  </CardDescription>
                </div>
                {quizHistory.length > 0 && user && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setConfirmAction({ type: "clearHistory" })}
                    className="text-xs sm:text-sm text-red-600 hover:text-red-700 hover:border-red-300 hover:bg-red-50 border-red-200 self-start sm:self-center"
                  >
                    <Trash2 className="h-3 w-3 sm:h-4 sm:w-4 mr-1 sm:mr-2" />
                    <span className="hidden sm:inline">Clear History</span>
                    <span className="sm:hidden">Clear</span>
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent>
              {isLoadingHistory ? (
                <div className="flex items-center justify-center py-16">
                  <Loader2 className="h-6 w-6 animate-spin text-gray-400" />
                </div>
              ) : quizHistory.length > 0 ? (
                <div className="space-y-3 sm:space-y-4">
                  {/* Summary Stats */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 mb-4 sm:mb-6">
                    <div className="bg-gradient-to-r from-blue-50 to-blue-100 p-3 sm:p-4 rounded-lg border border-blue-200">
                      <div className="text-xl sm:text-2xl font-bold text-blue-700">
                        {quizHistory.length}
                      </div>
                      <div className="text-xs sm:text-sm text-blue-600">
                        Total Quizzes
                      </div>
                    </div>
                    <div className="bg-gradient-to-r from-green-50 to-green-100 p-3 sm:p-4 rounded-lg border border-green-200">
                      <div className="text-xl sm:text-2xl font-bold text-green-700">
                        {quizHistory.length > 0
                          ? Math.round(
                            quizHistory.reduce(
                              (acc, quiz) => acc + quiz.percentage,
                              0
                            ) / quizHistory.length
                          )
                          : 0}
                        %
                      </div>
                      <div className="text-xs sm:text-sm text-green-600">
                        Average Score
                      </div>
                    </div>
                    <div className="bg-gradient-to-r from-purple-50 to-purple-100 p-3 sm:p-4 rounded-lg border border-purple-200">
                      <div className="text-xl sm:text-2xl font-bold text-purple-700">
                        {
                          quizHistory.filter((quiz) => quiz.percentage >= 80)
                            .length
                        }
                      </div>
                      <div className="text-xs sm:text-sm text-purple-600">
                        Excellent (80%+)
                      </div>
                    </div>
                  </div>

                  {/* History List */}
                  <div className="space-y-2.5 sm:space-y-3">
                    {quizHistory.map((historyItem, index) => (
                      <div
                        key={historyItem.id || `history-${historyItem.completedAt || index}`}
                        className="bg-white border border-gray-200 rounded-lg p-3 sm:p-4 hover:shadow-md transition-shadow"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 sm:gap-4">
                          <div className="flex-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2 mb-1 sm:mb-2">
                              <h3 className="text-sm sm:text-base font-medium text-gray-900 truncate max-w-full">
                                {historyItem.quizTitle}
                              </h3>
                              <Badge
                                variant={
                                  historyItem.difficulty === "easy"
                                    ? "secondary"
                                    : historyItem.difficulty === "medium"
                                      ? "warning"
                                      : "destructive"
                                }
                                className={`text-xs px-2 py-0.5 font-medium ${historyItem.difficulty === "easy"
                                  ? "bg-green-100 text-green-800 border-green-200"
                                  : historyItem.difficulty === "medium"
                                    ? "bg-amber-100 text-amber-900 border-amber-200"
                                    : "bg-red-100 text-red-800 border-red-200"
                                  }`}
                              >
                                {(historyItem.difficulty || "medium")
                                  .charAt(0)
                                  .toUpperCase() +
                                  (historyItem.difficulty || "medium").slice(1)}
                              </Badge>
                            </div>
                            <p className="text-xs sm:text-sm text-gray-600 mb-1 break-words">
                              Topic: {historyItem.topic}
                            </p>
                            <p className="text-xs text-gray-500">
                              Completed:{" "}
                              {new Date(
                                historyItem.completedAt
                              ).toLocaleDateString()}{" "}
                              at{" "}
                              {new Date(
                                historyItem.completedAt
                              ).toLocaleTimeString()}
                            </p>
                          </div>

                          <div className="flex items-center gap-3 sm:gap-4 flex-shrink-0">
                            <div className="text-center">
                              <div className="text-xs text-gray-500">Score</div>
                              <div className="text-sm sm:text-base font-medium">
                                {historyItem.correctAnswers}/
                                {historyItem.totalQuestions}
                              </div>
                            </div>

                            <div className="text-center">
                              <div className="text-xs text-gray-500">
                                Percentage
                              </div>
                              <div
                                className={`text-sm sm:text-base font-bold ${historyItem.percentage >= 80
                                  ? "text-green-700"
                                  : historyItem.percentage >= 60
                                    ? "text-amber-700"
                                    : "text-red-600"
                                  }`}
                              >
                                {historyItem.percentage}%
                              </div>
                            </div>

                            <div className="flex items-center">
                              {historyItem.percentage >= 80 ? (
                                <Trophy className="h-4 w-4 sm:h-5 sm:w-5 text-yellow-500" />
                              ) : historyItem.percentage >= 60 ? (
                                <CheckCircle className="h-4 w-4 sm:h-5 sm:w-5 text-green-500" />
                              ) : (
                                <Target className="h-4 w-4 sm:h-5 sm:w-5 text-gray-400" />
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="text-center py-8 sm:py-12">
                  <BarChart className="h-8 w-8 sm:h-12 sm:w-12 text-gray-400 mx-auto mb-4" />
                  {user ? (
                    <>
                      <p className="text-sm sm:text-base text-gray-600 mb-4">
                        No quiz history yet.
                      </p>
                      <p className="text-xs sm:text-sm text-gray-500 mb-4">
                        Complete some quizzes to see your performance history
                        here.
                      </p>
                      <Button
                        onClick={() => setActiveTab("browse")}
                        className="text-sm"
                      >
                        Browse Quizzes
                      </Button>
                    </>
                  ) : (
                    <>
                      <p className="text-sm sm:text-base text-gray-600 mb-4">
                        Please login to view your quiz history.
                      </p>
                      <p className="text-xs sm:text-sm text-gray-500">
                        Your quiz progress will be tracked when you're logged
                        in.
                      </p>
                    </>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {renderQuizModal()}

      <ConfirmDialog
        open={Boolean(confirmAction)}
        onOpenChange={(open) => {
          if (!open) setConfirmAction(null);
        }}
        title={confirmAction?.type === "clearHistory" ? "Clear Quiz History" : "Delete Quiz"}
        description={
          confirmAction?.type === "clearHistory"
            ? "Are you sure you want to clear all quiz history? This action cannot be undone."
            : `Are you sure you want to delete "${confirmAction?.title || "this quiz"}"? This action cannot be undone.`
        }
        confirmLabel={confirmAction?.type === "clearHistory" ? "Clear History" : "Delete Quiz"}
        onConfirm={async () => {
          const action = confirmAction;
          setConfirmAction(null);
          if (action?.type === "clearHistory") {
            await clearQuizHistory();
          } else if (action?.type === "deleteQuiz" && action.quizId) {
            await deleteQuiz(action.quizId);
          }
        }}
      />
    </div>
  );
}
