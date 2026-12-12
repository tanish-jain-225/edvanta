
import { Link, useLocation } from 'react-router-dom'
import { cn } from '../../lib/utils'
import {
  LayoutDashboard,
  MessageSquare,
  Brain,
  Mic,
  MapPin,
  Video,
  FileText
} from 'lucide-react'

const navigation = [
  { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { name: 'Doubt Solving', href: '/tools/doubt-solving', icon: MessageSquare },
  { name: 'Quizzes', href: '/tools/quizzes', icon: Brain },
  { name: 'Voice Tutor', href: '/tools/conversational-tutor', icon: Mic },
  { name: 'Career Roadmap', href: '/tools/roadmap', icon: MapPin },
  { name: 'Visual Content', href: '/tools/visual-content', icon: Video },
  { name: 'Resume Analyzer', href: '/tools/resume-analysis', icon: FileText },
]

export function Sidebar({ className }) {
  const location = useLocation()

  return (
    <aside className={cn("hidden md:block w-64 bg-white border-r border-gray-200 min-h-dvh shadow-sm pt-16 fixed left-0 top-0 z-10", className)}>
      <div className="p-4 md:p-6 overflow-y-auto h-[calc(100dvh-4rem)]">
        <p id="sidebar-tools-heading" className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-4 md:mb-5">
          Learning Tools
        </p>
        <nav aria-labelledby="sidebar-tools-heading" className="space-y-1">
          {navigation.map((item) => {
            const isActive = location.pathname === item.href
            return (
              <Link
                key={item.name}
                to={item.href}
                aria-current={isActive ? 'page' : undefined}
                className={cn(
                  "group flex items-center px-3 py-2.5 text-sm font-medium rounded-lg transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                  isActive
                    ? "bg-primary/10 text-primary-700 border-l-4 border-primary"
                    : "text-gray-700 hover:bg-primary/5 hover:text-primary-700"
                )}
              >
                <item.icon className={cn(
                  "h-5 w-5 mr-3 flex-shrink-0 transition-colors duration-200",
                  isActive ? "text-primary-600" : "text-gray-500 group-hover:text-primary-600"
                )} aria-hidden="true" />
                <span className="truncate">{item.name}</span>
                {item.badge && (
                  <span className="ml-auto inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-blue-100 text-blue-800">
                    {item.badge}
                  </span>
                )}
              </Link>
            )
          })}
        </nav>
      </div>
    </aside>
  )
}