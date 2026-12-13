import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  Globe,
  Heart,
  Megaphone,
  MessageCircle,
  Play,
  Plus,
  Search,
  Send,
  Share2,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { AppConfig, UserProfile, VideoPost } from '../types';

const AFFINITY_STORAGE_KEY = 'mixmeda_category_affinity_v1';

interface ReelFeedViewProps {
  videos: VideoPost[];
  users: UserProfile[];
  currentUser: UserProfile | null;
  config: AppConfig;
  initialVideoId?: string | null;
  unreadNotificationsCount: number;
  onOpenDiscover: () => void;
  onOpenNotifications: () => void;
  onOpenUpload: () => void;
  onOpenComments: (video: VideoPost) => void;
  onOpenCreatorProfile: (creator: UserProfile) => void;
  onToggleLike: (videoId: string) => void;
  onQuickComment: (videoId: string, text: string) => Promise<void>;
  onShareVideo: (video: VideoPost) => void;
  onDownloadVideo: (video: VideoPost) => void;
  onPromoteVideo: (videoId: string) => void;
  onToggleSave: (videoId: string) => void;
  onToggleFollow: (targetUserId: string) => void;
  onRecordView: (videoId: string) => void;
}

export function ReelFeedView({
  videos,
  users,
  currentUser,
  config,
  initialVideoId,
  unreadNotificationsCount,
  onOpenDiscover,
  onOpenNotifications,
  onOpenUpload,
  onOpenComments,
  onOpenCreatorProfile,
  onToggleLike,
  onQuickComment,
  onShareVideo,
  onDownloadVideo,
  onPromoteVideo,
  onToggleSave,
  onToggleFollow,
  onRecordView,
}: ReelFeedViewProps) {
  const [feedMode, setFeedMode] = useState<'forYou' | 'following'>('forYou');
  const [muted, setMuted] = useState(true);
  const [pausedMap, setPausedMap] = useState<Record<string, boolean>>({});
  const [heartBurstId, setHeartBurstId] = useState<string | null>(null);
  const [quickCommentMap, setQuickCommentMap] = useState<Record<string, string>>({});
  const [submittingCommentId, setSubmittingCommentId] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [swipeDeltaX, setSwipeDeltaX] = useState(0);

  const [sessionAffinity, setSessionAffinity] = useState<Record<string, number>>(() => {
    try {
      const raw = localStorage.getItem(AFFINITY_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as Record<string, number>) : {};
    } catch {
      return {};
    }
  });

  // Snapshot affinity on mount / feedMode switch so active reel never jumps unexpectedly mid-watch,
  // while newly-scored interest immediately shapes upcoming refreshes and next sessions.
  const [rankingAffinitySnapshot, setRankingAffinitySnapshot] = useState<Record<string, number>>(() => ({
    ...(currentUser?.categoryAffinity || {}),
    ...sessionAffinity,
  }));

  const containerRef = useRef<HTMLDivElement | null>(null);
  const viewedSet = useRef<Set<string>>(new Set());
  const touchStartRef = useRef<{ x: number; y: number; time: number } | null>(null);
  const heartTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (heartTimerRef.current) clearTimeout(heartTimerRef.current);
    };
  }, []);

  // Refresh ranking affinity snapshot when user logs in/switches or changes feedMode
  useEffect(() => {
    setRankingAffinitySnapshot({
      ...(currentUser?.categoryAffinity || {}),
      ...sessionAffinity,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser?.id, feedMode]);

  const bumpAffinity = useCallback((category: string, weight: number) => {
    if (!category) return;
    setSessionAffinity((prev) => {
      const next = { ...prev, [category]: (prev[category] || 0) + weight };
      try {
        localStorage.setItem(AFFINITY_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  }, []);

  // Build ordered feed:
  // 1) Promoted approved videos FIRST (up to config.maxPromotedFeedSlots, default 15, sorted by promotionOrder 1..15)
  // 2) Remaining videos ranked by user's Category Affinity (e.g. Comedy watched -> Comedy first) + engagement + recency
  const displayedVideos = useMemo(() => {
    const baseList =
      feedMode === 'following' && currentUser
        ? videos.filter(
            (v) => currentUser.following.includes(v.creatorId) || v.creatorId === currentUser.id
          )
        : videos;

    if (feedMode === 'following') {
      return baseList;
    }

    const maxPromotedSlots = Math.max(1, config.maxPromotedFeedSlots ?? 15);
    const approvedPromoted = baseList
      .filter((v) => v.promotionStatus === 'approved')
      .sort((a, b) => {
        const orderDiff = (a.promotionOrder ?? 999) - (b.promotionOrder ?? 999);
        if (orderDiff !== 0) return orderDiff;
        return new Date(b.approvedAt || b.createdAt).getTime() - new Date(a.approvedAt || a.createdAt).getTime();
      })
      .slice(0, maxPromotedSlots);

    const promotedIdSet = new Set(approvedPromoted.map((v) => v.id));

    const combinedAffinity: Record<string, number> = {
      ...(currentUser?.categoryAffinity || {}),
      ...rankingAffinitySnapshot,
    };

    const remaining = baseList
      .filter((v) => !promotedIdSet.has(v.id))
      .sort((a, b) => {
        const affA = combinedAffinity[a.category] || 0;
        const affB = combinedAffinity[b.category] || 0;
        if (affA !== affB) return affB - affA;

        const scoreA = a.likes.length * 3 + a.comments.length * 2 + a.views * 0.1;
        const scoreB = b.likes.length * 3 + b.comments.length * 2 + b.views * 0.1;
        if (scoreA !== scoreB) return scoreB - scoreA;

        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });

    return [...approvedPromoted, ...remaining];
  }, [videos, feedMode, currentUser, config.maxPromotedFeedSlots, rankingAffinitySnapshot]);

  const userById = useMemo(() => {
    const map = new Map<string, UserProfile>();
    for (const u of users) {
      map.set(u.id, u);
    }
    return map;
  }, [users]);

  const goToIndex = useCallback(
    (nextIndex: number) => {
      if (displayedVideos.length === 0) return;
      const clamped = Math.max(0, Math.min(displayedVideos.length - 1, nextIndex));
      const targetVideo = displayedVideos[clamped];
      if (!targetVideo) return;
      setActiveIndex(clamped);
      const el = document.getElementById(`reel-slide-${targetVideo.id}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' });
      }
    },
    [displayedVideos]
  );

  // Keyboard navigation (Up/Down/Left/Right) when not typing in an input
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
        e.preventDefault();
        goToIndex(activeIndex + 1);
      } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
        e.preventDefault();
        goToIndex(activeIndex - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeIndex, goToIndex]);

  useEffect(() => {
    if (!initialVideoId || !containerRef.current) return;
    const idx = displayedVideos.findIndex((v) => v.id === initialVideoId);
    if (idx !== -1) {
      setActiveIndex(idx);
    }
    const el = document.getElementById(`reel-slide-${initialVideoId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'instant' as ScrollBehavior });
    }
  }, [initialVideoId, displayedVideos]);

  const handleSlideVisible = useCallback(
    (video: VideoPost, idx: number) => {
      setActiveIndex(idx);
      if (!viewedSet.current.has(video.id)) {
        viewedSet.current.add(video.id);
        bumpAffinity(video.category, 1);
        onRecordView(video.id);
      }
    },
    [bumpAffinity, onRecordView]
  );

  const handleTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    if (!t) return;
    touchStartRef.current = { x: t.clientX, y: t.clientY, time: Date.now() };
    setSwipeDeltaX(0);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!touchStartRef.current || !e.touches[0]) return;
    const dx = e.touches[0].clientX - touchStartRef.current.x;
    const dy = e.touches[0].clientY - touchStartRef.current.y;
    if (Math.abs(dx) > Math.abs(dy) * 1.2 && Math.abs(dx) > 12) {
      setSwipeDeltaX(Math.max(-60, Math.min(60, dx * 0.35)));
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    setSwipeDeltaX(0);
    if (!start || !e.changedTouches[0]) return;
    const dx = e.changedTouches[0].clientX - start.x;
    const dy = e.changedTouches[0].clientY - start.y;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.25) {
      if (dx < 0) {
        goToIndex(activeIndex + 1);
      } else {
        goToIndex(activeIndex - 1);
      }
    }
  };

  const handleSendQuickComment = async (video: VideoPost) => {
    const text = (quickCommentMap[video.id] || '').trim();
    if (!text) return;
    setSubmittingCommentId(video.id);
    try {
      bumpAffinity(video.category, 2);
      await onQuickComment(video.id, text);
      setQuickCommentMap((prev) => ({ ...prev, [video.id]: '' }));
    } finally {
      setSubmittingCommentId(null);
    }
  };

  if (displayedVideos.length === 0) {
    return (
      <div className="relative h-[calc(100dvh-64px)] lg:h-[calc(100dvh-32px)] w-full max-w-[430px] mx-auto bg-[#0A0A0C] flex flex-col items-center justify-center px-6 lg:rounded-3xl lg:border lg:border-white/10 overflow-hidden">
        {/* Top bar */}
        <div className="absolute top-4 left-4 right-4 flex items-center justify-between z-20">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setFeedMode('forYou')}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                feedMode === 'forYou'
                  ? 'bg-amber-400 text-black'
                  : 'bg-black/50 text-zinc-300 border border-white/10'
              }`}
            >
              For You
            </button>
            {config.features.enableFollowSystem && (
              <button
                type="button"
                onClick={() => setFeedMode('following')}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                  feedMode === 'following'
                    ? 'bg-amber-400 text-black'
                    : 'bg-black/50 text-zinc-300 border border-white/10'
                }`}
              >
                Following
              </button>
            )}
          </div>
          {config.features.enableNotifications && (
            <button
              type="button"
              onClick={onOpenNotifications}
              aria-label="Notifications"
              className="relative w-10 h-10 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-zinc-300 hover:text-white"
            >
              <Bell className="w-4 h-4" />
              {unreadNotificationsCount > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-amber-400" />
              )}
            </button>
          )}
        </div>

        <div className="w-full max-w-[290px] rounded-2xl bg-[#121216] border border-white/10 p-6 text-center space-y-4">
          <img
            src="/src/assets/images/mixmeda_logo_1797172504094.jpg"
            alt="mixmeda"
            referrerPolicy="no-referrer"
            className="w-14 h-14 rounded-2xl mx-auto object-cover border border-amber-400/30"
          />
          <div className="space-y-1">
            <h2 className="font-display text-lg font-bold text-white">
              {feedMode === 'following' ? 'No following reels yet' : 'No videos yet'}
            </h2>
            <p className="text-xs text-zinc-400">
              {feedMode === 'following'
                ? 'Follow creators in Discover or For You to see their reels here.'
                : "Click '+' to upload your first short video."}
            </p>
          </div>
          {feedMode === 'following' ? (
            <button
              type="button"
              onClick={() => setFeedMode('forYou')}
              className="w-full py-2.5 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-black font-bold text-sm transition-colors"
            >
              Explore For You Feed
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenUpload}
              className="w-full py-2.5 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-black font-bold text-sm transition-colors"
            >
              Upload Your First Video
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      className="relative h-[calc(100dvh-64px)] lg:h-[calc(100dvh-32px)] w-full max-w-[430px] mx-auto bg-black lg:rounded-3xl lg:border lg:border-white/15 shadow-2xl overflow-hidden group"
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      {/* Left/Right Desktop & Quick Swipe Controls */}
      {activeIndex > 0 && (
        <button
          type="button"
          onClick={() => goToIndex(activeIndex - 1)}
          aria-label="Previous reel"
          className="hidden sm:flex absolute left-2 top-1/2 -translate-y-1/2 z-30 w-8 h-8 rounded-full bg-black/45 border border-white/15 items-center justify-center text-white opacity-0 group-hover:opacity-100 transition-opacity hover:bg-black/75"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
      )}
      {activeIndex < displayedVideos.length - 1 && (
        <button
          type="button"
          onClick={() => goToIndex(activeIndex + 1)}
          aria-label="Next reel"
          className="hidden sm:flex absolute right-14 top-1/2 -translate-y-1/2 z-30 w-8 h-8 rounded-full bg-black/45 border border-white/15 items-center justify-center text-white opacity-0 group-hover:opacity-100 transition-opacity hover:bg-black/75"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      )}

      <div
        ref={containerRef}
        style={
          swipeDeltaX !== 0
            ? { transform: `translateX(${swipeDeltaX}px)`, transition: 'transform 60ms linear' }
            : { transform: 'translateX(0px)', transition: 'transform 180ms ease-out' }
        }
        className="h-full w-full overflow-y-scroll snap-y-mandatory no-scrollbar"
      >
        {displayedVideos.map((video, idx) => {
          const creator = userById.get(video.creatorId);
          const isLiked = currentUser ? video.likes.includes(currentUser.id) : false;
          const isSaved = currentUser ? currentUser.savedVideos.includes(video.id) : false;
          const isFollowing =
            currentUser && creator ? currentUser.following.includes(creator.id) : false;
          const isOwnVideo = currentUser?.id === creator?.id;
          const isPaused = Boolean(pausedMap[video.id]);
          const shouldMountVideo = Math.abs(idx - activeIndex) <= 1;

          return (
            <ReelSlide
              key={video.id}
              video={video}
              creator={creator}
              config={config}
              feedMode={feedMode}
              onChangeFeedMode={setFeedMode}
              muted={muted}
              onToggleMute={() => setMuted((m) => !m)}
              isPaused={isPaused}
              shouldMountVideo={shouldMountVideo}
              onTogglePause={() =>
                setPausedMap((prev) => ({ ...prev, [video.id]: !prev[video.id] }))
              }
              heartBurst={heartBurstId === video.id}
              onDoubleTap={() => {
                if (!isLiked && config.features.enableLikes) {
                  bumpAffinity(video.category, 3);
                  onToggleLike(video.id);
                }
                setHeartBurstId(video.id);
                if (heartTimerRef.current) clearTimeout(heartTimerRef.current);
                heartTimerRef.current = setTimeout(() => setHeartBurstId(null), 750);
              }}
              isLiked={isLiked}
              isSaved={isSaved}
              isFollowing={isFollowing}
              isOwnVideo={isOwnVideo}
              unreadNotificationsCount={unreadNotificationsCount}
              quickComment={quickCommentMap[video.id] || ''}
              submittingComment={submittingCommentId === video.id}
              onQuickCommentChange={(val) =>
                setQuickCommentMap((prev) => ({ ...prev, [video.id]: val }))
              }
              onSendQuickComment={() => handleSendQuickComment(video)}
              onVisible={() => handleSlideVisible(video, idx)}
              onOpenDiscover={onOpenDiscover}
              onOpenNotifications={onOpenNotifications}
              onOpenComments={() => onOpenComments(video)}
              onOpenCreatorProfile={() => creator && onOpenCreatorProfile(creator)}
              onToggleLike={() => {
                if (!isLiked) bumpAffinity(video.category, 3);
                onToggleLike(video.id);
              }}
              onShareVideo={() => onShareVideo(video)}
              onDownloadVideo={() => onDownloadVideo(video)}
              onPromoteVideo={() => onPromoteVideo(video.id)}
              onToggleSave={() => onToggleSave(video.id)}
              onToggleFollow={() => creator && onToggleFollow(creator.id)}
            />
          );
        })}
      </div>
    </div>
  );
}

