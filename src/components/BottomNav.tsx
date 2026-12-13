import { Compass, Home, MessageCircle, Plus, User } from 'lucide-react';

export type ActiveTab = 'home' | 'messages' | 'discover' | 'profile' | 'admin';

interface BottomNavProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  onOpenUpload: () => void;
  unreadMessagesCount: number;
  uploadsEnabled: boolean;
  messagesEnabled: boolean;
}

export function BottomNav({
  activeTab,
  onSelectTab,
  onOpenUpload,
  unreadMessagesCount,
  uploadsEnabled,
  messagesEnabled,
}: BottomNavProps) {
  return (
    <nav
      aria-label="Primary mobile navigation"
      className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#0A0A0C]/95 backdrop-blur-md border-t border-white/10 h-16 px-2 flex items-center justify-around"
    >
      <button
        type="button"
        onClick={() => onSelectTab('home')}
        className="min-h-[44px] min-w-[44px] flex flex-col items-center justify-center gap-1 transition-colors"
        aria-label="Home feed"
      >
        <Home
          className={`w-5 h-5 ${activeTab === 'home' ? 'text-amber-400' : 'text-zinc-400'}`}
          strokeWidth={activeTab === 'home' ? 2.4 : 1.8}
        />
        <span
          className={`w-1 h-1 rounded-full transition-opacity ${
            activeTab === 'home' ? 'bg-amber-400 opacity-100' : 'opacity-0'
          }`}
        />
      </button>

      {messagesEnabled ? (
        <button
          type="button"
          onClick={() => onSelectTab('messages')}
          className="relative min-h-[44px] min-w-[44px] flex flex-col items-center justify-center gap-1 transition-colors"
          aria-label="Messages"
        >
          <MessageCircle
            className={`w-5 h-5 ${activeTab === 'messages' ? 'text-amber-400' : 'text-zinc-400'}`}
            strokeWidth={activeTab === 'messages' ? 2.4 : 1.8}
          />
          {unreadMessagesCount > 0 && (
            <span className="absolute top-1.5 right-2 min-w-[16px] h-4 px-1 rounded-full bg-amber-400 text-black text-[10px] font-bold flex items-center justify-center tabular-nums">
              {unreadMessagesCount}
            </span>
          )}
          <span
            className={`w-1 h-1 rounded-full transition-opacity ${
              activeTab === 'messages' ? 'bg-amber-400 opacity-100' : 'opacity-0'
            }`}
          />
        </button>
      ) : (
        <div className="min-w-[44px]" />
      )}

      <button
        type="button"
        onClick={onOpenUpload}
        disabled={!uploadsEnabled}
        aria-label="Upload video"
        className={`w-11 h-9 rounded-xl flex items-center justify-center shadow-lg transition-transform active:scale-95 ${
          uploadsEnabled
            ? 'bg-amber-400 text-black hover:bg-amber-300 shadow-amber-400/20'
            : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
        }`}
      >
        <Plus className="w-5 h-5" strokeWidth={2.7} />
      </button>

      <button
        type="button"
        onClick={() => onSelectTab('discover')}
        className="min-h-[44px] min-w-[44px] flex flex-col items-center justify-center gap-1 transition-colors"
        aria-label="Discover and topics"
      >
        <Compass
          className={`w-5 h-5 ${activeTab === 'discover' ? 'text-amber-400' : 'text-zinc-400'}`}
          strokeWidth={activeTab === 'discover' ? 2.4 : 1.8}
        />
        <span
          className={`w-1 h-1 rounded-full transition-opacity ${
            activeTab === 'discover' ? 'bg-amber-400 opacity-100' : 'opacity-0'
          }`}
        />
      </button>

      <button
        type="button"
        onClick={() => onSelectTab('profile')}
        className="min-h-[44px] min-w-[44px] flex flex-col items-center justify-center gap-1 transition-colors"
        aria-label="Profile"
      >
        <User
          className={`w-5 h-5 ${
            activeTab === 'profile' || activeTab === 'admin' ? 'text-amber-400' : 'text-zinc-400'
          }`}
          strokeWidth={activeTab === 'profile' || activeTab === 'admin' ? 2.4 : 1.8}
        />
        <span
          className={`w-1 h-1 rounded-full transition-opacity ${
            activeTab === 'profile' || activeTab === 'admin' ? 'bg-amber-400 opacity-100' : 'opacity-0'
          }`}
        />
      </button>
    </nav>
  );
}
