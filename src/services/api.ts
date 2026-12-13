import type {
  AppConfig,
  AppNotification,
  CreatorSeries,
  DirectMessage,
  UserProfile,
  VideoPost,
} from '../types';

export interface BootstrapPayload {
  users: UserProfile[];
  videos: VideoPost[];
  series: CreatorSeries[];
  messages: DirectMessage[];
  notifications: AppNotification[];
  config: AppConfig;
}

export interface AdminStatePayload {
  config: AppConfig;
  users: UserProfile[];
  videos: VideoPost[];
  series: CreatorSeries[];
  storageStats: {
    uploadedFilesCount: number;
    uploadedBytes: number;
    uploadsPath: string;
    dbFile: string;
  };
}

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers || {}),
    },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  bootstrap: () => request<BootstrapPayload>('/api/bootstrap'),

  uploadMedia: (
    file: File,
    customEndpoint?: string,
    onProgress?: (percent: number) => void
  ): Promise<{
    url: string;
    thumbnailUrl?: string;
    filename: string;
    mediaType: 'video' | 'image';
    resolution?: string;
    width?: number;
    height?: number;
    durationLabel?: string;
    originalSizeBytes?: number;
    sizeBytes: number;
  }> => {
    const endpoint = customEndpoint?.trim() || '/api/upload';
    const formData = new FormData();
    formData.append('file', file);

    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', endpoint, true);

      xhr.upload.onprogress = (ev) => {
        if (ev.lengthComputable && onProgress) {
          onProgress(Math.min(100, Math.round((ev.loaded / ev.total) * 100)));
        }
      };

      xhr.onload = () => {
        let data: Record<string, unknown> = {};
        try {
          data = JSON.parse(xhr.responseText || '{}') as Record<string, unknown>;
        } catch {
          data = {};
        }
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve(
            data as {
              url: string;
              thumbnailUrl?: string;
              filename: string;
              mediaType: 'video' | 'image';
              resolution?: string;
              width?: number;
              height?: number;
              durationLabel?: string;
              originalSizeBytes?: number;
              sizeBytes: number;
            }
          );
        } else {
          reject(new Error((data.error as string) || `Upload failed (${xhr.status})`));
        }
      };

      xhr.onerror = () => reject(new Error('Network error during upload'));
      xhr.send(formData);
    });
  },

  createVideo: (payload: {
    creatorId: string;
    title: string;
    caption: string;
    category: string;
    language: string;
    mediaUrl: string;
    thumbnailUrl: string;
    mediaType: 'video' | 'image';
    durationLabel?: string;
    seriesId?: string;
    seriesTitle?: string;
    requestPromote?: boolean;
  }) => request<{ video: VideoPost }>('/api/videos', { method: 'POST', body: JSON.stringify(payload) }),

  toggleLike: (videoId: string, userId: string) =>
    request<{ video: VideoPost; liked: boolean }>(`/api/videos/${videoId}/like`, {
      method: 'POST',
      body: JSON.stringify({ userId }),
    }),

  addComment: (videoId: string, userId: string, text: string) =>
    request<{ video: VideoPost }>(`/api/videos/${videoId}/comment`, {
      method: 'POST',
      body: JSON.stringify({ userId, text }),
    }),

  recordShare: (videoId: string) =>
    request<{ video: VideoPost }>(`/api/videos/${videoId}/share`, { method: 'POST' }),

  recordView: (videoId: string, userId?: string) =>
    request<{ video: VideoPost; user?: UserProfile }>(`/api/videos/${videoId}/view`, {
      method: 'POST',
      body: JSON.stringify({ userId }),
    }),

  recordDownload: (videoId: string) =>
    request<{ video: VideoPost }>(`/api/videos/${videoId}/download`, { method: 'POST' }),

  requestPromote: (videoId: string) =>
    request<{ video: VideoPost }>(`/api/videos/${videoId}/promote`, { method: 'POST' }),

  toggleSaveVideo: (videoId: string, userId: string) =>
    request<{ user: UserProfile }>(`/api/videos/${videoId}/save`, {
      method: 'POST',
      body: JSON.stringify({ userId }),
    }),

  deleteVideo: (videoId: string) =>
    request<{ ok: boolean }>(`/api/videos/${videoId}`, { method: 'DELETE' }),

  authUser: (payload: {
    mode: 'login' | 'register' | 'phone' | 'google' | 'guest';
    email?: string;
    phone?: string;
    username?: string;
    displayName?: string;
    avatarUrl?: string;
    provider?: string;
  }) => request<{ user: UserProfile }>('/api/users/auth', { method: 'POST', body: JSON.stringify(payload) }),

  updateProfile: (userId: string, payload: Partial<UserProfile>) =>
    request<{ user: UserProfile }>(`/api/users/${userId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  toggleFollow: (targetUserId: string, followerId: string) =>
    request<{ targetUser: UserProfile; followerUser: UserProfile; following: boolean }>(
      `/api/users/${targetUserId}/follow`,
      { method: 'POST', body: JSON.stringify({ followerId }) }
    ),

  createSeries: (payload: { creatorId: string; title: string; description: string; coverUrl?: string }) =>
    request<{ series: CreatorSeries }>('/api/series', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  sendMessage: (senderId: string, receiverId: string, text: string) =>
    request<{ message: DirectMessage }>('/api/messages', {
      method: 'POST',
      body: JSON.stringify({ senderId, receiverId, text }),
    }),

  markMessagesRead: (userId: string, partnerId: string) =>
    request<{ ok: boolean }>('/api/messages/read', {
      method: 'POST',
      body: JSON.stringify({ userId, partnerId }),
    }),

  markNotificationsRead: (userId: string) =>
    request<{ notifications: AppNotification[] }>('/api/notifications/read', {
      method: 'POST',
      body: JSON.stringify({ userId }),
    }),

  verifyAdmin: (passcode: string) =>
    request<{ ok: boolean }>('/api/admin/verify', {
      method: 'POST',
      body: JSON.stringify({ passcode }),
    }),

  getAdminState: (passcode: string) =>
    request<AdminStatePayload>('/api/admin/state', {
      headers: { 'Content-Type': 'application/json', 'X-Admin-Passcode': passcode },
    }),

  saveAdminConfig: (config: Partial<AppConfig>) =>
    request<{ config: AppConfig }>('/api/admin/config', {
      method: 'PUT',
      body: JSON.stringify(config),
    }),

  decidePromotion: (
    videoId: string,
    decision: 'approved' | 'rejected',
    promotionOrder?: number
  ) =>
    request<{ video: VideoPost }>(`/api/admin/promotions/${videoId}`, {
      method: 'POST',
      body: JSON.stringify({ decision, promotionOrder }),
    }),

  adminUpdateUser: (userId: string, payload: Partial<UserProfile>) =>
    request<{ user: UserProfile }>(`/api/admin/users/${userId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  applyCreator: (
    userId: string,
    payload: {
      fullName: string;
      stageName: string;
      category: string;
      language: string;
      phone: string;
      email: string;
      city: string;
      bio: string;
      socialLink: string;
    }
  ) =>
    request<{ user: UserProfile }>(`/api/users/${userId}/creator-apply`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  adminDecideCreator: (userId: string, decision: 'approved' | 'rejected') =>
    request<{ user: UserProfile }>(`/api/admin/creators/${userId}`, {
      method: 'POST',
      body: JSON.stringify({ decision }),
    }),

  adminDeleteVideo: (videoId: string) =>
    request<{ ok: boolean }>(`/api/admin/videos/${videoId}`, { method: 'DELETE' }),

  adminClearAllVideos: () =>
    request<{ ok: boolean }>('/api/admin/videos/all', { method: 'DELETE' }),
};
