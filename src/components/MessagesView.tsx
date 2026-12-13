import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  Lock,
  MessageCircle,
  Search,
  Send,
  UserPlus,
} from 'lucide-react';
import type { AppConfig, DirectMessage, UserProfile } from '../types';

interface MessagesViewProps {
  currentUser: UserProfile | null;
  users: UserProfile[];
  messages: DirectMessage[];
  config: AppConfig;
  initialPartnerId?: string | null;
  unreadNotificationsCount: number;
  onOpenLogin: () => void;
  onEnsureActor: () => Promise<UserProfile | null>;
  onOpenNotifications: () => void;
  onSelectCreator: (creator: UserProfile) => void;
  onMarkThreadRead: (partnerId: string) => void;
  onSendMessage: (receiverId: string, text: string) => Promise<void>;
}

export function MessagesView({
  currentUser,
  users,
  messages,
  config,
  initialPartnerId,
  unreadNotificationsCount,
  onOpenLogin,
  onEnsureActor,
  onOpenNotifications,
  onSelectCreator,
  onMarkThreadRead,
  onSendMessage,
}: MessagesViewProps) {
  const [selectedPartnerId, setSelectedPartnerId] = useState<string | null>(
    initialPartnerId || null
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState('');
  const [initializingGuest, setInitializingGuest] = useState(false);
  const threadEndRef = useRef<HTMLDivElement | null>(null);

  // Sync whenever user clicks "Message" from another creator's profile or reel
  useEffect(() => {
    if (initialPartnerId) {
      setSelectedPartnerId(initialPartnerId);
    }
  }, [initialPartnerId]);

  // Auto-open guest creator inbox if login is NOT required to interact
  useEffect(() => {
    if (!currentUser && !config.features.requireLoginToInteract && !initializingGuest) {
      setInitializingGuest(true);
      onEnsureActor().finally(() => setInitializingGuest(false));
    }
  }, [currentUser, config.features.requireLoginToInteract, initializingGuest, onEnsureActor]);

  const otherUsers = useMemo(() => {
    if (!currentUser) return [];
    const q = searchQuery.trim().toLowerCase();
    const list = users.filter((u) => u.id !== currentUser.id);
    if (!q) {
      // Sort partners with recent conversations first
      return [...list].sort((a, b) => {
        const lastA = messages
          .filter(
            (m) =>
              (m.senderId === currentUser.id && m.receiverId === a.id) ||
              (m.senderId === a.id && m.receiverId === currentUser.id)
          )
          .pop();
        const lastB = messages
          .filter(
            (m) =>
              (m.senderId === currentUser.id && m.receiverId === b.id) ||
              (m.senderId === b.id && m.receiverId === currentUser.id)
          )
          .pop();
        const timeA = lastA ? new Date(lastA.createdAt).getTime() : 0;
        const timeB = lastB ? new Date(lastB.createdAt).getTime() : 0;
        return timeB - timeA;
      });
    }
    return list.filter(
      (u) =>
        u.displayName.toLowerCase().includes(q) ||
        u.username.toLowerCase().includes(q)
    );
  }, [currentUser, users, messages, searchQuery]);

  const activePartner = useMemo(() => {
    if (!selectedPartnerId || !currentUser) return null;
    return users.find((u) => u.id === selectedPartnerId && u.id !== currentUser.id) || null;
  }, [selectedPartnerId, users, currentUser]);

  const threadMessages = useMemo(() => {
    if (!currentUser || !activePartner) return [];
    return messages.filter(
      (m) =>
        (m.senderId === currentUser.id && m.receiverId === activePartner.id) ||
        (m.senderId === activePartner.id && m.receiverId === currentUser.id)
    );
  }, [currentUser, activePartner, messages]);

  // Mark incoming messages as read when opening a chat thread
  useEffect(() => {
    if (!currentUser || !activePartner) return;
    const hasUnread = messages.some(
      (m) => m.receiverId === currentUser.id && m.senderId === activePartner.id && !m.read
    );
    if (hasUnread) {
      onMarkThreadRead(activePartner.id);
    }
  }, [currentUser, activePartner, messages, onMarkThreadRead]);

  // Scroll to bottom when messages arrive or thread changes
  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [threadMessages.length, activePartner?.id]);

  if (!currentUser) {
    return (
      <div className="relative min-h-[calc(100dvh-64px)] lg:min-h-screen w-full max-w-3xl mx-auto flex items-center justify-center px-6">
        {config.features.enableNotifications && (
          <button
            type="button"
            onClick={onOpenNotifications}
            aria-label="Notifications"
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-[#121216] border border-white/10 flex items-center justify-center text-zinc-300"
          >
            <Bell className="w-4 h-4" />
            {unreadNotificationsCount > 0 && (
              <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-amber-400" />
            )}
          </button>
        )}

        <div className="w-full max-w-[310px] rounded-2xl bg-[#121216] border border-white/10 p-6 text-center space-y-4">
          <div className="w-12 h-12 rounded-xl bg-amber-400/10 border border-amber-400/25 flex items-center justify-center mx-auto text-amber-400">
            <Lock className="w-5 h-5" />
          </div>
          <div className="space-y-1.5">
            <h2 className="font-display text-lg font-bold text-white">
              {initializingGuest ? 'Opening Messenger...' : 'Sign in for Messages'}
            </h2>
            <p className="text-xs text-zinc-400 leading-relaxed">
              {initializingGuest
                ? 'Setting up your inbox...'
                : 'Sign in to view your conversations and send direct messages to creators.'}
            </p>
          </div>
          {!initializingGuest && (
            <button
              type="button"
              onClick={onOpenLogin}
              className="w-full py-2.5 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-black font-bold text-sm flex items-center justify-center gap-2 transition-colors"
            >
              <UserPlus className="w-4 h-4" />
              <span>Sign in to Account</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePartner || !draft.trim() || sending) return;
    setSendError('');
    setSending(true);
    try {
      await onSendMessage(activePartner.id, draft.trim());
      setDraft('');
    } catch (err) {
      setSendError(err instanceof Error ? err.message : 'Failed to send message.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="h-[calc(100dvh-64px)] lg:h-[calc(100dvh-32px)] w-full max-w-4xl mx-auto lg:my-4 bg-[#0A0A0C] lg:rounded-3xl lg:border lg:border-white/10 flex flex-col md:flex-row overflow-hidden">
      {/* Conversations List */}
      <div
        className={`${
          activePartner ? 'hidden md:flex' : 'flex'
        } flex-col w-full md:w-80 border-r border-white/10 bg-[#0D0D10] h-full`}
      >
        <div className="p-4 border-b border-white/10 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
                MESSENGER
              </div>
              <h1 className="font-display text-lg font-bold text-white">Direct Messages</h1>
            </div>
            <div className="flex items-center gap-2">
              {currentUser.id.startsWith('user_guest_') && (
                <button
                  type="button"
                  onClick={onOpenLogin}
                  className="px-2.5 py-1 rounded-full bg-amber-400/15 border border-amber-400/40 text-amber-400 text-[11px] font-bold hover:bg-amber-400/25"
                >
                  Login
                </button>
              )}
              {config.features.enableNotifications && (
                <button
                  type="button"
                  onClick={onOpenNotifications}
                  aria-label="Notifications"
                  className="relative w-9 h-9 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-zinc-300"
                >
                  <Bell className="w-4 h-4" />
                  {unreadNotificationsCount > 0 && (
                    <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-amber-400" />
                  )}
                </button>
              )}
            </div>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search creators..."
              className="w-full h-9 pl-8 pr-3 rounded-xl bg-[#16161B] border border-white/10 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-amber-400/60"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-white/5">
          {otherUsers.length === 0 ? (
            <div className="p-6 text-center text-xs text-zinc-500 space-y-2">
              <MessageCircle className="w-8 h-8 text-amber-400/40 mx-auto" />
              <div className="font-semibold text-zinc-300">No matching creators yet</div>
              <p>Creators and members you can message will appear here.</p>
            </div>
          ) : (
            otherUsers.map((partner) => {
              const partnerMsgs = messages.filter(
                (m) =>
                  (m.senderId === currentUser.id && m.receiverId === partner.id) ||
                  (m.senderId === partner.id && m.receiverId === currentUser.id)
              );
              const unreadCount = partnerMsgs.filter(
                (m) => m.receiverId === currentUser.id && !m.read
              ).length;
              const lastMsg = partnerMsgs[partnerMsgs.length - 1];
              const isFollowing = currentUser.following.includes(partner.id);
              const selected = partner.id === activePartner?.id;

              return (
                <button
                  key={partner.id}
                  type="button"
                  onClick={() => setSelectedPartnerId(partner.id)}
                  className={`w-full p-3.5 flex items-center gap-3 text-left transition-colors ${
                    selected ? 'bg-amber-400/10' : 'hover:bg-white/5'
                  }`}
                >
                  {partner.avatarUrl ? (
                    <img
                      src={partner.avatarUrl}
                      alt={partner.displayName}
                      referrerPolicy="no-referrer"
                      className="w-11 h-11 rounded-full object-cover border border-amber-400/40 shrink-0"
                    />
                  ) : (
                    <div className="w-11 h-11 rounded-full bg-purple-700 text-white font-bold text-sm flex items-center justify-center shrink-0">
                      {partner.displayName.charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-white truncate">
                        {partner.displayName}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {unreadCount > 0 && (
                          <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-amber-400 text-black text-[10px] font-bold flex items-center justify-center tabular-nums">
                            {unreadCount}
                          </span>
                        )}
                        {isFollowing && (
                          <span className="text-[10px] font-semibold text-amber-400">
                            Following
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="text-xs text-zinc-400 truncate mt-0.5">
                      {lastMsg ? lastMsg.text : `@${partner.username} · Tap to chat`}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Chat Thread */}
      <div
        className={`${
          activePartner ? 'flex' : 'hidden md:flex'
        } flex-1 flex-col h-full bg-[#0A0A0C]`}
      >
        {activePartner ? (
          <>
            <div className="p-3.5 border-b border-white/10 flex items-center gap-3 bg-[#101014]">
              <button
                type="button"
                onClick={() => setSelectedPartnerId(null)}
                aria-label="Back to inbox"
                className="md:hidden w-9 h-9 rounded-full bg-white/5 flex items-center justify-center text-white shrink-0"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onSelectCreator(activePartner)}
                className="flex items-center gap-3 min-w-0 text-left hover:opacity-90"
              >
                {activePartner.avatarUrl ? (
                  <img
                    src={activePartner.avatarUrl}
                    alt={activePartner.displayName}
                    referrerPolicy="no-referrer"
                    className="w-9 h-9 rounded-full object-cover border border-amber-400/40 shrink-0"
                  />
                ) : (
                  <div className="w-9 h-9 rounded-full bg-purple-700 text-white font-bold text-sm flex items-center justify-center shrink-0">
                    {activePartner.displayName.charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="text-sm font-bold text-white truncate">
                    {activePartner.displayName}
                  </div>
                  <div className="text-xs text-zinc-400 truncate">@{activePartner.username}</div>
                </div>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {threadMessages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center text-zinc-500 space-y-2">
                  <MessageCircle className="w-8 h-8 text-amber-400/60" />
                  <p className="text-xs">
                    Say hello to <span className="text-white">@{activePartner.username}</span>
                  </p>
                </div>
              ) : (
                threadMessages.map((msg) => {
                  const isMine = msg.senderId === currentUser.id;
                  return (
                    <div
                      key={msg.id}
                      className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-[78%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                          isMine
                            ? 'bg-amber-400 text-black font-medium rounded-br-sm'
                            : 'bg-[#18181D] text-white border border-white/10 rounded-bl-sm'
                        }`}
                      >
                        {msg.text}
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={threadEndRef} />
            </div>

            {sendError && (
              <div className="px-4 py-1.5 text-xs text-rose-400 bg-rose-500/10 border-t border-rose-500/20">
                {sendError}
              </div>
            )}

            <form
              onSubmit={handleSend}
              className="p-3 border-t border-white/10 bg-[#101014] flex items-center gap-2"
            >
              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={`Message @${activePartner.username}...`}
                className="flex-1 h-10 px-4 rounded-full bg-[#0A0A0C] border border-white/10 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-amber-400"
              />
              <button
                type="submit"
                disabled={!draft.trim() || sending}
                aria-label="Send message"
                className="w-10 h-10 rounded-full bg-amber-400 hover:bg-amber-300 text-black flex items-center justify-center disabled:opacity-40 transition-colors shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-center p-6 space-y-2 text-zinc-500">
            <MessageCircle className="w-10 h-10 text-amber-400/50" />
            <div className="text-sm font-semibold text-white">Select a Creator</div>
            <p className="text-xs max-w-xs">
              Choose any creator from your inbox to start a direct conversation.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
