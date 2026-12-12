import { useState, useEffect } from "react";
import { Link, NavLink, useNavigate, useLocation } from "react-router-dom";
import { Button } from "../ui/button";
import { useAuth } from "../../hooks/useAuth";
import { signOut } from "firebase/auth";
import { auth } from "../../lib/firebase";
import { LogOut, Menu, X } from "lucide-react";
import { getUserProfileImage } from "../../lib/utils";

export function Navbar() {
  const { user, userProfile } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // Close mobile menu when route changes
  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [location.pathname]);

  // Close mobile menu when screen size changes to desktop
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 768) {
        setIsMobileMenuOpen(false);
      }
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Close mobile menu on Escape key
  useEffect(() => {
    if (!isMobileMenuOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setIsMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isMobileMenuOpen]);

  const handleSignOut = async () => {
    try {
      await signOut(auth);
      navigate("/");
      setIsMobileMenuOpen(false);
    } catch (error) {
      console.error("Error signing out:", error);
    }
  };

  const toggleMobileMenu = () => {
    setIsMobileMenuOpen(!isMobileMenuOpen);
  };

  const closeMobileMenu = () => {
    setIsMobileMenuOpen(false);
  };

  return (
    <>
      <nav className="border-b border-gray-200 bg-white/95 backdrop-blur-sm fixed top-0 left-0 right-0 z-[100] shadow-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            {/* Logo */}
            <Link to="/" className="flex items-center space-x-2" onClick={closeMobileMenu}>
              <img
                src="/edvanta-logo.png"
                alt="Edvanta Logo"
                className="h-8 w-8 sm:h-10 sm:w-10 lg:h-12 lg:w-12"
                loading="lazy"
              />
              <span
                className="text-lg sm:text-xl lg:text-2xl font-bold text-primary"
                style={{
                  fontFamily:
                    "Poppins, Inter, system-ui, -apple-system, sans-serif",
                }}
              >
                Edvanta
              </span>
            </Link>

            {/* Desktop Navigation Links */}
            <div className="hidden md:flex items-center space-x-6">
              {user ? (
                <>
                  <NavLink to="/" end className={({ isActive }) => `nav-link hover:text-primary transition-colors ${isActive ? 'active' : ''}`}>
                    Home
                  </NavLink>
                  <NavLink to="/dashboard" className={({ isActive }) => `nav-link hover:text-primary transition-colors ${isActive ? 'active' : ''}`}>
                    Dashboard
                  </NavLink>
                </>
              ) : (
                <>
                  <NavLink to="/" end className={({ isActive }) => `nav-link hover:text-primary transition-colors ${isActive ? 'active' : ''}`}>
                    Home
                  </NavLink>
                </>
              )}
            </div>

            {/* Desktop User Actions */}
            <div className="hidden md:flex items-center space-x-5">
              {user ? (
                <>
                  <div className="flex items-center space-x-5">
                    <div className="flex items-center space-x-2">
                      <img
                        src={getUserProfileImage(user, userProfile)}
                        alt="Profile"
                        className="w-8 h-8 rounded-full object-cover border border-primary"
                        onError={(e) => {
                          console.error("Error loading profile image:", e.target.src);
                          e.target.src = '/default-avatar.svg';
                        }}
                      />
                      <span className="text-sm font-medium text-gray-900 hidden lg:inline">
                        {userProfile?.name || user.displayName || "User"}
                      </span>
                    </div>
                    <Button variant="ghost" size="sm" onClick={handleSignOut} aria-label="Sign out" title="Sign out">
                      <LogOut className="h-4 w-4" />
                    </Button>
                  </div>
                </>
              ) : (
                <div className="flex items-center space-x-3">
                  <Button variant="ghost" asChild>
                    <Link to="/auth/login">Login</Link>
                  </Button>
                  <Button variant="gradient" asChild>
                    <Link to="/auth/signup">Sign Up</Link>
                  </Button>
                </div>
              )}
            </div>

            {/* Mobile Menu Button */}
            <div className="md:hidden flex items-center space-x-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={toggleMobileMenu}
                className="p-2"
                aria-label="Toggle mobile menu"
                aria-expanded={isMobileMenuOpen}
              >
                {isMobileMenuOpen ? (
                  <X className="h-6 w-6" />
                ) : (
                  <Menu className="h-6 w-6" />
                )}
              </Button>
            </div>
          </div>
        </div>

        {/* Mobile Menu Backdrop */}
        {isMobileMenuOpen && (
          <div
            className="fixed inset-0 top-16 bg-black/30 backdrop-blur-xs z-40 md:hidden"
            onClick={closeMobileMenu}
            aria-hidden="true"
          />
        )}

        {/* Mobile Menu */}
        <div
          className={`fixed top-16 right-0 h-[calc(100vh-4rem)] w-80 max-w-[85vw] bg-white border-l border-gray-200 shadow-2xl transform transition-transform duration-300 ease-in-out z-50 md:hidden ${isMobileMenuOpen ? "translate-x-0" : "translate-x-full"
            }`}
        >
          <div className="flex flex-col h-full">
            {/* User Profile Section */}
            {user && (
              <div className="p-6 border-b border-gray-200 bg-gradient-to-r from-primary-50 to-primary-100/50">
                <div className="flex items-center space-x-3">
                  <img
                    src={getUserProfileImage(user, userProfile)}
                    alt="Profile"
                    className="w-12 h-12 rounded-full object-cover border-2 border-primary"
                    onError={(e) => {
                      console.error("Error loading profile image:", e.target.src);
                      e.target.src = '/default-avatar.svg';
                    }}
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate">
                      {userProfile?.name || user.displayName || "User"}
                    </p>
                    <p className="text-xs text-gray-500 truncate">
                      {user.email}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Navigation Links */}
            <div className="flex-1 overflow-y-auto">
              <div className="p-6 space-y-4">
                {user ? (
                  <>
                    <NavLink
                      to="/"
                      end
                      className={({ isActive }) =>
                        `block px-4 py-3 text-base font-medium rounded-lg transition-colors duration-200 ${
                          isActive
                            ? "bg-primary/10 text-primary border-l-4 border-primary"
                            : "text-gray-900 hover:bg-primary-50 hover:text-primary"
                        }`
                      }
                      onClick={closeMobileMenu}
                    >
                      Home
                    </NavLink>
                    <NavLink
                      to="/dashboard"
                      className={({ isActive }) =>
                        `block px-4 py-3 text-base font-medium rounded-lg transition-colors duration-200 ${
                          isActive
                            ? "bg-primary/10 text-primary border-l-4 border-primary"
                            : "text-gray-900 hover:bg-primary-50 hover:text-primary"
                        }`
                      }
                      onClick={closeMobileMenu}
                    >
                      Dashboard
                    </NavLink>
                    <div className="pt-4 border-t border-gray-200">
                      <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">
                        Learning Tools
                      </p>
                      <div className="space-y-2">
                        <NavLink
                          to="/tools/doubt-solving"
                          className={({ isActive }) =>
                            `block px-4 py-3 text-sm font-medium rounded-lg transition-colors duration-200 ${
                              isActive
                                ? "bg-primary/10 text-primary border-l-4 border-primary"
                                : "text-gray-900 hover:bg-primary-50 hover:text-primary"
                            }`
                          }
                          onClick={closeMobileMenu}
                        >
                          Doubt Solving
                        </NavLink>
                        <NavLink
                          to="/tools/quizzes"
                          className={({ isActive }) =>
                            `block px-4 py-3 text-sm font-medium rounded-lg transition-colors duration-200 ${
                              isActive
                                ? "bg-primary/10 text-primary border-l-4 border-primary"
                                : "text-gray-900 hover:bg-primary-50 hover:text-primary"
                            }`
                          }
                          onClick={closeMobileMenu}
                        >
                          Quizzes
                        </NavLink>
                        <NavLink
                          to="/tools/conversational-tutor"
                          className={({ isActive }) =>
                            `block px-4 py-3 text-sm font-medium rounded-lg transition-colors duration-200 ${
                              isActive
                                ? "bg-primary/10 text-primary border-l-4 border-primary"
                                : "text-gray-900 hover:bg-primary-50 hover:text-primary"
                            }`
                          }
                          onClick={closeMobileMenu}
                        >
                          Voice Tutor
                        </NavLink>
                        <NavLink
                          to="/tools/roadmap"
                          className={({ isActive }) =>
                            `block px-4 py-3 text-sm font-medium rounded-lg transition-colors duration-200 ${
                              isActive
                                ? "bg-primary/10 text-primary border-l-4 border-primary"
                                : "text-gray-900 hover:bg-primary-50 hover:text-primary"
                            }`
                          }
                          onClick={closeMobileMenu}
                        >
                          Career Roadmap
                        </NavLink>
                        <NavLink
                          to="/tools/visual-content"
                          className={({ isActive }) =>
                            `block px-4 py-3 text-sm font-medium rounded-lg transition-colors duration-200 ${
                              isActive
                                ? "bg-primary/10 text-primary border-l-4 border-primary"
                                : "text-gray-900 hover:bg-primary-50 hover:text-primary"
                            }`
                          }
                          onClick={closeMobileMenu}
                        >
                          Visual Content
                        </NavLink>
                        <NavLink
                          to="/tools/resume-analysis"
                          className={({ isActive }) =>
                            `block px-4 py-3 text-sm font-medium rounded-lg transition-colors duration-200 ${
                              isActive
                                ? "bg-primary/10 text-primary border-l-4 border-primary"
                                : "text-gray-900 hover:bg-primary-50 hover:text-primary"
                            }`
                          }
                          onClick={closeMobileMenu}
                        >
                          Resume Analyzer
                        </NavLink>
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <NavLink
                      to="/"
                      end
                      className={({ isActive }) =>
                        `block px-4 py-3 text-base font-medium rounded-lg transition-colors duration-200 ${
                          isActive
                            ? "bg-primary/10 text-primary border-l-4 border-primary"
                            : "text-gray-900 hover:bg-primary-50 hover:text-primary"
                        }`
                      }
                      onClick={closeMobileMenu}
                    >
                      Home
                    </NavLink>
                    <div className="pt-4 border-t border-gray-200 space-y-3">
                      <NavLink
                        to="/auth/login"
                        className={({ isActive }) =>
                          `block px-4 py-3 text-base font-medium rounded-lg transition-colors duration-200 ${
                            isActive
                              ? "bg-primary/10 text-primary border-l-4 border-primary"
                              : "text-gray-900 hover:bg-primary-50 hover:text-primary"
                          }`
                        }
                        onClick={closeMobileMenu}
                      >
                        Login
                      </NavLink>
                      <Link
                        to="/auth/signup"
                        className="block px-4 py-3 text-base font-medium bg-gradient-to-r from-primary to-primary-600 text-white rounded-lg hover:from-primary-600 hover:to-primary-700 transition-colors duration-200 text-center"
                        onClick={closeMobileMenu}
                      >
                        Sign Up
                      </Link>
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Sign Out Button (for authenticated users) */}
            {user && (
              <div className="p-6 border-t border-gray-200">
                <Button
                  variant="outline"
                  className="w-full justify-center"
                  onClick={handleSignOut}
                >
                  <LogOut className="h-4 w-4 mr-2" />
                  Sign Out
                </Button>
              </div>
            )}
          </div>
        </div>
      </nav>
    </>
  );
}
