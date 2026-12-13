import { useCallback, useEffect, useRef, useState } from 'react';
import { AdminPanelView } from './components/AdminPanelView';
import { BottomNav, type ActiveTab } from './components/BottomNav';
import { DesktopSidebar } from './components/DesktopSidebar';
import { DiscoverView } from './components/DiscoverView';
import { MessagesView } from './components/MessagesView';
import {
  CommentsSheet,
  CreatorAccountModal,
  EditProfileModal,
  FollowersModal,
  LoginModal,
  NotificationsSheet,
  ShareModal,
  UploadModal,
  copyTextReliable,
} from './components/Modals';
import { ProfileView } from './components/ProfileView';
import { ReelFeedView } from './components/ReelFeedView';
import { api } from './services/api';
import {
  checkFirebaseGoogleRedirect,
  hasValidFirebaseFields,
  initDynamicFirebase,
} from './services/firebaseDynamic';
import type {
  AppConfig,
  AppNotification,
  CreatorSeries,
  DirectMessage,
  UserProfile,
  VideoPost,
} from './types';

const USER_STORAGE_KEY = 'mixmeda_active_user_id';

const GUEST_PREVIEW_USER: UserProfile = {
  id: 'guest_preview',
  username: 'creator_2302',
  displayName: 'Creator',
  bio: 'Short-Film & Reel Creator',
  avatarUrl: '',
  role: 'creator',
  tier: 'Creator',
  isVerified: false,
  followers: [],
  following: [],
  savedVideos: [],
  walletBalance: 0,
  trophiesCount: 0,
  subscriptionStatus: 'none',
  createdAt: new Date().toISOString(),
};

