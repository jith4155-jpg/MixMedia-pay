import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  Bookmark,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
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
  onMessageCreator: (creatorId: string) => void;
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
  onMessageCreator,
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

  const [rankingAffinitySnapshot, setRankingAffinitySnapshot] = useState<Record<string, number>>(() => ({
    ...(currentUser?.categoryAffinity || {}),
    ...sessionAffinity,
  }));

  const containerRef = useRef<HTMLDivElement | null>(null);
  const viewedSet = useRef<Set<string>>(new Set());
  const activeIndexRef = useRef(0);
  const touchStartRef = useRef<{
    x: number;
    y: number;
    scrollTop: number;
    time: number;
    idx: number;
  } | null>(null);
  const verticalAssistTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wheelLockRef = useRef<number>(0);
  const heartTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onRecordViewRef = useRef(onRecordView);

  useEffect(() => {
    onRecordViewRef.current = onRecordView;
  }, [onRecordView]);

  useEffect(() => {
    activeIndexRef.current = activeIndex;
  }, [activeIndex]);

  useEffect(() => {
    return () => {
      if (heartTimerRef.current) clearTimeout(heartTimerRef.current);
      if (verticalAssistTimerRef.current) clearTimeout(verticalAssistTimerRef.current);
    };
  }, []);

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
  // 2) Remaining videos ranked by user's Category Affinity + engagement + recency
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
        return (
          new Date(b.approvedAt || b.createdAt).getTime() -
          new Date(a.approvedAt || a.createdAt).getTime()
        );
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

  // Keep activeIndex in bounds when list shrinks/changes
  useEffect(() => {
    if (displayedVideos.length === 0) {
      setActiveIndex(0);
      return;
    }
    if (activeIndex >= displayedVideos.length) {
      setActiveIndex(displayedVideos.length - 1);
    }
  }, [displayedVideos.length, activeIndex]);

  const userById = useMemo(() => {
    const map = new Map<string, UserProfile>();
    for (const u of users) {
      map.set(u.id, u);
    }
    return map;
  }, [users]);

  const goToIndex = useCallback(
    (nextIndex: number, behavior: ScrollBehavior = 'smooth', wrap = false) => {
      const total = displayedVideos.length;
      if (total === 0) return;

      let targetIndex = nextIndex;
      if (wrap) {
        targetIndex = ((nextIndex % total) + total) % total;
      } else {
        targetIndex = Math.max(0, Math.min(total - 1, nextIndex));
      }

      setActiveIndex(targetIndex);
      activeIndexRef.current = targetIndex;

      const container = containerRef.current;
      if (container) {
        const slideHeight = container.clientHeight;
        if (slideHeight > 0) {
          container.scrollTo({ top: targetIndex * slideHeight, behavior });
          return;
        }
      }

      const targetVideo = displayedVideos[targetIndex];
      if (targetVideo) {
        const el = document.getElementById(`reel-slide-${targetVideo.id}`);
        el?.scrollIntoView({ behavior });
      }
    },
    [displayedVideos]
  );

  // Re-align scrollTop cleanly whenever screen rotates (portrait <-> landscape) or resizes
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const realign = () => {
      const h = container.clientHeight;
      if (h > 0) {
        container.scrollTo({ top: activeIndexRef.current * h, behavior: 'auto' });
      }
    };

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(realign);
      ro.observe(container);
    }
    window.addEventListener('orientationchange', realign);
    window.addEventListener('resize', realign);

    return () => {
      ro?.disconnect();
      window.removeEventListener('orientationchange', realign);
      window.removeEventListener('resize', realign);
    };
  }, [displayedVideos.length]);

  // Keyboard navigation (Up/Down/Left/Right) when not typing
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
        e.preventDefault();
        goToIndex(activeIndexRef.current + 1, 'smooth', true);
      } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
        e.preventDefault();
        goToIndex(activeIndexRef.current - 1, 'smooth', true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [goToIndex]);

  useEffect(() => {
    if (!initialVideoId) return;
    const idx = displayedVideos.findIndex((v) => v.id === initialVideoId);
    if (idx !== -1) {
      goToIndex(idx, 'auto', false);
    }
  }, [initialVideoId, displayedVideos, goToIndex]);

  const handleSlideVisible = useCallback(
    (videoId: string, category: string, idx: number) => {
      setActiveIndex(idx);
      activeIndexRef.current = idx;
      if (!viewedSet.current.has(videoId)) {
        viewedSet.current.add(videoId);
        bumpAffinity(category, 1);
        onRecordViewRef.current(videoId);
      }
    },
    [bumpAffinity]
  );

  const handleVideoEnded = useCallback(
    (idx: number) => {
      if (displayedVideos.length > 1) {
        goToIndex(idx + 1, 'smooth', true);
      }
    },
    [displayedVideos.length, goToIndex]
  );

  const handleContainerScroll = useCallback(() => {
    const container = containerRef.current;
    if (!container || container.clientHeight <= 0 || displayedVideos.length === 0) return;
    const approxIdx = Math.max(
      0,
      Math.min(displayedVideos.length - 1, Math.round(container.scrollTop / container.clientHeight))
    );
    if (approxIdx !== activeIndexRef.current) {
      setActiveIndex(approxIdx);
      activeIndexRef.current = approxIdx;
    }
  }, [displayedVideos.length]);

  const handleTouchStart = (e: React.TouchEvent) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, a, input, textarea, select, form')) {
      touchStartRef.current = null;
      return;
    }
    const t = e.touches[0];
    if (!t) return;
    touchStartRef.current = {
      x: t.clientX,
      y: t.clientY,
      scrollTop: containerRef.current?.scrollTop || 0,
      time: Date.now(),
      idx: activeIndexRef.current,
    };
    setSwipeDeltaX(0);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!touchStartRef.current || !e.touches[0]) return;
    const dx = e.touches[0].clientX - touchStartRef.current.x;
    const dy = e.touches[0].clientY - touchStartRef.current.y;
    if (Math.abs(dx) > Math.abs(dy) * 1.1 && Math.abs(dx) > 10) {
      setSwipeDeltaX(Math.max(-64, Math.min(64, dx * 0.35)));
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    setSwipeDeltaX(0);
    if (!start || !e.changedTouches[0] || displayedVideos.length <= 1) return;

    const dx = e.changedTouches[0].clientX - start.x;
    const dy = e.changedTouches[0].clientY - start.y;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);

    // Horizontal swipe (left/right) -> cycle through all videos smoothly
    if (absX > 32 && absX > absY) {
      if (dx < 0) {
        goToIndex(start.idx + 1, 'smooth', true);
      } else {
        goToIndex(start.idx - 1, 'smooth', true);
      }
      return;
    }

    // Vertical swipe (up/down) -> wrap at ends and assist fast swipes if native snap stalls
    if (absY > 42 && absY >= absX) {
      const total = displayedVideos.length;
      if (dy < 0 && start.idx >= total - 1) {
        goToIndex(0, 'smooth', false);
        return;
      }
      if (dy > 0 && start.idx <= 0) {
        goToIndex(total - 1, 'smooth', false);
        return;
      }
      if (verticalAssistTimerRef.current) clearTimeout(verticalAssistTimerRef.current);
      const expectedDirection = dy < 0 ? 1 : -1;
      verticalAssistTimerRef.current = setTimeout(() => {
        const container = containerRef.current;
        if (!container) return;
        const deltaScroll = Math.abs(container.scrollTop - start.scrollTop);
        if (deltaScroll < container.clientHeight * 0.25 && activeIndexRef.current === start.idx) {
          goToIndex(start.idx + expectedDirection, 'smooth', true);
        }
      }, 90);
    }
  };

  const handleWheel = (e: React.WheelEvent) => {
    if (displayedVideos.length <= 1) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('input, textarea')) return;

    const now = Date.now();
    if (now - wheelLockRef.current < 360) return;

    const absX = Math.abs(e.deltaX);
    const absY = Math.abs(e.deltaY);
    if (absX > absY && absX > 24) {
      wheelLockRef.current = now;
      goToIndex(activeIndexRef.current + (e.deltaX > 0 ? 1 : -1), 'smooth', true);
    } else if (absY > 36) {
      wheelLockRef.current = now;
      goToIndex(activeIndexRef.current + (e.deltaY > 0 ? 1 : -1), 'smooth', true);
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
      onWheel={handleWheel}
    >
      {/* Multi-Direction Quick Navigation Controls (Desktop / Tablet) */}
      {displayedVideos.length > 1 && (
        <>
          <button
            type="button"
            onClick={() => goToIndex(activeIndex - 1, 'smooth', true)}
            aria-label="Previous reel"
            className="hidden sm:flex absolute left-2 top-1/2 -translate-y-1/2 z-40 w-8 h-8 rounded-full bg-black/50 border border-white/15 items-center justify-center text-white opacity-0 group-hover:opacity-100 transition-opacity hover:bg-black/80"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => goToIndex(activeIndex + 1, 'smooth', true)}
            aria-label="Next reel"
            className="hidden sm:flex absolute right-16 top-1/2 -translate-y-1/2 z-40 w-8 h-8 rounded-full bg-black/50 border border-white/15 items-center justify-center text-white opacity-0 group-hover:opacity-100 transition-opacity hover:bg-black/80"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <div className="hidden sm:flex flex-col gap-1 absolute left-2 bottom-24 z-40 opacity-0 group-hover:opacity-100 transition-opacity">
            <button
              type="button"
              onClick={() => goToIndex(activeIndex - 1, 'smooth', true)}
              aria-label="Scroll up to previous reel"
              className="w-7 h-7 rounded-full bg-black/55 border border-white/15 flex items-center justify-center text-white hover:bg-black/80"
            >
              <ChevronUp className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => goToIndex(activeIndex + 1, 'smooth', true)}
              aria-label="Scroll down to next reel"
              className="w-7 h-7 rounded-full bg-black/55 border border-white/15 flex items-center justify-center text-white hover:bg-black/80"
            >
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
          </div>
        </>
      )}

      <div
        ref={containerRef}
        onScroll={handleContainerScroll}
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
          const isActiveSlide = idx === activeIndex;
          const shouldMountVideo = Math.abs(idx - activeIndex) <= 1;

          return (
            <ReelSlide
              key={video.id}
              index={idx}
              totalCount={displayedVideos.length}
              isActive={isActiveSlide}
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
              onSlideVisible={handleSlideVisible}
              onVideoEnded={handleVideoEnded}
              onOpenDiscover={onOpenDiscover}
              onOpenNotifications={onOpenNotifications}
              onOpenComments={() => onOpenComments(video)}
              onOpenCreatorProfile={() => creator && onOpenCreatorProfile(creator)}
              onMessageCreator={() => creator && onMessageCreator(creator.id)}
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
  index: number;
  totalCount: number;
  isActive: boolean;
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
  onSlideVisible: (videoId: string, category: string, idx: number) => void;
  onVideoEnded: (idx: number) => void;
  onOpenDiscover: () => void;
  onOpenNotifications: () => void;
  onOpenComments: () => void;
  onOpenCreatorProfile: () => void;
  onMessageCreator: () => void;
  onToggleLike: () => void;
  onShareVideo: () => void;
  onDownloadVideo: () => void;
  onPromoteVideo: () => void;
  onToggleSave: () => void;
  onToggleFollow: () => void;
}