interface ReelSlideProps {
  video: VideoPost;
  creator?: UserProfile;
  config: AppConfig;
  feedMode: 'forYou' | 'following';
  onChangeFeedMode: (m: 'forYou' | 'following') => void;
  muted: boolean;
  onToggleMute: () => void;
  isPaused: boolean;
  shouldMountVideo: boolean;
  onTogglePause: () => void;
  heartBurst: boolean;
  onDoubleTap: () => void;
  isLiked: boolean;
  isSaved: boolean;
  isFollowing: boolean;
  isOwnVideo: boolean;
  unreadNotificationsCount: number;
  quickComment: string;
  submittingComment: boolean;
  onQuickCommentChange: (val: string) => void;
  onSendQuickComment: () => void;
  onVisible: () => void;
  onOpenDiscover: () => void;
  onOpenNotifications: () => void;
  onOpenComments: () => void;
  onOpenCreatorProfile: () => void;
  onToggleLike: () => void;
  onShareVideo: () => void;
  onDownloadVideo: () => void;
  onPromoteVideo: () => void;
  onToggleSave: () => void;
  onToggleFollow: () => void;
}

function ReelSlide({
  video,
  creator,
  config,
  feedMode,
  onChangeFeedMode,
  muted,
  onToggleMute,
  isPaused,
  shouldMountVideo,
  onTogglePause,
  heartBurst,
  onDoubleTap,
  isLiked,
  isSaved,
  isFollowing,
  isOwnVideo,
  unreadNotificationsCount,
  quickComment,
  submittingComment,
  onQuickCommentChange,
  onSendQuickComment,
  onVisible,
  onOpenDiscover,
  onOpenNotifications,
  onOpenComments,
  onOpenCreatorProfile,
  onToggleLike,
  onShareVideo,
  onDownloadVideo,
  onPromoteVideo,
  onToggleSave,
  onToggleFollow,
}: ReelSlideProps) {
  const slideRef = useRef<HTMLDivElement | null>(null);
  const videoElRef = useRef<HTMLVideoElement | null>(null);
  const lastTapRef = useRef<number>(0);

  useEffect(() => {
    const el = slideRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio > 0.65) {
            onVisible();
            if (videoElRef.current && !isPaused) {
              videoElRef.current.play().catch(() => {});
            }
          } else if (videoElRef.current) {
            videoElRef.current.pause();
          }
        }
      },
      { threshold: [0.65] }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [isPaused, onVisible]);

  useEffect(() => {
    if (!videoElRef.current) return;
    if (isPaused) {
      videoElRef.current.pause();
    } else {
      videoElRef.current.play().catch(() => {});
    }
  }, [isPaused, shouldMountVideo]);

  const handleMediaTap = () => {
    const now = Date.now();
    if (now - lastTapRef.current < 280) {
      onDoubleTap();
    } else {
      onTogglePause();
    }
    lastTapRef.current = now;
  };

  return (
    <section
      id={`reel-slide-${video.id}`}
      ref={slideRef}
      className="relative h-[calc(100dvh-64px)] lg:h-[calc(100dvh-32px)] w-full snap-start-always overflow-hidden bg-black select-none"
    >
      {/* Media layer (Windowed decoder: only mount <video> when near active index) */}
      <div onClick={handleMediaTap} className="absolute inset-0 cursor-pointer">
        {video.mediaType === 'video' && shouldMountVideo ? (
          <video
            ref={videoElRef}
            src={video.mediaUrl}
            poster={video.thumbnailUrl}
            loop
            playsInline
            muted={muted}
            preload="metadata"
            className="w-full h-full object-cover"
          />
        ) : (
          <img
            src={video.mediaType === 'video' ? video.thumbnailUrl : video.mediaUrl}
            alt={video.title}
            loading="lazy"
            referrerPolicy="no-referrer"
            className={`w-full h-full object-cover ${isPaused ? '' : 'animate-reel-kenburns'}`}
          />
        )}

        {/* Measured scrims */}
        <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/70 via-black/25 to-transparent pointer-events-none" />
        <div className="absolute inset-x-0 bottom-0 h-72 bg-gradient-to-t from-black/90 via-black/45 to-transparent pointer-events-none" />

        {/* Pause indicator */}
        {isPaused && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="w-16 h-16 rounded-full bg-black/55 backdrop-blur-sm border border-white/20 flex items-center justify-center">
              <Play className="w-7 h-7 text-white fill-white ml-1" />
            </div>
          </div>
        )}

        {/* Double-tap heart burst */}
        {heartBurst && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <Heart className="w-24 h-24 text-amber-400 fill-amber-400 animate-heart-pop drop-shadow-2xl" />
          </div>
        )}
      </div>

      {/* Top Overlay Bar (Topics + For You/Following + Bell + Sound) */}
      <div className="absolute top-3.5 left-3.5 right-3.5 z-20 flex items-center justify-between gap-2 pointer-events-none">
        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            type="button"
            onClick={onOpenDiscover}
            className="h-9 px-3.5 rounded-full bg-black/55 backdrop-blur-md border border-white/15 text-xs font-semibold text-white flex items-center gap-1.5 hover:bg-black/75 transition-colors whitespace-nowrap"
          >
            <Search className="w-3.5 h-3.5 text-amber-400" />
            <span>Topics</span>
          </button>

          <div className="flex items-center bg-black/50 backdrop-blur-md border border-white/10 rounded-full p-0.5">
            <button
              type="button"
              onClick={() => onChangeFeedMode('forYou')}
              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors whitespace-nowrap ${
                feedMode === 'forYou' ? 'bg-amber-400 text-black' : 'text-zinc-300'
              }`}
            >
              For You
            </button>
            {config.features.enableFollowSystem && (
              <button
                type="button"
                onClick={() => onChangeFeedMode('following')}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  feedMode === 'following' ? 'bg-amber-400 text-black' : 'text-zinc-300'
                }`}
              >
                Following
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 pointer-events-auto">
          {config.features.enableNotifications && (
            <button
              type="button"
              onClick={onOpenNotifications}
              aria-label="Notifications"
              className="relative w-9 h-9 rounded-full bg-black/55 backdrop-blur-md border border-white/15 flex items-center justify-center text-white hover:bg-black/75"
            >
              <Bell className="w-4 h-4" />
              {unreadNotificationsCount > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-amber-400" />
              )}
            </button>
          )}
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="w-9 h-9 rounded-full bg-black/55 backdrop-blur-md border border-white/15 flex items-center justify-center text-amber-400 hover:bg-black/75"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Right Action Rail (Avatar+Follow, Like, Comment, Share, Download, Save, Promote) */}
      <div className="absolute right-3 bottom-20 z-20 flex flex-col items-center gap-3.5">
        {creator && (
          <div className="relative mb-1">
            <button
              type="button"
              onClick={onOpenCreatorProfile}
              className="w-11 h-11 rounded-full p-0.5 bg-gradient-to-tr from-amber-400 to-yellow-200 block"
              aria-label={`View ${creator.displayName} profile`}
            >
              {creator.avatarUrl ? (
                <img
                  src={creator.avatarUrl}
                  alt={creator.displayName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full rounded-full object-cover bg-zinc-900"
                />
              ) : (
                <div className="w-full h-full rounded-full bg-purple-700 text-white font-bold text-sm flex items-center justify-center">
                  {creator.displayName.charAt(0).toUpperCase()}
                </div>
              )}
            </button>
            {config.features.enableFollowSystem && !isOwnVideo && (
              <button
                type="button"
                onClick={onToggleFollow}
                aria-label={isFollowing ? 'Unfollow creator' : 'Follow creator'}
                className={`absolute -bottom-2 left-1/2 -translate-x-1/2 w-5 h-5 rounded-full flex items-center justify-center border border-black shadow-md transition-colors ${
                  isFollowing ? 'bg-zinc-800 text-amber-400' : 'bg-amber-400 text-black'
                }`}
              >
                {isFollowing ? <Check className="w-3 h-3" strokeWidth={3} /> : <Plus className="w-3 h-3" strokeWidth={3} />}
              </button>
            )}
          </div>
        )}

        {config.features.enableLikes && (
          <button
            type="button"
            onClick={onToggleLike}
            className="flex flex-col items-center gap-0.5 min-w-[44px]"
            aria-label="Like video"
          >
            <span className="w-11 h-11 rounded-full bg-black/45 backdrop-blur-md border border-white/10 flex items-center justify-center transition-transform active:scale-90">
              <Heart
                className={`w-5 h-5 ${isLiked ? 'text-rose-500 fill-rose-500' : 'text-white'}`}
              />
            </span>
            <span className="text-[11px] font-semibold text-white tabular-nums drop-shadow">
              {video.likes.length}
            </span>
          </button>
        )}

        {config.features.enableComments && (
          <button
            type="button"
            onClick={onOpenComments}
            className="flex flex-col items-center gap-0.5 min-w-[44px]"
            aria-label="Comments"
          >
            <span className="w-11 h-11 rounded-full bg-black/45 backdrop-blur-md border border-white/10 flex items-center justify-center transition-transform active:scale-90">
              <MessageCircle className="w-5 h-5 text-white" />
            </span>
            <span className="text-[11px] font-semibold text-white tabular-nums drop-shadow">
              {video.comments.length}
            </span>
          </button>
        )}

        {config.features.enableShares && (
          <button
            type="button"
            onClick={onShareVideo}
            className="flex flex-col items-center gap-0.5 min-w-[44px]"
            aria-label="Share video"
          >
            <span className="w-11 h-11 rounded-full bg-black/45 backdrop-blur-md border border-white/10 flex items-center justify-center transition-transform active:scale-90">
              <Share2 className="w-5 h-5 text-white" />
            </span>
            <span className="text-[11px] font-semibold text-white tabular-nums drop-shadow">
              {video.shares}
            </span>
          </button>
        )}

        {config.features.enableDownloads && (
          <button
            type="button"
            onClick={onDownloadVideo}
            className="flex flex-col items-center gap-0.5 min-w-[44px]"
            aria-label="Download video"
          >
            <span className="w-11 h-11 rounded-full bg-black/45 backdrop-blur-md border border-white/10 flex items-center justify-center transition-transform active:scale-90">
              <Download className="w-5 h-5 text-white" />
            </span>
          </button>
        )}

        <button
          type="button"
          onClick={onToggleSave}
          className="flex flex-col items-center gap-0.5 min-w-[44px]"
          aria-label="Save video"
        >
          <span className="w-11 h-11 rounded-full bg-black/45 backdrop-blur-md border border-white/10 flex items-center justify-center transition-transform active:scale-90">
            <Bookmark
              className={`w-5 h-5 ${isSaved ? 'text-amber-400 fill-amber-400' : 'text-white'}`}
            />
          </span>
        </button>

        {config.features.enablePromotions && (
          <button
            type="button"
            onClick={onPromoteVideo}
            className="flex flex-col items-center gap-1 min-w-[44px]"
            aria-label="Promote video"
          >
            <span
              className={`w-11 h-11 rounded-full border flex items-center justify-center transition-transform active:scale-90 ${
                video.promotionStatus === 'approved'
                  ? 'bg-amber-400 text-black border-amber-300'
                  : video.promotionStatus === 'pending'
                  ? 'bg-amber-400/30 text-amber-300 border-amber-400'
                  : 'bg-black/50 text-amber-400 border-amber-400/60'
              }`}
            >
              <Megaphone className="w-5 h-5" />
            </span>
            <span className="text-[10px] font-bold text-amber-400 drop-shadow">
              {video.promotionStatus === 'approved'
                ? 'Boosted'
                : video.promotionStatus === 'pending'
                ? 'Pending'
                : 'Promote'}
            </span>
          </button>
        )}
      </div>

      {/* Bottom Creator Info + Inline Comment Bar */}
      <div className="absolute inset-x-3.5 bottom-3.5 z-20 space-y-2.5">
        <div className="pr-14 space-y-1.5">
          {video.promotionStatus === 'approved' && (
            <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-400 text-black text-[10px] font-extrabold uppercase tracking-wider">
              <Megaphone className="w-3 h-3" />
              <span>Promoted{video.promotionOrder ? ` · Slot #${video.promotionOrder}` : ''}</span>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenCreatorProfile}
              className="font-display text-sm font-bold text-white hover:underline flex items-center gap-1.5"
            >
              <span>@{creator?.username || 'creator'}</span>
              {config.features.enableVerifiedBadges && creator?.isVerified && (
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              )}
            </button>

            {config.features.enableFollowSystem && creator && !isOwnVideo && (
              <button
                type="button"
                onClick={onToggleFollow}
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold transition-colors ${
                  isFollowing
                    ? 'bg-white/15 text-zinc-200 border border-white/20'
                    : 'bg-amber-400 text-black'
                }`}
              >
                {isFollowing ? 'Following' : 'Follow'}
              </button>
            )}

            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/60 border border-white/15 text-[11px] font-medium text-amber-300">
              <Globe className="w-3 h-3" />
              {video.language}
            </span>
          </div>

          <div className="text-xs font-semibold text-white/95 line-clamp-1">{video.title}</div>
          {video.caption && (
            <p className="text-xs text-zinc-300 line-clamp-2 leading-snug">{video.caption}</p>
          )}
          <div className="flex items-center gap-2 text-[11px] text-zinc-400 tabular-nums">
            <span>{video.category}</span>
            <span aria-hidden="true">·</span>
            <span>{video.views.toLocaleString()} views</span>
            {video.seriesTitle && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-amber-400 font-medium">Series: {video.seriesTitle}</span>
              </>
            )}
          </div>
        </div>

        {config.features.enableComments && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onSendQuickComment();
            }}
            className="flex items-center gap-2 bg-black/60 backdrop-blur-md border border-white/15 rounded-full px-3.5 py-1.5"
          >
            <input
              type="text"
              value={quickComment}
              onChange={(e) => onQuickCommentChange(e.target.value)}
              placeholder="Add comment..."
              className="flex-1 bg-transparent text-xs text-white placeholder:text-zinc-400 focus:outline-none min-h-[28px]"
            />
            <button
              type="submit"
              disabled={!quickComment.trim() || submittingComment}
              aria-label="Post comment"
              className="w-7 h-7 rounded-full flex items-center justify-center text-amber-400 hover:bg-amber-400/15 disabled:opacity-40 transition-colors"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        )}
      </div>
    </section>
  );
}