const isSecretAdminRoute = (): boolean => {
  if (typeof window === 'undefined') return false;
  const pathMatch = /\/123\/?$/i.test(window.location.pathname);
  const queryMatch =
    window.location.search === '?123' || new URLSearchParams(window.location.search).has('123');
  const hashMatch = /^#\/?123\/?$/i.test(window.location.hash);
  return pathMatch || queryMatch || hashMatch;
};

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>(() =>
    isSecretAdminRoute() ? 'admin' : 'home'
  );
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [videos, setVideos] = useState<VideoPost[]>([]);
  const [series, setSeries] = useState<CreatorSeries[]>([]);
  const [messages, setMessages] = useState<DirectMessage[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [config, setConfig] = useState<AppConfig | null>(null);
  const [loading, setLoading] = useState(true);

  const [currentUserId, setCurrentUserId] = useState<string | null>(() => {
    try {
      return localStorage.getItem(USER_STORAGE_KEY);
    } catch {
      return null;
    }
  });

  const [inspectedUserId, setInspectedUserId] = useState<string | null>(null);
  const [focusedVideoId, setFocusedVideoId] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    return new URLSearchParams(window.location.search).get('reel');
  });
  const [initialChatPartnerId, setInitialChatPartnerId] = useState<string | null>(null);

  // Modals state
  const [uploadOpen, setUploadOpen] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const [editProfileOpen, setEditProfileOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [creatorAccountOpen, setCreatorAccountOpen] = useState(false);
  const [commentsVideoId, setCommentsVideoId] = useState<string | null>(null);
  const [shareVideoId, setShareVideoId] = useState<string | null>(null);
  const [followersModalMode, setFollowersModalMode] = useState<'followers' | 'following' | null>(
    null
  );
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3000);
  }, []);

  const loadBootstrap = useCallback(async () => {
    try {
      const data = await api.bootstrap();
      setUsers(data.users);
      setVideos(data.videos);
      setSeries(data.series);
      setMessages(data.messages);
      setNotifications(data.notifications);
      setConfig(data.config);

      if (data.config.firebase.enabled && hasValidFirebaseFields(data.config.firebase)) {
        initDynamicFirebase(data.config.firebase)
          .then(async (res) => {
            if (!res.ok) return;
            const redirectUser = await checkFirebaseGoogleRedirect();
            if (redirectUser) {
              const { user } = await api.authUser({
                mode: 'google',
                email: redirectUser.email,
                displayName: redirectUser.displayName,
                avatarUrl: redirectUser.avatarUrl,
                provider: 'Google (Firebase)',
              });
              setUsers((prev) =>
                prev.some((u) => u.id === user.id)
                  ? prev.map((u) => (u.id === user.id ? user : u))
                  : [...prev, user]
              );
              setCurrentUserId(user.id);
              try {
                localStorage.setItem(USER_STORAGE_KEY, user.id);
              } catch {
                // ignore storage errors
              }
            }
          })
          .catch(() => {});
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load mixmeda');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadBootstrap();

    let source: EventSource | null = null;
    let syncTimeout: ReturnType<typeof setTimeout> | null = null;

    const connectLive = () => {
      source = new EventSource('/api/live');
      source.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data) as { type?: string };
          if (msg.type === 'sync') {
            if (syncTimeout) clearTimeout(syncTimeout);
            syncTimeout = setTimeout(() => {
              loadBootstrap();
            }, 180);
          }
        } catch {
          // ignore malformed SSE frames
        }
      };
      source.onerror = () => {
        source?.close();
        setTimeout(connectLive, 4000);
      };
    };

    connectLive();

    return () => {
      if (syncTimeout) clearTimeout(syncTimeout);
      source?.close();
    };
  }, [loadBootstrap]);

  useEffect(() => {
    const syncAdminRoute = () => {
      if (isSecretAdminRoute()) {
        setActiveTab('admin');
      }
    };
    window.addEventListener('popstate', syncAdminRoute);
    window.addEventListener('hashchange', syncAdminRoute);
    return () => {
      window.removeEventListener('popstate', syncAdminRoute);
      window.removeEventListener('hashchange', syncAdminRoute);
    };
  }, []);

  const currentUser = users.find((u) => u.id === currentUserId) || null;

  const setAuthenticatedUser = (user: UserProfile) => {
    setUsers((prev) => {
      const exists = prev.some((u) => u.id === user.id);
      return exists ? prev.map((u) => (u.id === user.id ? user : u)) : [...prev, user];
    });
    setCurrentUserId(user.id);
    try {
      localStorage.setItem(USER_STORAGE_KEY, user.id);
    } catch {
      // ignore storage errors
    }
  };

  const pendingGuestRef = useRef<Promise<UserProfile | null> | null>(null);

  const ensureActorUser = useCallback(
    async (forUpload = false): Promise<UserProfile | null> => {
      if (currentUser) return currentUser;
      if (!config) return null;

      if (
        (forUpload && config.features.requireLoginToPost) ||
        (!forUpload && config.features.requireLoginToInteract)
      ) {
        setLoginOpen(true);
        showToast('Please sign in to continue.');
        return null;
      }

      if (pendingGuestRef.current) {
        return pendingGuestRef.current;
      }

      const promise = api
        .authUser({ mode: 'guest' })
        .then(({ user }) => {
          setAuthenticatedUser(user);
          return user;
        })
        .finally(() => {
          pendingGuestRef.current = null;
        });

      pendingGuestRef.current = promise;
      return promise;
    },
    [currentUser, config, showToast]
  );

  const handleOpenUpload = async () => {
    if (!config?.features.enableVideoUploads) {
      showToast('Uploads are currently paused by Admin.');
      return;
    }
    const actor = await ensureActorUser(true);
    if (actor) {
      setUploadOpen(true);
    }
  };

  const handleToggleLike = async (videoId: string) => {
    try {
      const actor = await ensureActorUser(false);
      if (!actor) return;

      // Instant optimistic heart toggle
      setVideos((prev) =>
        prev.map((v) => {
          if (v.id !== videoId) return v;
          const already = v.likes.includes(actor.id);
          return {
            ...v,
            likes: already ? v.likes.filter((id) => id !== actor.id) : [...v.likes, actor.id],
          };
        })
      );

      const { video } = await api.toggleLike(videoId, actor.id);
      setVideos((prev) => prev.map((v) => (v.id === video.id ? video : v)));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not update like');
      loadBootstrap();
    }
  };

  const handleAddComment = async (videoId: string, text: string) => {
    try {
      const actor = await ensureActorUser(false);
      if (!actor) return;
      const { video } = await api.addComment(videoId, actor.id, text);
      setVideos((prev) => prev.map((v) => (v.id === video.id ? video : v)));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not post comment');
    }
  };

  const handleShareVideo = async (video: VideoPost) => {
    setShareVideoId(video.id);
    try {
      const { video: updated } = await api.recordShare(video.id);
      setVideos((prev) => prev.map((v) => (v.id === updated.id ? updated : v)));
    } catch {
      // Keep share sheet open even if counter call fails
    }
  };

  const handleDownloadVideo = async (video: VideoPost) => {
    try {
      const { video: updated } = await api.recordDownload(video.id);
      setVideos((prev) => prev.map((v) => (v.id === updated.id ? updated : v)));
    } catch {
      // continue to download even if metric call fails
    }
    const a = document.createElement('a');
    a.href = `/api/videos/${video.id}/file`;
    a.download = `${video.title.replace(/[^a-z0-9]/gi, '_') || 'mixmeda_video'}_720p.${
      video.mediaType === 'video' ? 'mp4' : 'jpg'
    }`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    showToast(video.mediaType === 'video' ? 'Downloading 720p MP4...' : 'Downloading photo...');
  };

  const handlePromoteVideo = async (videoId: string) => {
    try {
      const { video } = await api.requestPromote(videoId);
      setVideos((prev) => prev.map((v) => (v.id === video.id ? video : v)));
      showToast('Promotion submitted for Admin approval!');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Promotion failed');
    }
  };

  const handleToggleSave = async (videoId: string) => {
    try {
      const actor = await ensureActorUser(false);
      if (!actor) return;
      const { user } = await api.toggleSaveVideo(videoId, actor.id);
      setUsers((prev) => prev.map((u) => (u.id === user.id ? user : u)));
      showToast(
        user.savedVideos.includes(videoId) ? 'Saved to your bookmarks!' : 'Removed from saved.'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not update bookmark');
    }
  };

  const handleToggleFollow = async (targetUserId: string) => {
    try {
      const actor = await ensureActorUser(false);
      if (!actor) return;
      if (actor.id === targetUserId) return;
      const { targetUser, followerUser, following } = await api.toggleFollow(targetUserId, actor.id);
      setUsers((prev) =>
        prev.map((u) =>
          u.id === targetUser.id ? targetUser : u.id === followerUser.id ? followerUser : u
        )
      );
      showToast(
        following ? `Following @${targetUser.username}` : `Unfollowed @${targetUser.username}`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Follow action failed');
    }
  };

  const handleRecordView = useCallback(
    async (videoId: string) => {
      try {
        const { video, user } = await api.recordView(videoId, currentUserId || undefined);
        setVideos((prev) => prev.map((v) => (v.id === video.id ? video : v)));
        if (user) {
          setUsers((prev) => prev.map((u) => (u.id === user.id ? user : u)));
        }
      } catch {
        // ignore view telemetry errors
      }
    },
    [currentUserId]
  );

  const handleSendMessage = async (receiverId: string, text: string) => {
    const actor = await ensureActorUser(false);
    if (!actor) return;
    const { message } = await api.sendMessage(actor.id, receiverId, text);
    setMessages((prev) => [...prev, message]);
  };

  const handleMarkThreadRead = useCallback(
    async (partnerId: string) => {
      if (!currentUserId) return;
      setMessages((prev) =>
        prev.map((m) =>
          m.receiverId === currentUserId && m.senderId === partnerId && !m.read
            ? { ...m, read: true }
            : m
        )
      );
      try {
        await api.markMessagesRead(currentUserId, partnerId);
      } catch {
        // ignore read sync error
      }
    },
    [currentUserId]
  );

  const handleDeleteVideo = async (videoId: string) => {
    await api.deleteVideo(videoId);
    setVideos((prev) => prev.filter((v) => v.id !== videoId));
    showToast('Video removed from profile.');
  };

  const handleQuickAvatarFile = async (file: File) => {
    if (!currentUser) {
      setLoginOpen(true);
      return;
    }
    const uploaded = await api.uploadMedia(file);
    const { user: updated } = await api.updateProfile(currentUser.id, {
      avatarUrl: uploaded.url,
    });
    setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
    showToast('Profile photo updated from gallery!');
  };

  if (loading || !config) {
    return (
      <div className="min-h-screen bg-[#0A0A0C] flex flex-col items-center justify-center gap-3">
        <img
          src="/src/assets/images/mixmeda_logo_1797172504094.jpg"
          alt="mixmeda"
          referrerPolicy="no-referrer"
          className="w-16 h-16 rounded-2xl object-cover border border-amber-400/40"
        />
        <div className="font-display text-lg font-bold text-white tracking-tight">mixmeda</div>
      </div>
    );
  }

  // Maintenance mode gate for non-admin views
  if (config.features.maintenanceMode && activeTab !== 'admin') {
    return (
      <div className="min-h-screen bg-[#0A0A0C] flex items-center justify-center p-6">
        <div className="max-w-sm w-full rounded-3xl bg-[#121216] border border-white/10 p-6 text-center space-y-4">
          <img
            src="/src/assets/images/mixmeda_logo_1797172504094.jpg"
            alt="mixmeda"
            referrerPolicy="no-referrer"
            className="w-14 h-14 rounded-2xl mx-auto object-cover border border-amber-400/30"
          />
          <h1 className="font-display text-xl font-bold text-white">
            {config.appName} Under Maintenance
          </h1>
          <p className="text-xs text-zinc-400">
            We are upgrading our video servers and creator tools. Please check back shortly.
          </p>
        </div>
      </div>
    );
  }

  const unreadNotificationsCount = currentUser
    ? notifications.filter((n) => n.userId === currentUser.id && !n.read).length
    : notifications.filter((n) => !n.read).length;

  const unreadMessagesCount = currentUser
    ? messages.filter((m) => m.receiverId === currentUser.id && !m.read).length
    : 0;

  const profileTarget =
    (inspectedUserId ? users.find((u) => u.id === inspectedUserId) : null) ||
    currentUser ||
    GUEST_PREVIEW_USER;

  const activeCommentsVideo = videos.find((v) => v.id === commentsVideoId) || null;
  const activeShareVideo = videos.find((v) => v.id === shareVideoId) || null;

  return (
    <div className="min-h-screen bg-[#0A0A0C] text-white flex">
      {activeTab !== 'admin' && (
        <DesktopSidebar
          activeTab={activeTab}
          onSelectTab={(tab) => {
            if (tab === 'profile') setInspectedUserId(null);
            setActiveTab(tab);
          }}
          onOpenUpload={handleOpenUpload}
          onOpenLogin={() => setLoginOpen(true)}
          currentUser={currentUser}
          config={config}
          unreadMessagesCount={unreadMessagesCount}
        />
      )}

      <main className="flex-1 min-w-0 lg:py-4">
        {activeTab === 'home' && (
          <ReelFeedView
            videos={videos}
            users={users}
            currentUser={currentUser}
            config={config}
            initialVideoId={focusedVideoId}
            unreadNotificationsCount={unreadNotificationsCount}
            onOpenDiscover={() => setActiveTab('discover')}
            onOpenNotifications={() => setNotificationsOpen(true)}
            onOpenUpload={handleOpenUpload}
            onOpenComments={(video) => setCommentsVideoId(video.id)}
            onOpenCreatorProfile={(creator) => {
              setInspectedUserId(creator.id);
              setActiveTab('profile');
            }}
            onMessageCreator={(creatorId) => {
              setInitialChatPartnerId(creatorId);
              setActiveTab('messages');
            }}
            onToggleLike={handleToggleLike}
            onQuickComment={handleAddComment}
            onShareVideo={handleShareVideo}
            onDownloadVideo={handleDownloadVideo}
            onPromoteVideo={handlePromoteVideo}
            onToggleSave={handleToggleSave}
            onToggleFollow={handleToggleFollow}
            onRecordView={handleRecordView}
          />
        )}

        {activeTab === 'discover' && (
          <DiscoverView
            videos={videos}
            users={users}
            currentUser={currentUser}
            config={config}
            unreadNotificationsCount={unreadNotificationsCount}
            onOpenNotifications={() => setNotificationsOpen(true)}
            onSelectVideo={(videoId) => {
              setFocusedVideoId(videoId);
              setActiveTab('home');
            }}
            onSelectCreator={(creator) => {
              setInspectedUserId(creator.id);
              setActiveTab('profile');
            }}
            onToggleFollow={handleToggleFollow}
            onRefresh={loadBootstrap}
          />
        )}

        {activeTab === 'messages' && (
          <MessagesView
            currentUser={currentUser}
            users={users}
            messages={messages}
            config={config}
            initialPartnerId={initialChatPartnerId}
            unreadNotificationsCount={unreadNotificationsCount}
            onOpenLogin={() => setLoginOpen(true)}
            onEnsureActor={() => ensureActorUser(false)}
            onOpenNotifications={() => setNotificationsOpen(true)}
            onSelectCreator={(creator) => {
              setInspectedUserId(creator.id);
              setActiveTab('profile');
            }}
            onMarkThreadRead={handleMarkThreadRead}
            onSendMessage={handleSendMessage}
          />
        )}

        {activeTab === 'profile' && (
          <ProfileView
            profileUser={profileTarget}
            currentUser={currentUser}
            isOwnProfile={
              !inspectedUserId || (Boolean(currentUser) && inspectedUserId === currentUser?.id)
            }
            videos={videos}
            config={config}
            unreadNotificationsCount={unreadNotificationsCount}
            onBack={() => {
              setInspectedUserId(null);
              setActiveTab('home');
            }}
            onOpenLogin={() => setLoginOpen(true)}
            onOpenEditProfile={() => {
              if (!currentUser) {
                setLoginOpen(true);
              } else {
                setEditProfileOpen(true);
              }
            }}
            onQuickAvatarFile={handleQuickAvatarFile}
            onOpenUpload={handleOpenUpload}
            onOpenNotifications={() => setNotificationsOpen(true)}
            onOpenCreatorAccount={() => setCreatorAccountOpen(true)}
            onOpenFollowersList={(mode) => setFollowersModalMode(mode)}
            onToggleFollow={handleToggleFollow}
            onMessageCreator={(creatorId) => {
              setInitialChatPartnerId(creatorId);
              setActiveTab('messages');
            }}
            onSelectVideo={(videoId) => {
              setFocusedVideoId(videoId);
              setActiveTab('home');
            }}
            onPromoteVideo={handlePromoteVideo}
            onDeleteVideo={handleDeleteVideo}
            onShareProfile={async () => {
              const url = `${window.location.origin}/?u=${profileTarget.username}`;
              const copied = await copyTextReliable(url);
              showToast(
                copied
                  ? `Profile @${profileTarget.username} link copied!`
                  : `Profile @${profileTarget.username}`
              );
            }}
          />
        )}

        {activeTab === 'admin' && (
          <AdminPanelView
            onBack={() => {
              if (typeof window !== 'undefined' && isSecretAdminRoute()) {
                window.history.replaceState({}, '', '/');
              }
              setActiveTab('home');
            }}
            onConfigUpdated={(next) => setConfig(next)}
            onDataChanged={loadBootstrap}
          />
        )}
      </main>

      {activeTab !== 'admin' && (
        <BottomNav
          activeTab={activeTab}
          onSelectTab={(tab) => {
            if (tab === 'profile') setInspectedUserId(null);
            setActiveTab(tab);
          }}
          onOpenUpload={handleOpenUpload}
          unreadMessagesCount={unreadMessagesCount}
          uploadsEnabled={config.features.enableVideoUploads}
          messagesEnabled={config.features.enableDirectMessages}
        />
      )}

      {/* Modals & Sheets */}
      {currentUser && (
        <UploadModal
          isOpen={uploadOpen}
          onClose={() => setUploadOpen(false)}
          currentUser={currentUser}
          series={series}
          config={config}
          users={users}
          onPublished={(newVideo) => {
            setVideos((prev) => [newVideo, ...prev]);
            setFocusedVideoId(newVideo.id);
            setActiveTab('home');
            showToast('Published to mixmeda!');
          }}
        />
      )}

      <LoginModal
        isOpen={loginOpen}
        onClose={() => setLoginOpen(false)}
        config={config}
        users={users}
        onAuthenticated={(user) => {
          setAuthenticatedUser(user);
          showToast(`Signed in as @${user.username}`);
        }}
      />

      {currentUser && (
        <EditProfileModal
          isOpen={editProfileOpen}
          onClose={() => setEditProfileOpen(false)}
          user={currentUser}
          onSave={(updated) => {
            setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
            showToast('Profile updated!');
          }}
        />
      )}

      <CommentsSheet
        video={activeCommentsVideo}
        onClose={() => setCommentsVideoId(null)}
        onAddComment={handleAddComment}
      />

      <ShareModal
        video={activeShareVideo}
        onClose={() => setShareVideoId(null)}
        onCopySuccess={() => showToast('Reel link copied to clipboard!')}
        onDownload={handleDownloadVideo}
      />

      <FollowersModal
        mode={followersModalMode}
        profileUser={profileTarget}
        currentUser={currentUser}
        users={users}
        onClose={() => setFollowersModalMode(null)}
        onToggleFollow={handleToggleFollow}
        onSelectUser={(u) => {
          setInspectedUserId(u.id);
          setActiveTab('profile');
        }}
      />

      <NotificationsSheet
        isOpen={notificationsOpen}
        onClose={() => setNotificationsOpen(false)}
        notifications={
          currentUser
            ? notifications.filter((n) => n.userId === currentUser.id)
            : notifications
        }
        onMarkAllRead={async () => {
          const { notifications: updated } = await api.markNotificationsRead(
            currentUser?.id || ''
          );
          setNotifications(updated);
        }}
      />

      <CreatorAccountModal
        isOpen={creatorAccountOpen}
        onClose={() => setCreatorAccountOpen(false)}
        user={currentUser}
        videos={videos}
        series={series}
        config={config}
        onOpenLogin={() => setLoginOpen(true)}
        onOpenUpload={handleOpenUpload}
        onCreatorUpdated={(updated) => {
          setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
          showToast(
            updated.creatorIdCode
              ? `Creator application submitted! ID: ${updated.creatorIdCode}`
              : 'Creator application submitted!'
          );
        }}
        onCreateSeries={(created) => {
          setSeries((prev) => [created, ...prev]);
          showToast(`Series "${created.title}" created!`);
        }}
      />

      {/* Toast Feedback */}
      {toast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[60] px-4 py-2.5 rounded-full bg-amber-400 text-black font-bold text-xs shadow-xl whitespace-nowrap">
          {toast}
        </div>
      )}
    </div>
  );
}
