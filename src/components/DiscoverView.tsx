import { useState } from 'react';
import {
  Bell,
  Check,
  Eye,
  Heart,
  Play,
  RefreshCw,
  Search,
  Share2,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import type { AppConfig, UserProfile, VideoPost } from '../types';

interface DiscoverViewProps {
  videos: VideoPost[];
  users: UserProfile[];
  currentUser: UserProfile | null;
  config: AppConfig;
  unreadNotificationsCount: number;
  onOpenNotifications: () => void;
  onSelectVideo: (videoId: string) => void;
  onSelectCreator: (creator: UserProfile) => void;
  onToggleFollow: (targetUserId: string) => void;
  onRefresh: () => Promise<void>;
}

export function DiscoverView({
  videos,
  users,
  currentUser,
  config,
  unreadNotificationsCount,
  onOpenNotifications,
  onSelectVideo,
  onSelectCreator,
  onToggleFollow,
  onRefresh,
}: DiscoverViewProps) {
  const [searchInput, setSearchInput] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [refreshing, setRefreshing] = useState(false);

  const query = (appliedQuery || searchInput).trim().toLowerCase();

  const filteredVideos = videos.filter((video) => {
    const creator = users.find((u) => u.id === video.creatorId);
    const matchesCategory = selectedCategory === 'All' || video.category === selectedCategory;
    const matchesQuery =
      !query ||
      video.title.toLowerCase().includes(query) ||
      video.caption.toLowerCase().includes(query) ||
      video.category.toLowerCase().includes(query) ||
      video.language.toLowerCase().includes(query) ||
      creator?.username.toLowerCase().includes(query) ||
      creator?.displayName.toLowerCase().includes(query);
    return matchesCategory && matchesQuery;
  });

  const matchingCreators = users.filter((u) => {
    if (currentUser && u.id === currentUser.id) return false;
    if (u.id === 'user_admin' && videos.length === 0 && users.length <= 1 && !query) return false;
    if (!query) return true;
    return (
      u.username.toLowerCase().includes(query) ||
      u.displayName.toLowerCase().includes(query) ||
      u.bio.toLowerCase().includes(query)
    );
  });

  const promotedVideos = videos.filter((v) => v.promotionStatus === 'approved');

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div className="min-h-[calc(100dvh-64px)] lg:min-h-screen w-full max-w-5xl mx-auto px-4 pt-4 pb-24 lg:pb-10 space-y-6">
      {/* Top Notification Row */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 lg:hidden">
          <img
            src="/src/assets/images/mixmeda_logo_1797172504094.jpg"
            alt="mixmeda"
            referrerPolicy="no-referrer"
            className="w-7 h-7 rounded-lg object-cover border border-amber-400/30"
          />
          <span className="font-display font-bold text-base text-white">{config.appName}</span>
        </div>
        <div className="hidden lg:block text-sm text-zinc-400">
          Explore creators, regional topics &amp; promoted reels
        </div>
        {config.features.enableNotifications && (
          <button
            type="button"
            onClick={onOpenNotifications}
            aria-label="Notifications"
            className="relative w-10 h-10 rounded-full bg-[#121216] border border-white/10 flex items-center justify-center text-zinc-300 hover:text-white"
          >
            <Bell className="w-4 h-4" />
            {unreadNotificationsCount > 0 && (
              <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-amber-400" />
            )}
          </button>
        )}
      </div>

      {/* Discover & Topics Card */}
      <section className="rounded-2xl bg-[#121216] border border-white/10 p-4 sm:p-5 space-y-4">
        <div>
          <div className="text-[11px] font-bold tracking-wider uppercase text-amber-400">
            DISCOVER &amp; TOPICS
          </div>
          <h1 className="font-display text-lg sm:text-xl font-bold text-white mt-0.5">
            Recommended For You
          </h1>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            setAppliedQuery(searchInput);
          }}
          className="flex items-center gap-2"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => {
                setSearchInput(e.target.value);
                setAppliedQuery(e.target.value);
              }}
              placeholder="Search comedy, music, travel, tech, creators..."
              className="w-full h-11 pl-10 pr-3 rounded-xl bg-[#0A0A0C] border border-white/10 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-amber-400/60"
            />
          </div>
          <button
            type="submit"
            className="h-11 px-5 rounded-xl bg-amber-400 hover:bg-amber-300 text-black font-bold text-sm transition-colors shrink-0"
          >
            Search
          </button>
        </form>

        {/* Category Filter Pills */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {config.categories.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition-colors border ${
                  active
                    ? 'bg-amber-400 text-black border-amber-400'
                    : 'bg-[#18181D] text-zinc-300 border-white/10 hover:border-white/25'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {/* Matching Creators Strip */}
        {config.features.enableFollowSystem && matchingCreators.length > 0 && (
          <div className="pt-1 space-y-2.5">
            <div className="text-xs font-semibold text-zinc-400">Creators</div>
            <div className="flex items-center gap-3 overflow-x-auto no-scrollbar pb-1">
              {matchingCreators.map((creator) => {
                const isFollowing = currentUser ? currentUser.following.includes(creator.id) : false;
                return (
                  <div
                    key={creator.id}
                    className="w-44 shrink-0 rounded-xl bg-[#0A0A0C] border border-white/10 p-3 flex flex-col justify-between gap-3"
                  >
                    <button
                      type="button"
                      onClick={() => onSelectCreator(creator)}
                      className="flex items-center gap-2.5 text-left"
                    >
                      {creator.avatarUrl ? (
                        <img
                          src={creator.avatarUrl}
                          alt={creator.displayName}
                          referrerPolicy="no-referrer"
                          className="w-10 h-10 rounded-full object-cover border border-amber-400/50 shrink-0"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-purple-700 text-white font-bold text-sm flex items-center justify-center shrink-0">
                          {creator.displayName.charAt(0).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white truncate">
                          {creator.displayName}
                        </div>
                        <div className="text-[11px] text-zinc-400 truncate">
                          @{creator.username}
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => onToggleFollow(creator.id)}
                      className={`w-full py-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                        isFollowing
                          ? 'bg-white/10 text-zinc-200 border border-white/15'
                          : 'bg-amber-400 text-black hover:bg-amber-300'
                      }`}
                    >
                      {isFollowing ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Following</span>
                        </>
                      ) : (
                        <>
                          <UserPlus className="w-3.5 h-3.5" />
                          <span>Follow</span>
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Video Results Grid */}
        {filteredVideos.length === 0 ? (
          <div className="py-8 text-center text-xs text-zinc-500">
            No matching videos found for this search or category yet.
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 pt-1">
            {filteredVideos.map((video) => {
              const creator = users.find((u) => u.id === video.creatorId);
              return (
                <button
                  key={video.id}
                  type="button"
                  onClick={() => onSelectVideo(video.id)}
                  className="group relative aspect-[9/14] rounded-xl overflow-hidden bg-zinc-900 border border-white/10 text-left"
                >
                  {video.mediaType === 'video' ? (
                    <video
                      src={video.mediaUrl}
                      poster={video.thumbnailUrl}
                      muted
                      playsInline
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <img
                      src={video.thumbnailUrl}
                      alt={video.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent" />
                  <div className="absolute top-2 left-2 text-[10px] font-semibold text-amber-300 bg-black/60 backdrop-blur-sm px-2 py-0.5 rounded-md truncate max-w-[85%]">
                    {video.category.split('&')[0].trim()}
                  </div>
                  <div className="absolute bottom-2.5 left-2.5 right-2.5 space-y-1">
                    <div className="text-xs font-bold text-white line-clamp-1">{video.title}</div>
                    <div className="flex items-center justify-between text-[11px] text-zinc-300 tabular-nums">
                      <span className="truncate">@{creator?.username || 'creator'}</span>
                      <span className="flex items-center gap-1 shrink-0">
                        <Play className="w-3 h-3 fill-white" />
                        {video.views}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Creator Studio — Promoted Videos */}
      {config.features.enablePromotions && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-[11px] font-bold tracking-wider uppercase text-amber-400">
                CREATOR STUDIO
              </div>
              <h2 className="font-display text-lg sm:text-xl font-bold text-white">
                Promoted Videos
              </h2>
            </div>
            <button
              type="button"
              onClick={handleRefresh}
              className="px-3.5 py-2 rounded-xl bg-[#121216] border border-white/10 text-xs font-semibold text-zinc-300 hover:text-white flex items-center gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>

          {promotedVideos.length === 0 ? (
            <div className="rounded-2xl bg-[#121216] border border-white/10 p-8 text-center space-y-3">
              <div className="w-11 h-11 rounded-xl bg-amber-400/10 border border-amber-400/25 flex items-center justify-center mx-auto text-amber-400">
                <Sparkles className="w-5 h-5" />
              </div>
              <div className="space-y-1 max-w-sm mx-auto">
                <h3 className="font-display text-base font-bold text-white">
                  No Promoted Videos Yet
                </h3>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Once a video promotion is approved in the Admin Panel, your promoted video and
                  its live post-approval Views, Likes, and Shares starting from 0 will appear here.
                </p>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {promotedVideos.map((video) => {
                const creator = users.find((u) => u.id === video.creatorId);
                return (
                  <div
                    key={video.id}
                    className="rounded-2xl bg-[#121216] border border-amber-400/25 p-3.5 flex gap-3.5 items-center"
                  >
                    <button
                      type="button"
                      onClick={() => onSelectVideo(video.id)}
                      className="relative w-20 aspect-[9/14] rounded-xl overflow-hidden bg-black shrink-0 border border-white/10"
                    >
                      <img
                        src={video.thumbnailUrl}
                        alt={video.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-black/25 flex items-center justify-center">
                        <Play className="w-5 h-5 text-white fill-white" />
                      </div>
                    </button>
                    <div className="flex-1 min-w-0 space-y-2">
                      <div>
                        <div className="text-[11px] font-bold text-amber-400 uppercase tracking-wide">
                          Admin Approved Boost
                        </div>
                        <button
                          type="button"
                          onClick={() => onSelectVideo(video.id)}
                          className="text-sm font-bold text-white truncate block w-full text-left hover:text-amber-300"
                        >
                          {video.title}
                        </button>
                        <div className="text-xs text-zinc-400 truncate">
                          @{creator?.username || 'creator'} · {video.language}
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2 pt-1 border-t border-white/10 text-center tabular-nums">
                        <div>
                          <div className="text-xs font-bold text-white flex items-center justify-center gap-1">
                            <Eye className="w-3 h-3 text-amber-400" />
                            {video.promotedViews}
                          </div>
                          <div className="text-[10px] text-zinc-500">Views</div>
                        </div>
                        <div>
                          <div className="text-xs font-bold text-white flex items-center justify-center gap-1">
                            <Heart className="w-3 h-3 text-rose-400" />
                            {video.promotedLikes}
                          </div>
                          <div className="text-[10px] text-zinc-500">Likes</div>
                        </div>
                        <div>
                          <div className="text-xs font-bold text-white flex items-center justify-center gap-1">
                            <Share2 className="w-3 h-3 text-sky-400" />
                            {video.promotedShares}
                          </div>
                          <div className="text-[10px] text-zinc-500">Shares</div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