function ReelSlide({
  index,
  totalCount,
  isActive,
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
  onSlideVisible,
  onVideoEnded,
  onOpenDiscover,
  onOpenNotifications,
  onOpenComments,
  onOpenCreatorProfile,
  onMessageCreator,
  onToggleLike,
  onShareVideo,
  onDownloadVideo,
  onPromoteVideo,
  onToggleSave,
  onToggleFollow,
}: ReelSlideProps) {
  const slideRef = useRef<HTMLElement | null>(null);
  const videoElRef = useRef<HTMLVideoElement | null>(null);
  const lastTapRef = useRef<number>(0);

  useEffect(() => {
    const el = slideRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio > 0.6) {
            onSlideVisible(video.id, video.category, index);
          }
        }
      },
      { threshold: [0.6] }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [video.id, video.category, index, onSlideVisible]);

  useEffect(() => {
    const vid = videoElRef.current;
    if (!vid) return;
    if (!isActive || isPaused) {
      vid.pause();
    } else {
      vid.play().catch(() => {
        // Fallback if unmuted autoplay was blocked by browser
        if (!vid.muted) {
          vid.muted = true;
          vid.play().catch(() => {});
        }
      });
    }
  }, [isActive, isPaused, shouldMountVideo]);

  const handleMediaTap = () => {
    const now = Date.now();
    if (now - lastTapRef.current < 280) {
      onDoubleTap();
    } else {
      onTogglePause();
    }
    lastTapRef.current = now;
  };

  const stopTouch = (e: React.TouchEvent) => {
    e.stopPropagation();
  };

  return (
    <section
      id={`reel-slide-${video.id}`}
      ref={slideRef}
      className="relative h-full w-full snap-start-always shrink-0 overflow-hidden bg-black select-none"
    >
      {/* Media layer (Windowed decoder: only mount <video> when near active index) */}
      <div onClick={handleMediaTap} className="absolute inset-0 z-0 cursor-pointer">
        {video.mediaType === 'video' && shouldMountVideo ? (
          <video
            ref={videoElRef}
            src={video.mediaUrl}
            poster={video.thumbnailUrl}
            loop={totalCount <= 1}
            onEnded={() => onVideoEnded(index)}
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
      <div
        onTouchStart={stopTouch}
        onTouchEnd={stopTouch}
        className="absolute top-3.5 left-3.5 right-3.5 z-30 flex items-center justify-between gap-2 pointer-events-none"
      >
        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenDiscover();
            }}
            className="h-9 px-3.5 rounded-full bg-black/55 backdrop-blur-md border border-white/15 text-xs font-semibold text-white flex items-center gap-1.5 hover:bg-black/75 transition-colors whitespace-nowrap"
          >
            <Search className="w-3.5 h-3.5 text-amber-400" />
            <span>Topics</span>
          </button>

          <div className="flex items-center bg-black/50 backdrop-blur-md border border-white/10 rounded-full p-0.5">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onChangeFeedMode('forYou');
              }}
              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors whitespace-nowrap ${
                feedMode === 'forYou' ? 'bg-amber-400 text-black' : 'text-zinc-300'
              }`}
            >
              For You
            </button>
            {config.features.enableFollowSystem && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onChangeFeedMode('following');
                }}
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
              onClick={(e) => {
                e.stopPropagation();
                onOpenNotifications();
              }}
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
            onClick={(e) => {
              e.stopPropagation();
              onToggleMute();
            }}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="w-9 h-9 rounded-full bg-black/55 backdrop-blur-md border border-white/15 flex items-center justify-center text-amber-400 hover:bg-black/75"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Right Action Rail (Higher z-index & landscape-safe scroll so every button is always clickable) */}
      <div
        onTouchStart={stopTouch}
        onTouchEnd={stopTouch}
        className="absolute right-3 bottom-20 z-30 flex flex-col items-center gap-2.5 sm:gap-3 max-h-[calc(100%-136px)] overflow-y-auto no-scrollbar py-1"
      >
        {creator && (
          <div className="relative mb-1 shrink-0">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenCreatorProfile();
              }}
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
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleFollow();
                }}
                aria-label={isFollowing ? 'Unfollow creator' : 'Follow creator'}
                className={`absolute -bottom-2 left-1/2 -translate-x-1/2 w-5 h-5 rounded-full flex items-center justify-center border border-black shadow-md transition-colors ${
                  isFollowing ? 'bg-zinc-800 text-amber-400' : 'bg-amber-400 text-black'
                }`}
              >
                {isFollowing ? (
                  <Check className="w-3 h-3" strokeWidth={3} />
                ) : (
                  <Plus className="w-3 h-3" strokeWidth={3} />
                )}
              </button>
            )}
          </div>
        )}

        {config.features.enableLikes && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleLike();
            }}
            className="flex flex-col items-center gap-0.5 min-w-[44px] shrink-0"
            aria-label="Like video"
          >
            <span
              className={`w-11 h-11 rounded-full backdrop-blur-md border flex items-center justify-center transition-transform active:scale-90 ${
                isLiked
                  ? 'bg-rose-500/20 border-rose-400/50'
                  : 'bg-black/45 border-white/10'
              }`}
            >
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
            onClick={(e) => {
              e.stopPropagation();
              onOpenComments();
            }}
            className="flex flex-col items-center gap-0.5 min-w-[44px] shrink-0"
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
            onClick={(e) => {
              e.stopPropagation();
              onShareVideo();
            }}
            className="flex flex-col items-center gap-0.5 min-w-[44px] shrink-0"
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
            onClick={(e) => {
              e.stopPropagation();
              onDownloadVideo();
            }}
            className="flex flex-col items-center gap-0.5 min-w-[44px] shrink-0"
            aria-label="Download video"
          >
            <span className="w-11 h-11 rounded-full bg-black/45 backdrop-blur-md border border-white/10 flex items-center justify-center transition-transform active:scale-90">
              <Download className="w-5 h-5 text-white" />
            </span>
          </button>
        )}

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleSave();
          }}
          className="flex flex-col items-center gap-0.5 min-w-[44px] shrink-0"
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
            onClick={(e) => {
              e.stopPropagation();
              onPromoteVideo();
            }}
            className="flex flex-col items-center gap-1 min-w-[44px] shrink-0"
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

      {/* Bottom Creator Info + Inline Comment Bar (pointer-events-none wrapper so it NEVER blocks right rail!) */}
      <div
        onTouchStart={stopTouch}
        onTouchEnd={stopTouch}
        className="absolute inset-x-3.5 bottom-3.5 z-20 space-y-2.5 pointer-events-none"
      >
        <div className="max-w-[calc(100%-64px)] space-y-1.5 pointer-events-auto">
          {video.promotionStatus === 'approved' && (
            <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-400 text-black text-[10px] font-extrabold uppercase tracking-wider">
              <Megaphone className="w-3 h-3" />
              <span>Promoted{video.promotionOrder ? ` · Slot #${video.promotionOrder}` : ''}</span>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenCreatorProfile();
              }}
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
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleFollow();
                }}
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold transition-colors ${
                  isFollowing
                    ? 'bg-white/15 text-zinc-200 border border-white/20'
                    : 'bg-amber-400 text-black'
                }`}
              >
                {isFollowing ? 'Following' : 'Follow'}
              </button>
            )}

            {config.features.enableDirectMessages && creator && !isOwnVideo && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onMessageCreator();
                }}
                className="px-2.5 py-0.5 rounded-full bg-white/15 hover:bg-white/25 border border-white/20 text-[11px] font-bold text-white"
              >
                Message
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
              e.stopPropagation();
              onSendQuickComment();
            }}
            className="pointer-events-auto flex items-center gap-2 bg-black/60 backdrop-blur-md border border-white/15 rounded-full px-3.5 py-1.5 mr-14"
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
