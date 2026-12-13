import { useRef, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  Bookmark,
  Camera,
  Check,
  ChevronRight,
  Clock,
  Film,
  Grid3X3,
  Heart,
  LogIn,
  Megaphone,
  Menu,
  MessageCircle,
  MoreVertical,
  Play,
  Plus,
  Share2,
  ShieldCheck,
  Sparkles,
  Trash2,
  Trophy,
  UserPlus,
  Wallet,
  X,
} from 'lucide-react';
import type { AppConfig, UserProfile, VideoPost } from '../types';

interface ProfileViewProps {
  profileUser: UserProfile;
  currentUser: UserProfile | null;
  isOwnProfile: boolean;
  videos: VideoPost[];
  config: AppConfig;
  unreadNotificationsCount: number;
  onBack: () => void;
  onOpenLogin: () => void;
  onOpenEditProfile: () => void;
  onQuickAvatarFile: (file: File) => Promise<void>;
  onOpenUpload: () => void;
  onOpenAdminPanel: () => void;
  onOpenNotifications: () => void;
  onOpenCreatorAccount: () => void;
  onOpenFollowersList: (mode: 'followers' | 'following') => void;
  onToggleFollow: (targetUserId: string) => void;
  onMessageCreator: (creatorId: string) => void;
  onSelectVideo: (videoId: string) => void;
  onPromoteVideo: (videoId: string) => void;
  onDeleteVideo: (videoId: string) => void;
  onShareProfile: () => void;
}

