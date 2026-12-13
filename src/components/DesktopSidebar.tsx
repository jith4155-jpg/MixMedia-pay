import {
  Compass,
  Home,
  MessageCircle,
  Plus,
  ShieldCheck,
  User,
  LogIn,
} from 'lucide-react';
import type { AppConfig, UserProfile } from '../types';
import type { ActiveTab } from './BottomNav';

interface DesktopSidebarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  onOpenUpload: () => void;
  onOpenLogin: () => void;
  currentUser: UserProfile | null;
  config: AppConfig;
  unreadMessagesCount: number;
}

export function DesktopSidebar({
  activeTab,
  onSelectTab,
  onOpenUpload,
  onOpenLogin,
  currentUser,
  config,
  unreadMessagesCount,
}: DesktopSidebarProps) {
  const navItems: Array<{
    id: ActiveTab;
    label: string;
    icon: typeof Home;
    badge?: number;
    visible: boolean;
  }> = [
    { id: 'home', label: 'For You Feed', icon: Home, visible: true },
    { id: 'discover', label: 'Discover & Topics', icon: Compass, visible: true },
    {
      id: 'messages',
      label: 'Messages',
      icon: MessageCircle,
      badge: unreadMessagesCount,
      visible: config.features.enableDirectMessages,
    },
    { id: 'profile', label: 'Creator Profile', icon: User, visible: true },
    { id: 'admin', label: 'Admin Panel', icon: ShieldCheck, visible: true },
  ];

  return (
    <aside className="hidden lg:flex flex-col w-64 shrink-0 border-r border-white/10 bg-[#0D0D10] h-screen sticky top-0 p-5 justify-between">
      <div className="space-y-6">
        <button
          type="button"
          onClick={() => onSelectTab('home')}
          className="flex items-center gap-3 w-full text-left group"
        >
          <img
            src="/src/assets/images/mixmeda_logo_1797172504094.jpg"
            alt="mixmeda logo"
            referrerPolicy="no-referrer"
            className="w-10 h-10 rounded-xl object-cover border border-amber-400/30"
          />
          <div>
            <div className="font-display text-xl font-extrabold tracking-tight text-white">
              {config.appName}
            </div>
            <div className="text-xs text-zinc-400 truncate max-w-[160px]">{config.tagline}</div>
          </div>
        </button>

        <nav aria-label="Desktop navigation" className="space-y-1.5">
          {navItems
            .filter((item) => item.visible)
            .map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-amber-400/15 text-amber-400 border border-amber-400/25'
                      : 'text-zinc-300 hover:bg-white/5 hover:text-white border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </span>
                  {item.badge && item.badge > 0 ? (
                    <span className="px-1.5 py-0.5 text-[11px] font-bold rounded-full bg-amber-400 text-black tabular-nums">
                      {item.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
        </nav>

        <button
          type="button"
          onClick={onOpenUpload}
          disabled={!config.features.enableVideoUploads}
          className="w-full py-3 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-black font-bold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <Plus className="w-4 h-4" strokeWidth={2.5} />
          <span>Upload Video</span>
        </button>
      </div>

      <div className="pt-4 border-t border-white/10">
        {currentUser ? (
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => onSelectTab('profile')}
              className="flex items-center gap-2.5 min-w-0 text-left hover:opacity-90"
            >
              {currentUser.avatarUrl ? (
                <img
                  src={currentUser.avatarUrl}
                  alt={currentUser.displayName}
                  referrerPolicy="no-referrer"
                  className="w-9 h-9 rounded-full object-cover border border-amber-400/50 shrink-0"
                />
              ) : (
                <div className="w-9 h-9 rounded-full bg-zinc-800 border border-amber-400/50 flex items-center justify-center text-sm font-bold text-amber-400 shrink-0">
                  {currentUser.displayName.charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <div className="text-sm font-semibold text-white truncate">
                  @{currentUser.username}
                </div>
                <div className="text-xs text-zinc-400 truncate">{currentUser.displayName}</div>
              </div>
            </button>
            <button
              type="button"
              onClick={onOpenLogin}
              className="text-xs px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-zinc-300 shrink-0"
            >
              Switch
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onOpenLogin}
            className="w-full py-2.5 px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-sm font-semibold text-white flex items-center justify-center gap-2"
          >
            <LogIn className="w-4 h-4 text-amber-400" />
            <span>Sign In / Switch</span>
          </button>
        )}
      </div>
    </aside>
  );
}