export function ProfileView({
  profileUser,
  currentUser,
  isOwnProfile,
  videos,
  config,
  unreadNotificationsCount,
  onBack,
  onOpenLogin,
  onOpenEditProfile,
  onQuickAvatarFile,
  onOpenUpload,
  onOpenAdminPanel,
  onOpenNotifications,
  onOpenCreatorAccount,
  onOpenFollowersList,
  onToggleFollow,
  onMessageCreator,
  onSelectVideo,
  onPromoteVideo,
  onDeleteVideo,
  onShareProfile,
}: ProfileViewProps) {
  const [subTab, setSubTab] = useState<'posts' | 'promoted' | 'liked' | 'saved'>('posts');
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeVideoMenuId, setActiveVideoMenuId] = useState<string | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  const isFollowing = currentUser ? currentUser.following.includes(profileUser.id) : false;
  const isLoggedInOwn = isOwnProfile && Boolean(currentUser);

  const userPosts = isLoggedInOwn || !isOwnProfile
    ? videos.filter((v) => v.creatorId === profileUser.id)
    : [];
  const userPromoted = userPosts.filter((v) => v.promotionStatus !== 'none');
  const userLiked = isLoggedInOwn || !isOwnProfile
    ? videos.filter((v) => v.likes.includes(profileUser.id))
    : [];
  const userSaved = isLoggedInOwn || !isOwnProfile
    ? videos.filter((v) => profileUser.savedVideos.includes(v.id))
    : [];

  const displayedGrid =
    subTab === 'posts'
      ? userPosts
      : subTab === 'promoted'
      ? userPromoted
      : subTab === 'liked'
      ? userLiked
      : userSaved;

  return (
    <div className="min-h-[calc(100dvh-64px)] lg:min-h-screen w-full max-w-2xl mx-auto pb-24 lg:pb-10 bg-[#0A0A0C]">
      {/* Top Bar matching screenshots 3, 7, 8 */}
      <header className="sticky top-0 z-30 bg-[#0A0A0C]/95 backdrop-blur-md border-b border-white/5 px-4 h-14 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back"
            className="w-9 h-9 rounded-full flex items-center justify-center text-zinc-300 hover:bg-white/5"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          {config.features.enablePromotions && (
            <button
              type="button"
              onClick={() => setSubTab('promoted')}
              aria-label="Promoted videos"
              className="w-9 h-9 rounded-full flex items-center justify-center text-amber-400 hover:bg-amber-400/10"
            >
              <Megaphone className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          {!currentUser ? (
            <button
              type="button"
              onClick={onOpenLogin}
              className="px-4 py-1.5 rounded-full bg-amber-400 hover:bg-amber-300 text-black font-bold text-xs flex items-center gap-1.5"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>LOGIN</span>
            </button>
          ) : (
            config.features.enableCreatorWallet && (
              <button
                type="button"
                onClick={onOpenCreatorAccount}
                className="px-3 py-1 rounded-full bg-amber-400/10 border border-amber-400/40 text-amber-400 font-bold text-xs flex items-center gap-1.5 tabular-nums"
              >
                <Wallet className="w-3.5 h-3.5" />
                <span>₹{profileUser.walletBalance}</span>
              </button>
            )
          )}
        </div>

        <div className="flex items-center gap-1">
          {config.features.enableNotifications && (
            <button
              type="button"
              onClick={onOpenNotifications}
              aria-label="Notifications"
              className="relative w-9 h-9 rounded-full flex items-center justify-center text-zinc-300 hover:bg-white/5"
            >
              <Bell className="w-4 h-4" />
              {unreadNotificationsCount > 0 && (
                <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-amber-400" />
              )}
            </button>
          )}
          <button
            type="button"
            onClick={onShareProfile}
            aria-label="Share profile"
            className="w-9 h-9 rounded-full flex items-center justify-center text-zinc-300 hover:bg-white/5"
          >
            <Share2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label="Open menu and Admin Panel"
            className="w-9 h-9 rounded-full flex items-center justify-center text-zinc-200 hover:bg-white/5"
          >
            <Menu className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Profile Header */}
      <div className="px-4 pt-5 pb-4 space-y-5">
        <input
          ref={galleryInputRef}
          type="file"
          accept="image/*"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (file) {
              await onQuickAvatarFile(file);
            }
          }}
          className="hidden"
        />

        <div className="flex items-center gap-4">
          <div className="relative shrink-0">
            <div className="w-20 h-20 rounded-full p-0.5 bg-gradient-to-tr from-amber-400 via-yellow-300 to-purple-500">
              {isLoggedInOwn || !isOwnProfile ? (
                profileUser.avatarUrl ? (
                  <img
                    src={profileUser.avatarUrl}
                    alt={profileUser.displayName}
                    referrerPolicy="no-referrer"
                    className="w-full h-full rounded-full object-cover bg-[#121216]"
                  />
                ) : (
                  <div className="w-full h-full rounded-full bg-zinc-900 text-amber-400 font-display font-bold text-2xl flex items-center justify-center">
                    {profileUser.displayName.charAt(0).toUpperCase()}
                  </div>
                )
              ) : (
                <button
                  type="button"
                  onClick={onOpenLogin}
                  aria-label="Login and select photo from gallery"
                  className="w-full h-full rounded-full bg-[#141418] text-zinc-400 flex items-center justify-center hover:text-amber-400 transition-colors"
                >
                  <Camera className="w-6 h-6" />
                </button>
              )}
            </div>
            {isOwnProfile && (
              <button
                type="button"
                onClick={() => {
                  if (!currentUser) {
                    onOpenLogin();
                  } else {
                    galleryInputRef.current?.click();
                  }
                }}
                aria-label="Choose profile photo from gallery"
                className="absolute -bottom-0.5 -right-0.5 w-7 h-7 rounded-full bg-amber-400 text-black border-2 border-[#0A0A0C] flex items-center justify-center"
              >
                <Camera className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {(isLoggedInOwn || !isOwnProfile) && (
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="font-display text-lg font-bold text-white truncate">
                  {profileUser.displayName}
                </h1>
                {config.features.enableVerifiedBadges && profileUser.isVerified && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-400/15 border border-amber-400/30 text-[10px] font-bold text-amber-400">
                    <Sparkles className="w-3 h-3" />
                    {profileUser.tier}
                  </span>
                )}
              </div>
              <div className="text-xs font-medium text-zinc-400">@{profileUser.username}</div>
              {profileUser.creatorIdCode && (
                <div className="inline-flex items-center gap-1.5 text-[11px] font-mono-code font-semibold text-amber-400">
                  <span>ID: {profileUser.creatorIdCode}</span>
                  <span>·</span>
                  <span>
                    {profileUser.creatorStatus === 'approved'
                      ? 'Approved'
                      : profileUser.creatorStatus === 'pending'
                      ? 'Pending Approval'
                      : 'Rejected'}
                  </span>
                </div>
              )}
              {profileUser.bio && (
                <p className="text-xs text-zinc-400 leading-relaxed line-clamp-2">{profileUser.bio}</p>
              )}
            </div>
          )}
        </div>

        {/* Trophies Strip */}
        {(isLoggedInOwn || !isOwnProfile) && profileUser.trophiesCount > 0 && (
          <button
            type="button"
            onClick={onOpenCreatorAccount}
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#141418] border border-white/10 text-xs text-zinc-300 hover:border-amber-400/40"
          >
            <span className="text-amber-400 font-semibold">Trophies</span>
            <Trophy className="w-3.5 h-3.5 text-amber-400" />
            <span className="font-bold text-white tabular-nums">{profileUser.trophiesCount}</span>
            <ChevronRight className="w-3.5 h-3.5 text-zinc-500" />
          </button>
        )}

        {/* 3-Column Stats */}
        <div className="grid grid-cols-3 divide-x divide-white/10 py-2 border-y border-white/10 text-center tabular-nums">
          <button type="button" onClick={() => setSubTab('posts')} className="py-1">
            <div className="font-display text-lg font-bold text-white">{userPosts.length}</div>
            <div className="text-[11px] tracking-wider uppercase text-zinc-400">POSTS</div>
          </button>
          <button
            type="button"
            onClick={() => onOpenFollowersList('followers')}
            className="py-1 hover:bg-white/5 rounded-lg transition-colors"
          >
            <div className="font-display text-lg font-bold text-white">
              {isLoggedInOwn || !isOwnProfile ? profileUser.followers.length : 0}
            </div>
            <div className="text-[11px] tracking-wider uppercase text-zinc-400">FOLLOWERS</div>
          </button>
          <button
            type="button"
            onClick={() => onOpenFollowersList('following')}
            className="py-1 hover:bg-white/5 rounded-lg transition-colors"
          >
            <div className="font-display text-lg font-bold text-white">
              {isLoggedInOwn || !isOwnProfile ? profileUser.following.length : 0}
            </div>
            <div className="text-[11px] tracking-wider uppercase text-zinc-400">FOLLOWING</div>
          </button>
        </div>

        {/* Action Buttons */}
        {isOwnProfile ? (
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={onOpenCreatorAccount}
              className={`h-11 rounded-xl border font-bold text-xs tracking-wider uppercase flex items-center justify-center gap-2 transition-colors ${
                currentUser?.creatorStatus === 'approved'
                  ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-300'
                  : currentUser?.creatorStatus === 'pending'
                  ? 'bg-amber-400/15 border-amber-400/50 text-amber-300'
                  : 'bg-[#141418] hover:bg-[#1B1B21] border-amber-400/35 text-white'
              }`}
            >
              {currentUser?.creatorStatus === 'pending' ? (
                <>
                  <Clock className="w-4 h-4 text-amber-400" />
                  <span>CREATOR PENDING</span>
                </>
              ) : currentUser?.creatorStatus === 'approved' ? (
                <>
                  <Check className="w-4 h-4 text-emerald-400" />
                  <span>CREATOR APPROVED</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 text-amber-400" />
                  <span>CREATOR</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onOpenEditProfile}
              className="h-11 rounded-xl bg-[#141418] hover:bg-[#1B1B21] border border-white/15 text-white font-bold text-xs tracking-wider uppercase flex items-center justify-center transition-colors"
            >
              EDIT PROFILE
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {config.features.enableFollowSystem && (
              <button
                type="button"
                onClick={() => onToggleFollow(profileUser.id)}
                className={`h-11 rounded-xl font-bold text-xs tracking-wider uppercase flex items-center justify-center gap-2 transition-colors ${
                  isFollowing
                    ? 'bg-[#141418] border border-white/20 text-white'
                    : 'bg-amber-400 hover:bg-amber-300 text-black'
                }`}
              >
                {isFollowing ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>FOLLOWING</span>
                  </>
                ) : (
                  <>
                    <UserPlus className="w-4 h-4" />
                    <span>FOLLOW</span>
                  </>
                )}
              </button>
            )}
            {config.features.enableDirectMessages && (
              <button
                type="button"
                onClick={() => onMessageCreator(profileUser.id)}
                className="h-11 rounded-xl bg-[#141418] hover:bg-[#1B1B21] border border-white/15 text-white font-bold text-xs tracking-wider uppercase flex items-center justify-center gap-2"
              >
                <MessageCircle className="w-4 h-4 text-amber-400" />
                <span>MESSAGE</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* 4 Profile Sub-Tabs */}
      <div className="grid grid-cols-4 border-b border-white/10">
        {[
          { id: 'posts' as const, icon: Grid3X3, label: 'Posts' },
          { id: 'promoted' as const, icon: Megaphone, label: 'Promoted' },
          { id: 'liked' as const, icon: Heart, label: 'Liked' },
          { id: 'saved' as const, icon: Bookmark, label: 'Saved' },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              aria-label={tab.label}
              className={`h-12 flex items-center justify-center border-b-2 transition-colors ${
                active ? 'border-amber-400 text-amber-400' : 'border-transparent text-zinc-500 hover:text-zinc-300'
              }`}
            >
              <Icon className="w-5 h-5" />
            </button>
          );
        })}
      </div>

      {/* Video Grid */}
      <div className="p-3">
        {displayedGrid.length === 0 ? (
          <div className="py-12 px-6 text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-[#141418] border border-white/10 flex items-center justify-center mx-auto text-amber-400">
              <Film className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h3 className="font-display text-base font-bold text-white">No Uploads Yet</h3>
              <p className="text-xs text-zinc-400 max-w-xs mx-auto">
                Select videos or photos from your gallery to showcase on your profile grid.
              </p>
            </div>
            {isOwnProfile && config.features.enableVideoUploads && (
              <button
                type="button"
                onClick={onOpenUpload}
                className="px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-black font-bold text-sm inline-flex items-center gap-2 transition-colors"
              >
                <Plus className="w-4 h-4" strokeWidth={2.5} />
                <span>Upload from Gallery</span>
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-1.5">
            {displayedGrid.map((video) => (
              <div
                key={video.id}
                className="relative aspect-[9/14] rounded-xl overflow-hidden bg-zinc-900 border border-white/10 group"
              >
                <button
                  type="button"
                  onClick={() => onSelectVideo(video.id)}
                  className="w-full h-full block"
                >
                  {video.mediaType === 'video' ? (
                    <video
                      src={video.mediaUrl}
                      poster={video.thumbnailUrl}
                      muted
                      playsInline
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <img
                      src={video.thumbnailUrl}
                      alt={video.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/20" />
                  <div className="absolute bottom-2 left-2 flex items-center gap-1 text-[11px] font-bold text-white tabular-nums">
                    <Play className="w-3 h-3 fill-white" />
                    <span>{video.views}</span>
                  </div>
                </button>

                {video.promotionStatus !== 'none' && (
                  <span
                    className={`absolute top-2 left-2 px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${
                      video.promotionStatus === 'approved'
                        ? 'bg-amber-400 text-black'
                        : video.promotionStatus === 'pending'
                        ? 'bg-amber-400/30 text-amber-300 border border-amber-400/50'
                        : 'bg-rose-500/80 text-white'
                    }`}
                  >
                    {video.promotionStatus}
                  </span>
                )}

                {isOwnProfile && (
                  <div className="absolute top-1.5 right-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setActiveVideoMenuId(activeVideoMenuId === video.id ? null : video.id)
                      }
                      aria-label="Video options"
                      className="w-7 h-7 rounded-full bg-black/60 backdrop-blur-sm border border-white/15 flex items-center justify-center text-white"
                    >
                      <MoreVertical className="w-3.5 h-3.5" />
                    </button>

                    {activeVideoMenuId === video.id && (
                      <div className="absolute right-0 mt-1 w-36 rounded-xl bg-[#18181D] border border-white/15 shadow-xl overflow-hidden z-20">
                        {config.features.enablePromotions && video.promotionStatus === 'none' && (
                          <button
                            type="button"
                            onClick={() => {
                              setActiveVideoMenuId(null);
                              onPromoteVideo(video.id);
                            }}
                            className="w-full px-3 py-2 text-left text-xs text-amber-400 hover:bg-white/5 flex items-center gap-2"
                          >
                            <Megaphone className="w-3.5 h-3.5" />
                            <span>Promote</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setActiveVideoMenuId(null);
                            onDeleteVideo(video.id);
                          }}
                          className="w-full px-3 py-2 text-left text-xs text-rose-400 hover:bg-white/5 flex items-center gap-2"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Hamburger Slide-Over Menu Drawer (Admin Panel, Switch Account, Creator Studio) */}
      {menuOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex justify-end">
          <div className="w-72 bg-[#121216] border-l border-white/10 h-full p-5 flex flex-col justify-between">
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <span className="font-display text-base font-bold text-white">
                  {config.appName} Menu
                </span>
                <button
                  type="button"
                  onClick={() => setMenuOpen(false)}
                  aria-label="Close menu"
                  className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center text-zinc-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenAdminPanel();
                  }}
                  className="w-full p-3.5 rounded-xl bg-amber-400/15 border border-amber-400/35 text-amber-400 font-bold text-sm flex items-center justify-between"
                >
                  <span className="flex items-center gap-2.5">
                    <ShieldCheck className="w-4 h-4" />
                    <span>Admin Panel</span>
                  </span>
                  <ChevronRight className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenCreatorAccount();
                  }}
                  className="w-full p-3 rounded-xl bg-white/5 hover:bg-white/10 text-white text-sm font-medium flex items-center justify-between"
                >
                  <span className="flex items-center gap-2.5">
                    <Sparkles className="w-4 h-4 text-amber-400" />
                    <span>Creator Account</span>
                  </span>
                  <ChevronRight className="w-4 h-4 text-zinc-500" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenEditProfile();
                  }}
                  className="w-full p-3 rounded-xl bg-white/5 hover:bg-white/10 text-white text-sm font-medium flex items-center justify-between"
                >
                  <span>Edit Profile</span>
                  <ChevronRight className="w-4 h-4 text-zinc-500" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenLogin();
                  }}
                  className="w-full p-3 rounded-xl bg-white/5 hover:bg-white/10 text-white text-sm font-medium flex items-center justify-between"
                >
                  <span>{currentUser ? 'Switch Account / Login' : 'Sign In'}</span>
                  <LogIn className="w-4 h-4 text-amber-400" />
                </button>
              </div>
            </div>

            <div className="text-xs text-zinc-500 border-t border-white/10 pt-3">
              mixmeda Creator &amp; Admin Platform
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
