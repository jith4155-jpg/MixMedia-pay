import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  Check,
  CheckCircle2,
  ClipboardCopy,
  Code2,
  Database,
  Flame,
  HardDrive,
  Heart,
  KeyRound,
  Layers,
  Lock,
  Megaphone,
  MessageCircle,
  Plus,
  RefreshCw,
  Save,
  Server,
  ShieldCheck,
  Sliders,
  Smartphone,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
  Video,
  XCircle,
} from 'lucide-react';
import { api, type AdminStatePayload } from '../services/api';
import {
  initDynamicFirebase,
  parseFirebaseSnippet,
  testFirebaseConnection,
} from '../services/firebaseDynamic';
import type { AppConfig, CreatorTier, StorageProvider, UserProfile, UserRole } from '../types';

interface AdminPanelViewProps {
  currentUser: UserProfile | null;
  onBack: () => void;
  onConfigUpdated: (newConfig: AppConfig) => void;
  onDataChanged: () => Promise<void>;
}

type AdminTab =
  | 'overview'
  | 'boxes'
  | 'creators'
  | 'features'
  | 'firebase'
  | 'storage'
  | 'login'
  | 'content';

export function AdminPanelView({
  currentUser,
  onBack,
  onConfigUpdated,
  onDataChanged,
}: AdminPanelViewProps) {
  const [unlocked, setUnlocked] = useState(currentUser?.role === 'admin');
  const [passcodeInput, setPasscodeInput] = useState('');
  const [activePasscode, setActivePasscode] = useState('mixmeda-admin');
  const [authError, setAuthError] = useState('');

  const [tab, setTab] = useState<AdminTab>('overview');
  const [adminState, setAdminState] = useState<AdminStatePayload | null>(null);
  const [draftConfig, setDraftConfig] = useState<AppConfig | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusBanner, setStatusBanner] = useState<{ ok: boolean; text: string } | null>(null);

  const [firebaseSnippet, setFirebaseSnippet] = useState('');
  const [firebaseTestResult, setFirebaseTestResult] = useState<{ ok: boolean; text: string } | null>(
    null
  );
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [newCategory, setNewCategory] = useState('');
  const [newLanguage, setNewLanguage] = useState('');

  const loadAdminState = async (pass: string) => {
    setLoading(true);
    try {
      const data = await api.getAdminState(pass);
      setAdminState(data);
      setDraftConfig(data.config);
    } catch (err) {
      setStatusBanner({
        ok: false,
        text: err instanceof Error ? err.message : 'Failed to load admin state',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (unlocked) {
      loadAdminState(activePasscode);
    }
  }, [unlocked, activePasscode]);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    try {
      await api.verifyAdmin(passcodeInput.trim());
      setActivePasscode(passcodeInput.trim());
      setUnlocked(true);
    } catch {
      setAuthError('Incorrect Admin Passcode. Default is "mixmeda-admin".');
    }
  };

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const saveConfig = async (nextConfig: AppConfig, toastText = 'Admin settings saved!') => {
    setSaving(true);
    try {
      const { config: saved } = await api.saveAdminConfig(nextConfig);
      setDraftConfig(saved);
      onConfigUpdated(saved);
      setStatusBanner({ ok: true, text: toastText });
      setTimeout(() => setStatusBanner(null), 3500);
    } catch (err) {
      setStatusBanner({
        ok: false,
        text: err instanceof Error ? err.message : 'Failed to save settings',
      });
    } finally {
      setSaving(false);
    }
  };

  if (!unlocked) {
    return (
      <div className="min-h-screen bg-[#0A0A0C] flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-3xl bg-[#121216] border border-white/10 p-6 space-y-5">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={onBack}
              className="w-9 h-9 rounded-full bg-white/5 flex items-center justify-center text-zinc-300 hover:text-white"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="w-11 h-11 rounded-2xl bg-amber-400/15 border border-amber-400/30 flex items-center justify-center text-amber-400">
              <Lock className="w-5 h-5" />
            </div>
            <div className="w-9" />
          </div>

          <div className="text-center space-y-1">
            <h1 className="font-display text-xl font-bold text-white">mixmeda Admin Panel</h1>
            <p className="text-xs text-zinc-400">
              Enter your Admin Passcode to manage features, Firebase, backend storage &amp; users.
            </p>
          </div>

          {authError && (
            <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-xs text-rose-300">
              {authError}
            </div>
          )}

          <form onSubmit={handleUnlock} className="space-y-3">
            <input
              type="password"
              value={passcodeInput}
              onChange={(e) => setPasscodeInput(e.target.value)}
              placeholder="Admin Passcode (default: mixmeda-admin)"
              className="w-full h-11 px-4 rounded-xl bg-[#0A0A0C] border border-white/10 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-amber-400"
            />
            <button
              type="submit"
              className="w-full h-11 rounded-xl bg-amber-400 hover:bg-amber-300 text-black font-bold text-sm"
            >
              Unlock Admin Panel
            </button>
            <button
              type="button"
              onClick={() => {
                setPasscodeInput('mixmeda-admin');
              }}
              className="w-full text-xs text-amber-400 hover:underline py-1"
            >
              Fill default passcode (mixmeda-admin)
            </button>
          </form>
        </div>
      </div>
    );
  }

  if (loading || !draftConfig || !adminState) {
    return (
      <div className="min-h-screen bg-[#0A0A0C] flex items-center justify-center text-zinc-400 text-sm">
        Loading mixmeda Admin Panel...
      </div>
    );
  }

  const originUrl =
    draftConfig.backendStorage.serverBaseUrl.trim() ||
    (typeof window !== 'undefined' ? window.location.origin : 'https://your-mixmeda-server.com');

  const currentHostname =
    typeof window !== 'undefined' ? window.location.hostname : 'your-domain.com';

  const storageChecklistText = `MIXMEDA VIDEO & MEDIA STORAGE REQUIREMENTS
===========================================
1. Required Storage Folders / Buckets:
   - Bucket Name: ${draftConfig.backendStorage.bucketName || 'mixmeda-media-bucket'}
   - Region: ${draftConfig.backendStorage.region || 'asia-south1'}
   - /videos/      (MP4, WebM, MOV short reels up to ${draftConfig.backendStorage.maxFileSizeMb}MB)
   - /thumbnails/  (JPG/PNG 9:16 cover images)
   - /avatars/     (Creator profile images)

2. Allowed MIME Types:
   ${draftConfig.backendStorage.allowedFormats.join(', ')}

3. Required CORS Rule (for S3 / R2 / Firebase Storage):
   [
     {
       "origin": ["*"],
       "method": ["GET", "POST", "PUT", "HEAD"],
       "maxAgeSeconds": 3600
     }
   ]

4. Active Upload Endpoint:
   POST ${originUrl}${draftConfig.backendStorage.uploadEndpoint || '/api/upload'}
   FormData Field Name: "file"`;

  const apkConfigJson = JSON.stringify(
    {
      appName: draftConfig.appName,
      packageId: draftConfig.loginSystem.androidPackageId || 'com.mixmeda.app',
      sha1: draftConfig.loginSystem.androidSha1 || 'YOUR_APP_SHA1_FINGERPRINT',
      baseUrl: originUrl,
      endpoints: {
        bootstrap: `${originUrl}/api/bootstrap`,
        liveSse: `${originUrl}/api/live`,
        uploadMedia720p: `${originUrl}${draftConfig.backendStorage.uploadEndpoint || '/api/upload'}`,
        downloadVideo720p: `${originUrl}/api/videos/{id}/file`,
        createVideo: `${originUrl}/api/videos`,
        likeVideo: `${originUrl}/api/videos/{id}/like`,
        commentVideo: `${originUrl}/api/videos/{id}/comment`,
        shareVideo: `${originUrl}/api/videos/{id}/share`,
        promoteVideo: `${originUrl}/api/videos/{id}/promote`,
        authUser: `${originUrl}/api/users/auth`,
        creatorApply: `${originUrl}/api/users/{id}/creator-apply`,
        followUser: `${originUrl}/api/users/{id}/follow`,
        sendMessage: `${originUrl}/api/messages`,
      },
      googleLogin: {
        webClientId: draftConfig.loginSystem.googleClientId || 'YOUR_GOOGLE_WEB_CLIENT_ID',
        androidClientId:
          draftConfig.loginSystem.googleAndroidClientId || 'YOUR_GOOGLE_ANDROID_CLIENT_ID',
        redirectUri: originUrl,
        galleryDirectLogin: draftConfig.loginSystem.allowGalleryDirectLogin !== false,
      },
      storage: {
        provider: draftConfig.backendStorage.provider,
        bucketName: draftConfig.backendStorage.bucketName,
        region: draftConfig.backendStorage.region,
        cdnBaseUrl: draftConfig.backendStorage.cdnBaseUrl || `${originUrl}/uploads`,
        autoTranscodeResolution: '720p',
        maxFileSizeMb: draftConfig.backendStorage.maxFileSizeMb,
        allowedFormats: draftConfig.backendStorage.allowedFormats,
      },
      firebaseConfig: {
        apiKey: draftConfig.firebase.apiKey || 'YOUR_FIREBASE_API_KEY',
        authDomain: draftConfig.firebase.authDomain || 'YOUR_PROJECT.firebaseapp.com',
        projectId: draftConfig.firebase.projectId || 'YOUR_PROJECT_ID',
        storageBucket: draftConfig.firebase.storageBucket || 'YOUR_PROJECT.firebasestorage.app',
        messagingSenderId: draftConfig.firebase.messagingSenderId || 'YOUR_SENDER_ID',
        appId: draftConfig.firebase.appId || 'YOUR_APP_ID',
        measurementId: draftConfig.firebase.measurementId || '',
      },
      features: draftConfig.features,
      categories: draftConfig.categories,
      languages: draftConfig.languages,
      loginSystem: {
        allowEmailPassword: draftConfig.loginSystem.allowEmailPassword,
        allowPhoneOtp: draftConfig.loginSystem.allowPhoneOtp,
        allowGoogleLogin: draftConfig.loginSystem.allowGoogleLogin,
        allowGalleryDirectLogin: draftConfig.loginSystem.allowGalleryDirectLogin !== false,
        allowGuestMode: draftConfig.loginSystem.allowGuestMode,
      },
    },
    null,
    2
  );

  const loginBoxCode = `// MIXMEDA LOGIN MODULE (PHONE GOOGLE + PHONE GALLERY + OTP)
// 1. Add these to Google Cloud Console / Firebase Auth:
//    - Authorized Origin / Redirect URI: ${originUrl}
//    - Web Client ID: ${draftConfig.loginSystem.googleClientId || 'YOUR_WEB_CLIENT_ID.apps.googleusercontent.com'}
//    - Android Package: ${draftConfig.loginSystem.androidPackageId || 'com.mixmeda.app'}
//    - Android SHA-1: ${draftConfig.loginSystem.androidSha1 || 'ADD_YOUR_KEYSTORE_SHA1'}

// 2. Authenticate User (Google / Gallery Photo / Phone OTP / Email):
POST ${originUrl}/api/users/auth
Content-Type: application/json
{
  "mode": "google", // or "guest" (Gallery Photo), "phone", "login", "register"
  "email": "user@gmail.com",
  "displayName": "User Name",
  "avatarUrl": "/uploads/gallery_avatar.jpg",
  "provider": "Google (Firebase)"
}

// 3. Phone Gallery Photo Picker Upload:
POST ${originUrl}/api/upload (multipart/form-data field: "file")`;

  const messagesBoxCode = `// MIXMEDA DIRECT MESSAGES & REAL-TIME CHAT MODULE
// Live Sync Stream (SSE): GET ${originUrl}/api/live
// Send Message Endpoint: POST ${originUrl}/api/messages
{
  "senderId": "user_1",
  "receiverId": "user_2",
  "text": "Hello from mixmeda!"
}

// Firestore "messages" Collection Schema & Rules:
match /messages/{msgId} {
  allow read, write: if request.auth != null;
}
// Fields: { id, senderId, receiverId, text, createdAt, read }`;

  const reelsBoxCode = `// MIXMEDA SHORT REELS FEED, LIKES, COMMENTS, SHARES & 720P DOWNLOAD
// Upload & Auto-Convert ANY size video to 720p MP4:
POST ${originUrl}${draftConfig.backendStorage.uploadEndpoint || '/api/upload'}  (field: "file")
// Returns: { url: "/uploads/..._720p.mp4", thumbnailUrl: "/uploads/..._720p_thumb.jpg", width: 720, height: 1280 }

// Publish Reel:   POST ${originUrl}/api/videos
// Like / Unlike:  POST ${originUrl}/api/videos/{id}/like       { "userId": "..." }
// Add Comment:    POST ${originUrl}/api/videos/{id}/comment    { "userId": "...", "text": "..." }
// Share Count:    POST ${originUrl}/api/videos/{id}/share
// Download 720p:  GET  ${originUrl}/api/videos/{id}/file`;

  const followBoxCode = `// MIXMEDA FOLLOW / FOLLOWING & USER PROFILES MODULE
// Toggle Follow:  POST ${originUrl}/api/users/{targetUserId}/follow  { "followerId": "..." }
// Update Profile: PUT  ${originUrl}/api/users/{userId}               { displayName, username, bio, avatarUrl }

// Firestore "users" Document Fields:
{
  "id": "user_...",
  "username": "handle",
  "displayName": "Name",
  "avatarUrl": "/uploads/...",
  "followers": ["user_..."],
  "following": ["user_..."],
  "savedVideos": ["vid_..."]
}`;

  const creatorIdBoxCode = `// MIXMEDA CREATOR ACCOUNT & PERMANENT CREATOR ID (e.g. L01N00001)
// Requirement: User must be logged in & have >= 1 uploaded video.
// Apply Endpoint: POST ${originUrl}/api/users/{userId}/creator-apply
{
  "fullName": "Libin",
  "stageName": "Libin Official",
  "category": "Short Films & Acting",
  "language": "Malayalam",
  "phone": "+919876543210",
  "email": "creator@gmail.com",
  "city": "Kochi",
  "bio": "...",
  "socialLink": "https://..."
}

// Admin Approve / Reject: POST ${originUrl}/api/admin/creators/{userId}
// Body: { "decision": "approved" }  // or "rejected"
// Formula: <FirstLetter><Batch2Digits><LastLetter><5DigitUnit> (L01N00001 -> L01N99999 -> L02N00001)`;

  const discoverPromoBoxCode = JSON.stringify(
    {
      categories: draftConfig.categories,
      languages: draftConfig.languages,
      endpoints: {
        requestPromotion: `${originUrl}/api/videos/{id}/promote`,
        adminDecidePromotion: `${originUrl}/api/admin/promotions/{id}`,
        markNotificationsRead: `${originUrl}/api/notifications/read`,
      },
    },
    null,
    2
  );

  const envSnippet = `# mixmeda Backend & Storage Environment Variables
MIXMEDA_APP_NAME="${draftConfig.appName}"
PORT=3000
STORAGE_PROVIDER="${draftConfig.backendStorage.provider}"
STORAGE_BUCKET="${draftConfig.backendStorage.bucketName}"
STORAGE_REGION="${draftConfig.backendStorage.region}"
UPLOAD_ENDPOINT="${draftConfig.backendStorage.uploadEndpoint}"
CDN_BASE_URL="${draftConfig.backendStorage.cdnBaseUrl || originUrl + '/uploads'}"
MAX_UPLOAD_MB=${draftConfig.backendStorage.maxFileSizeMb}
FIREBASE_API_KEY="${draftConfig.firebase.apiKey}"
FIREBASE_PROJECT_ID="${draftConfig.firebase.projectId}"
FIREBASE_STORAGE_BUCKET="${draftConfig.firebase.storageBucket}"`;

  const firestoreRulesSnippet = `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{userId} {
      allow read: if true;
      allow write: if request.auth != null && request.auth.uid == userId;
    }
    match /videos/{videoId} {
      allow read: if true;
      allow create: if request.auth != null;
      allow update, delete: if request.auth != null;
    }
    match /messages/{msgId} {
      allow read, write: if request.auth != null;
    }
  }
}`;

  const storageRulesSnippet = `rules_version = '2';
service firebase.storage {
  match /b/{bucket}/o {
    match /videos/{allPaths=**} {
      allow read: if true;
      allow write: if request.auth != null
                   && request.resource.size < ${draftConfig.backendStorage.maxFileSizeMb} * 1024 * 1024;
    }
    match /avatars/{allPaths=**} {
      allow read: if true;
      allow write: if request.auth != null;
    }
  }
}`;

  const pendingPromotions = adminState.videos.filter((v) => v.promotionStatus === 'pending');
  const approvedPromotions = adminState.videos.filter((v) => v.promotionStatus === 'approved');
  const totalViews = adminState.videos.reduce((acc, v) => acc + v.views, 0);
  const creatorApplicants = adminState.users
    .filter((u) => u.creatorStatus && u.creatorStatus !== 'none')
    .sort((a, b) => {
      const order = { pending: 0, approved: 1, rejected: 2, none: 3 };
      return (order[a.creatorStatus || 'none'] ?? 3) - (order[b.creatorStatus || 'none'] ?? 3);
    });
  const pendingCreatorsCount = creatorApplicants.filter((u) => u.creatorStatus === 'pending').length;

  return (
    <div className="min-h-screen bg-[#0A0A0C] text-white pb-24 lg:pb-12">
      {/* Top Header */}
      <header className="sticky top-0 z-30 bg-[#0D0D10]/95 backdrop-blur-md border-b border-white/10 px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="w-9 h-9 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center text-zinc-200 shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <div className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
              CONTROL CENTER
            </div>
            <h1 className="font-display text-base sm:text-lg font-bold text-white truncate">
              {draftConfig.appName} Admin Panel
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => loadAdminState(activePasscode)}
            className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-zinc-200 flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => saveConfig(draftConfig)}
            disabled={saving}
            className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-black font-bold text-xs flex items-center gap-1.5"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'Saving...' : 'Save All'}</span>
          </button>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-5 space-y-5">
        {statusBanner && (
          <div
            className={`p-3.5 rounded-xl border text-xs font-semibold flex items-center gap-2 ${
              statusBanner.ok
                ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                : 'bg-rose-500/15 border-rose-500/30 text-rose-300'
            }`}
          >
            {statusBanner.ok ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <XCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{statusBanner.text}</span>
          </div>
        )}

        {/* Admin Navigation Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {[
            { id: 'overview' as const, label: 'Overview', icon: Layers, badge: 0 },
            { id: 'boxes' as const, label: 'All Feature Boxes & Code', icon: Code2, badge: 0 },
            {
              id: 'creators' as const,
              label: 'Creator Approvals',
              icon: ShieldCheck,
              badge: pendingCreatorsCount,
            },
            { id: 'features' as const, label: 'Feature Controls', icon: Sliders, badge: 0 },
            { id: 'firebase' as const, label: 'Firebase Connect', icon: Flame, badge: 0 },
            { id: 'storage' as const, label: 'Backend, Storage & APK', icon: Server, badge: 0 },
            { id: 'login' as const, label: 'Login & Users', icon: KeyRound, badge: 0 },
            {
              id: 'content' as const,
              label: 'Promotions & Content',
              icon: Megaphone,
              badge: pendingPromotions.length,
            },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`px-3.5 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 whitespace-nowrap shrink-0 border transition-colors ${
                  active
                    ? 'bg-amber-400 text-black border-amber-400'
                    : 'bg-[#121216] text-zinc-300 border-white/10 hover:border-white/25'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
                {item.badge > 0 && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${
                      active ? 'bg-black text-amber-400' : 'bg-amber-400 text-black'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* TAB 1: OVERVIEW */}
        {tab === 'overview' && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 tabular-nums">
              <div className="rounded-2xl bg-[#121216] border border-white/10 p-4 space-y-1">
                <div className="flex items-center justify-between text-zinc-400 text-xs">
                  <span>Total Creators</span>
                  <Users className="w-4 h-4 text-amber-400" />
                </div>
                <div className="font-display text-2xl font-bold text-white">
                  {adminState.users.length}
                </div>
              </div>
              <div className="rounded-2xl bg-[#121216] border border-white/10 p-4 space-y-1">
                <div className="flex items-center justify-between text-zinc-400 text-xs">
                  <span>Published Reels</span>
                  <Video className="w-4 h-4 text-amber-400" />
                </div>
                <div className="font-display text-2xl font-bold text-white">
                  {adminState.videos.length}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setTab('creators')}
                className="rounded-2xl bg-[#121216] border border-white/10 hover:border-amber-400/40 p-4 space-y-1 text-left transition-colors"
              >
                <div className="flex items-center justify-between text-zinc-400 text-xs">
                  <span>Pending Creator IDs</span>
                  <ShieldCheck className="w-4 h-4 text-amber-400" />
                </div>
                <div className="font-display text-2xl font-bold text-amber-400">
                  {pendingCreatorsCount}
                </div>
                <div className="text-[11px] text-zinc-500">
                  {pendingPromotions.length} promo requests pending
                </div>
              </button>
              <div className="rounded-2xl bg-[#121216] border border-white/10 p-4 space-y-1">
                <div className="flex items-center justify-between text-zinc-400 text-xs">
                  <span>Server Storage Used</span>
                  <HardDrive className="w-4 h-4 text-amber-400" />
                </div>
                <div className="font-display text-2xl font-bold text-white">
                  {(adminState.storageStats.uploadedBytes / (1024 * 1024)).toFixed(2)} MB
                </div>
                <div className="text-[11px] text-zinc-500">
                  {adminState.storageStats.uploadedFilesCount} uploaded files · {totalViews} total
                  views
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="rounded-2xl bg-[#121216] border border-white/10 p-5 space-y-4">
                <h2 className="font-display text-base font-bold text-white">
                  Brand &amp; App Identity
                </h2>
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-zinc-400 mb-1">
                      Website / App Name
                    </label>
                    <input
                      type="text"
                      value={draftConfig.appName}
                      onChange={(e) =>
                        setDraftConfig({ ...draftConfig, appName: e.target.value })
                      }
                      className="w-full h-10 px-3 rounded-xl bg-[#0A0A0C] border border-white/10 text-sm text-white focus:outline-none focus:border-amber-400"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-zinc-400 mb-1">
                      Platform Tagline
                    </label>
                    <input
                      type="text"
                      value={draftConfig.tagline}
                      onChange={(e) =>
                        setDraftConfig({ ...draftConfig, tagline: e.target.value })
                      }
                      className="w-full h-10 px-3 rounded-xl bg-[#0A0A0C] border border-white/10 text-sm text-white focus:outline-none focus:border-amber-400"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => saveConfig(draftConfig, 'Brand settings updated!')}
                    className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-black font-bold text-xs"
                  >
                    Save Brand Settings
                  </button>
                </div>
              </div>

              <div className="rounded-2xl bg-[#121216] border border-white/10 p-5 space-y-3">
                <h2 className="font-display text-base font-bold text-white">
                  Active Integrations Status
                </h2>
                <div className="space-y-2.5 text-xs">
                  <div className="p-3 rounded-xl bg-[#0A0A0C] border border-white/10 flex items-center justify-between">
                    <span className="text-zinc-300">Firebase SDK Connection</span>
                    <span
                      className={`font-bold ${
                        draftConfig.firebase.enabled && draftConfig.firebase.projectId
                          ? 'text-emerald-400'
                          : 'text-amber-400'
                      }`}
                    >
                      {draftConfig.firebase.enabled && draftConfig.firebase.projectId
                        ? `Connected (${draftConfig.firebase.projectId})`
                        : 'Configure in Firebase Tab'}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-[#0A0A0C] border border-white/10 flex items-center justify-between">
                    <span className="text-zinc-300">Video Upload Storage</span>
                    <span className="font-bold text-white">
                      {draftConfig.backendStorage.provider}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-[#0A0A0C] border border-white/10 flex items-center justify-between">
                    <span className="text-zinc-300">Follow / Following System</span>
                    <span className="font-bold text-emerald-400">
                      {draftConfig.features.enableFollowSystem ? 'Enabled' : 'Disabled'}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-[#0A0A0C] border border-white/10 flex items-center justify-between">
                    <span className="text-zinc-300">Approved Promoted Videos</span>
                    <span className="font-bold text-amber-400 tabular-nums">
                      {approvedPromotions.length} Live
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setTab('boxes')}
                  className="w-full py-2.5 px-4 rounded-xl bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/35 text-amber-300 font-bold text-xs flex items-center justify-center gap-2 transition-colors"
                >
                  <Code2 className="w-4 h-4" />
                  <span>Open All Feature Boxes &amp; Copy Code (8 Modules)</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB: ALL FEATURE BOXES & COPYABLE CODE */}
        {tab === 'boxes' && (
          <div className="space-y-5">
            <div className="rounded-2xl bg-[#121216] border border-amber-400/25 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
                  MODULAR FEATURE BOXES &amp; CODE CENTER
                </div>
                <h2 className="font-display text-lg font-bold text-white">
                  Every Feature Has Its Own Control &amp; Copy Code Box
                </h2>
                <p className="text-xs text-zinc-400">
                  Configure credentials, add categories, toggle features ON/OFF, and copy exact
                  API/Firebase/APK code for each module.
                </p>
              </div>
              <button
                type="button"
                onClick={() => saveConfig(draftConfig, 'All Feature Boxes saved!')}
                disabled={saving}
                className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-black font-bold text-xs shrink-0 flex items-center gap-1.5"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{saving ? 'Saving...' : 'Save All Boxes'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
              {/* BOX 1: PHONE GOOGLE, GALLERY & OTP LOGIN */}
              <div className="rounded-2xl bg-[#121216] border border-white/10 p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-xl bg-amber-400/15 border border-amber-400/30 flex items-center justify-center text-amber-400 shrink-0">
                      <Camera className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
                        BOX 1 · AUTHENTICATION
                      </div>
                      <h3 className="font-display text-base font-bold text-white">
                        Phone Google, Gallery &amp; OTP Login
                      </h3>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => saveConfig(draftConfig, 'Login Box saved!')}
                    className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-black font-bold text-[11px] shrink-0"
                  >
                    Save Box
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { key: 'allowGoogleLogin', label: 'Phone Google Login' },
                      { key: 'allowGalleryDirectLogin', label: 'Phone Gallery Direct' },
                      { key: 'allowPhoneOtp', label: 'Phone OTP Login' },
                      { key: 'allowEmailPassword', label: 'Email / Password' },
                    ] as const
                  ).map((item) => {
                    const active = draftConfig.loginSystem[item.key] !== false;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => {
                          const next = {
                            ...draftConfig,
                            loginSystem: {
                              ...draftConfig.loginSystem,
                              [item.key]: !active,
                            },
                          };
                          setDraftConfig(next);
                          saveConfig(next, `${item.label} ${!active ? 'ON' : 'OFF'}`);
                        }}
                        className={`p-2.5 rounded-xl border flex items-center justify-between text-xs font-bold ${
                          active
                            ? 'bg-amber-400/10 border-amber-400/35 text-white'
                            : 'bg-[#0A0A0C] border-white/10 text-zinc-400'
                        }`}
                      >
                        <span className="truncate">{item.label}</span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] ${
                            active ? 'bg-amber-400 text-black' : 'bg-zinc-800 text-zinc-400'
                          }`}
                        >
                          {active ? 'ON' : 'OFF'}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                      Google Web Client ID (Required for direct Phone Google login)
                    </label>
                    <input
                      type="text"
                      value={draftConfig.loginSystem.googleClientId || ''}
                      onChange={(e) =>
                        setDraftConfig({
                          ...draftConfig,
                          loginSystem: {
                            ...draftConfig.loginSystem,
                            googleClientId: e.target.value,
                          },
                        })
                      }
                      placeholder="992031225793-xxxx.apps.googleusercontent.com"
                      className="w-full h-9 px-3 rounded-xl bg-[#0A0A0C] border border-white/10 text-xs font-mono-code text-white focus:outline-none focus:border-amber-400"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                      Android Package ID
                    </label>
                    <input
                      type="text"
                      value={draftConfig.loginSystem.androidPackageId || ''}
                      onChange={(e) =>
                        setDraftConfig({
                          ...draftConfig,
                          loginSystem: {
                            ...draftConfig.loginSystem,
                            androidPackageId: e.target.value,
                          },
                        })
                      }
                      placeholder="com.mixmeda.app"
                      className="w-full h-9 px-3 rounded-xl bg-[#0A0A0C] border border-white/10 text-xs font-mono-code text-white focus:outline-none focus:border-amber-400"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                      Android Keystore SHA-1
                    </label>
                    <input
                      type="text"
                      value={draftConfig.loginSystem.androidSha1 || ''}
                      onChange={(e) =>
                        setDraftConfig({
                          ...draftConfig,
                          loginSystem: {
                            ...draftConfig.loginSystem,
                            androidSha1: e.target.value,
                          },
                        })
                      }
                      placeholder="AA:BB:CC:..."
                      className="w-full h-9 px-3 rounded-xl bg-[#0A0A0C] border border-white/10 text-xs font-mono-code text-white focus:outline-none focus:border-amber-400"
                    />
                  </div>
                </div>

                <CopyBox
                  title="Copy Login Module Code & Endpoints"
                  subtitle="Phone Google + Gallery Picker + Auth API payload"
                  icon={<KeyRound className="w-4 h-4 text-amber-400" />}
                  content={loginBoxCode}
                  copied={copiedKey === 'box_login'}
                  onCopy={() => handleCopy('box_login', loginBoxCode)}
                />
              </div>

              {/* BOX 2: VIDEO STORAGE & AUTO-720P CONVERTER */}
              <div className="rounded-2xl bg-[#121216] border border-white/10 p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-xl bg-amber-400/15 border border-amber-400/30 flex items-center justify-center text-amber-400 shrink-0">
                      <HardDrive className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
                        BOX 2 · MEDIA STORAGE &amp; 720P
                      </div>
                      <h3 className="font-display text-base font-bold text-white">
                        Video Storage &amp; Auto-720p Converter
                      </h3>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => saveConfig(draftConfig, 'Storage Box saved!')}
                    className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-black font-bold text-[11px] shrink-0"
                  >
                    Save Box
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                      Storage Provider
                    </label>
                    <select
                      value={draftConfig.backendStorage.provider}
                      onChange={(e) =>
                        setDraftConfig({
                          ...draftConfig,
                          backendStorage: {
                            ...draftConfig.backendStorage,
                            provider: e.target.value as StorageProvider,
                          },
                        })
                      }
                      className="w-full h-9 px-2.5 rounded-xl bg-[#0A0A0C] border border-white/10 text-xs text-white focus:outline-none focus:border-amber-400"
                    >
                      <option value="local-server">Local Express Server (/uploads)</option>
                      <option value="firebase-storage">Firebase Storage</option>
                      <option value="cloudflare-r2">Cloudflare R2</option>
                      <option value="aws-s3">AWS S3 Bucket</option>
                      <option value="cloudinary">Cloudinary Video</option>
                      <option value="custom-rest">Custom REST Upload Server</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                      Bucket Name
                    </label>
                    <input
                      type="text"
                      value={draftConfig.backendStorage.bucketName}
                      onChange={(e) =>
                        setDraftConfig({
                          ...draftConfig,
                          backendStorage: {
                            ...draftConfig.backendStorage,
                            bucketName: e.target.value,
                          },
                        })
                      }
                      className="w-full h-9 px-3 rounded-xl bg-[#0A0A0C] border border-white/10 text-xs font-mono-code text-white focus:outline-none focus:border-amber-400"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                      Backend Server Base URL
                    </label>
                    <input
                      type="text"
                      value={draftConfig.backendStorage.serverBaseUrl}
                      onChange={(e) =>
                        setDraftConfig({
                          ...draftConfig,
                          backendStorage: {
                            ...draftConfig.backendStorage,
                            serverBaseUrl: e.target.value,
                          },
                        })
                      }
                      placeholder={originUrl}
                      className="w-full h-9 px-3 rounded-xl bg-[#0A0A0C] border border-white/10 text-xs font-mono-code text-white focus:outline-none focus:border-amber-400"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                      Upload Endpoint &amp; Region
                    </label>
                    <div className="grid grid-cols-2 gap-1.5">
                      <input
                        type="text"
                        value={draftConfig.backendStorage.uploadEndpoint}
                        onChange={(e) =>
                          setDraftConfig({
                            ...draftConfig,
                            backendStorage: {
                              ...draftConfig.backendStorage,
                              uploadEndpoint: e.target.value,
                            },
                          })
                        }
                        placeholder="/api/upload"
                        className="w-full h-9 px-2.5 rounded-xl bg-[#0A0A0C] border border-white/10 text-xs font-mono-code text-white focus:outline-none"
                      />
                      <input
                        type="text"
                        value={draftConfig.backendStorage.region}
                        onChange={(e) =>
                          setDraftConfig({
                            ...draftConfig,
                            backendStorage: {
                              ...draftConfig.backendStorage,
                              region: e.target.value,
                            },
                          })
                        }
                        placeholder="asia-south1"
                        className="w-full h-9 px-2.5 rounded-xl bg-[#0A0A0C] border border-white/10 text-xs font-mono-code text-white focus:outline-none"
                      />
                    </div>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                      CDN / Public Media URL
                    </label>
                    <input
                      type="text"
                      value={draftConfig.backendStorage.cdnBaseUrl}
                      onChange={(e) =>
                        setDraftConfig({
                          ...draftConfig,
                          backendStorage: {
                            ...draftConfig.backendStorage,
                            cdnBaseUrl: e.target.value,
                          },
                        })
                      }
                      placeholder={`${originUrl}/uploads`}
                      className="w-full h-9 px-3 rounded-xl bg-[#0A0A0C] border border-white/10 text-xs font-mono-code text-white focus:outline-none focus:border-amber-400"
                    />
                  </div>
                </div>

                <CopyBox
                  title="Copy Storage Folders, CORS & Auto-720p Setup"
                  subtitle="Required bucket folders, CORS JSON & upload endpoint"
                  icon={<Video className="w-4 h-4 text-amber-400" />}
                  content={storageChecklistText}
                  copied={copiedKey === 'box_storage'}
                  onCopy={() => handleCopy('box_storage', storageChecklistText)}
                />
              </div>

              {/* BOX 3: DIRECT MESSAGES & REAL-TIME CHAT */}
              <div className="rounded-2xl bg-[#121216] border border-white/10 p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-xl bg-amber-400/15 border border-amber-400/30 flex items-center justify-center text-amber-400 shrink-0">
                      <MessageCircle className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
                        BOX 3 · MESSAGING
                      </div>
                      <h3 className="font-display text-base font-bold text-white">
                        Direct Messages &amp; Real-Time Chat
                      </h3>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const next = {
                        ...draftConfig,
                        features: {
                          ...draftConfig.features,
                          enableDirectMessages: !draftConfig.features.enableDirectMessages,
                        },
                      };
                      setDraftConfig(next);
                      saveConfig(
                        next,
                        `Direct Messages ${next.features.enableDirectMessages ? 'ON' : 'OFF'}`
                      );
                    }}
                    className={`px-3 py-1.5 rounded-lg text-[11px] font-bold shrink-0 ${
                      draftConfig.features.enableDirectMessages
                        ? 'bg-amber-400 text-black'
                        : 'bg-zinc-800 text-zinc-400'
                    }`}
                  >
                    {draftConfig.features.enableDirectMessages ? 'ON' : 'OFF'}
                  </button>
                </div>

                <div className="p-3 rounded-xl bg-[#0A0A0C] border border-white/10 text-xs text-zinc-300 space-y-1">
                  <div className="font-semibold text-white">What needs to be connected:</div>
                  <p className="text-[11px] text-zinc-400">
                    Real-time SSE channel (<code className="text-amber-300">/api/live</code>) and
                    Firestore <code className="text-amber-300">messages</code> collection for
                    creator-to-creator inbox &amp; instant delivery.
                  </p>
                </div>

                <CopyBox
                  title="Copy Messages API & Firestore Rules"
                  subtitle="Send/receive REST payload, SSE stream & Firestore rules"
                  icon={<MessageCircle className="w-4 h-4 text-amber-400" />}
                  content={messagesBoxCode}
                  copied={copiedKey === 'box_messages'}
                  onCopy={() => handleCopy('box_messages', messagesBoxCode)}
                />
              </div>

              {/* BOX 4: SHORT REELS, LIKES, COMMENTS, SHARES & 720P DOWNLOAD */}
              <div className="rounded-2xl bg-[#121216] border border-white/10 p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-xl bg-amber-400/15 border border-amber-400/30 flex items-center justify-center text-amber-400 shrink-0">
                      <Heart className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
                        BOX 4 · REELS &amp; INTERACTIONS
                      </div>
                      <h3 className="font-display text-base font-bold text-white">
                        Reels, Likes, Comments, Shares &amp; 720p Download
                      </h3>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {(
                    [
                      { key: 'enableVideoUploads', label: 'Uploads (+)' },
                      { key: 'enableLikes', label: 'Likes' },
                      { key: 'enableComments', label: 'Comments' },
                      { key: 'enableShares', label: 'Shares' },
                      { key: 'enableDownloads', label: '720p Download' },
                    ] as const
                  ).map((item) => {
                    const active = draftConfig.features[item.key];
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => {
                          const next = {
                            ...draftConfig,
                            features: { ...draftConfig.features, [item.key]: !active },
                          };
                          setDraftConfig(next);
                          saveConfig(next, `${item.label} ${!active ? 'ON' : 'OFF'}`);
                        }}
                        className={`p-2 rounded-xl border flex items-center justify-between text-[11px] font-bold ${
                          active
                            ? 'bg-amber-400/10 border-amber-400/35 text-white'
                            : 'bg-[#0A0A0C] border-white/10 text-zinc-400'
                        }`}
                      >
                        <span className="truncate">{item.label}</span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] ${
                            active ? 'bg-amber-400 text-black' : 'bg-zinc-800 text-zinc-400'
                          }`}
                        >
                          {active ? 'ON' : 'OFF'}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <CopyBox
                  title="Copy Reels Upload (720p), Interactions & Download API"
                  subtitle="Auto-720p transcode upload, like, comment, share & MP4 download"
                  icon={<Heart className="w-4 h-4 text-amber-400" />}
                  content={reelsBoxCode}
                  copied={copiedKey === 'box_reels'}
                  onCopy={() => handleCopy('box_reels', reelsBoxCode)}
                />
              </div>

              {/* BOX 5: FOLLOW / FOLLOWING & USER PROFILES */}
              <div className="rounded-2xl bg-[#121216] border border-white/10 p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-xl bg-amber-400/15 border border-amber-400/30 flex items-center justify-center text-amber-400 shrink-0">
                      <UserPlus className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
                        BOX 5 · SOCIAL GRAPH
                      </div>
                      <h3 className="font-display text-base font-bold text-white">
                        Follow / Following &amp; Creator Profiles
                      </h3>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { key: 'enableFollowSystem', label: 'Follow / Following' },
                      { key: 'enableVerifiedBadges', label: 'Verified Badges' },
                    ] as const
                  ).map((item) => {
                    const active = draftConfig.features[item.key];
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => {
                          const next = {
                            ...draftConfig,
                            features: { ...draftConfig.features, [item.key]: !active },
                          };
                          setDraftConfig(next);
                          saveConfig(next, `${item.label} ${!active ? 'ON' : 'OFF'}`);
                        }}
                        className={`p-2.5 rounded-xl border flex items-center justify-between text-xs font-bold ${
                          active
                            ? 'bg-amber-400/10 border-amber-400/35 text-white'
                            : 'bg-[#0A0A0C] border-white/10 text-zinc-400'
                        }`}
                      >
                        <span className="truncate">{item.label}</span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] ${
                            active ? 'bg-amber-400 text-black' : 'bg-zinc-800 text-zinc-400'
                          }`}
                        >
                          {active ? 'ON' : 'OFF'}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <CopyBox
                  title="Copy Follow & Profile Sync Code"
                  subtitle="Toggle follow, update profile & Firestore users schema"
                  icon={<UserPlus className="w-4 h-4 text-amber-400" />}
                  content={followBoxCode}
                  copied={copiedKey === 'box_follow'}
                  onCopy={() => handleCopy('box_follow', followBoxCode)}
                />
              </div>

              {/* BOX 6: CREATOR ACCOUNT & PERMANENT CREATOR ID */}
              <div className="rounded-2xl bg-[#121216] border border-white/10 p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-xl bg-amber-400/15 border border-amber-400/30 flex items-center justify-center text-amber-400 shrink-0">
                      <Sparkles className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
                        BOX 6 · CREATOR STUDIO &amp; ID
                      </div>
                      <h3 className="font-display text-base font-bold text-white">
                        Creator Account &amp; Permanent Creator ID
                      </h3>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTab('creators')}
                    className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-amber-300 font-bold text-[11px] shrink-0"
                  >
                    Queue ({pendingCreatorsCount})
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { key: 'enableCreatorWallet', label: 'Creator Wallet (₹)' },
                      { key: 'enableSeries', label: 'MixMeda Series' },
                    ] as const
                  ).map((item) => {
                    const active = draftConfig.features[item.key];
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => {
                          const next = {
                            ...draftConfig,
                            features: { ...draftConfig.features, [item.key]: !active },
                          };
                          setDraftConfig(next);
                          saveConfig(next, `${item.label} ${!active ? 'ON' : 'OFF'}`);
                        }}
                        className={`p-2.5 rounded-xl border flex items-center justify-between text-xs font-bold ${
                          active
                            ? 'bg-amber-400/10 border-amber-400/35 text-white'
                            : 'bg-[#0A0A0C] border-white/10 text-zinc-400'
                        }`}
                      >
                        <span className="truncate">{item.label}</span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] ${
                            active ? 'bg-amber-400 text-black' : 'bg-zinc-800 text-zinc-400'
                          }`}
                        >
                          {active ? 'ON' : 'OFF'}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <CopyBox
                  title="Copy Creator Application & Permanent ID Code"
                  subtitle="Auto-generated ID format (e.g. L01N00001) & approval API"
                  icon={<Sparkles className="w-4 h-4 text-amber-400" />}
                  content={creatorIdBoxCode}
                  copied={copiedKey === 'box_creator'}
                  onCopy={() => handleCopy('box_creator', creatorIdBoxCode)}
                />
              </div>

              {/* BOX 7: CATEGORIES, LANGUAGES, PROMOTIONS & NOTIFICATIONS */}
              <div className="rounded-2xl bg-[#121216] border border-white/10 p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-xl bg-amber-400/15 border border-amber-400/30 flex items-center justify-center text-amber-400 shrink-0">
                      <Megaphone className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
                        BOX 7 · DISCOVER &amp; PROMOTIONS
                      </div>
                      <h3 className="font-display text-base font-bold text-white">
                        Categories, Languages, Promotions &amp; Alerts
                      </h3>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { key: 'enablePromotions', label: 'Video Promotions' },
                      { key: 'enableNotifications', label: 'Notifications Bell' },
                    ] as const
                  ).map((item) => {
                    const active = draftConfig.features[item.key];
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => {
                          const next = {
                            ...draftConfig,
                            features: { ...draftConfig.features, [item.key]: !active },
                          };
                          setDraftConfig(next);
                          saveConfig(next, `${item.label} ${!active ? 'ON' : 'OFF'}`);
                        }}
                        className={`p-2.5 rounded-xl border flex items-center justify-between text-xs font-bold ${
                          active
                            ? 'bg-amber-400/10 border-amber-400/35 text-white'
                            : 'bg-[#0A0A0C] border-white/10 text-zinc-400'
                        }`}
                      >
                        <span className="truncate">{item.label}</span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] ${
                            active ? 'bg-amber-400 text-black' : 'bg-zinc-800 text-zinc-400'
                          }`}
                        >
                          {active ? 'ON' : 'OFF'}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Inline Add Category & Language */}
                <div className="p-3 rounded-xl bg-[#0A0A0C] border border-white/10 space-y-2.5">
                  <div className="text-[11px] font-bold text-zinc-300">
                    Categories ({draftConfig.categories.length})
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {draftConfig.categories.map((cat) => (
                      <span
                        key={cat}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#121216] border border-white/10 text-[11px] text-zinc-200"
                      >
                        <span>{cat}</span>
                        {cat !== 'All' && (
                          <button
                            type="button"
                            onClick={() => {
                              const next = {
                                ...draftConfig,
                                categories: draftConfig.categories.filter((c) => c !== cat),
                              };
                              setDraftConfig(next);
                              saveConfig(next, 'Category removed');
                            }}
                            className="text-zinc-500 hover:text-rose-400"
                          >
                            ×
                          </button>
                        )}
                      </span>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newCategory}
                      onChange={(e) => setNewCategory(e.target.value)}
                      placeholder="Add new category..."
                      className="flex-1 h-8 px-2.5 rounded-lg bg-[#121216] border border-white/10 text-xs text-white"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newCategory.trim()) return;
                        const next = {
                          ...draftConfig,
                          categories: [...draftConfig.categories, newCategory.trim()],
                        };
                        setDraftConfig(next);
                        setNewCategory('');
                        saveConfig(next, 'Category added');
                      }}
                      className="px-3 h-8 rounded-lg bg-amber-400 text-black font-bold text-xs flex items-center gap-1"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Add</span>
                    </button>
                  </div>

                  <div className="text-[11px] font-bold text-zinc-300 pt-1">
                    Languages ({draftConfig.languages.length})
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {draftConfig.languages.map((lang) => (
                      <span
                        key={lang}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#121216] border border-white/10 text-[11px] text-zinc-200"
                      >
                        <span>{lang}</span>
                        <button
                          type="button"
                          onClick={() => {
                            const next = {
                              ...draftConfig,
                              languages: draftConfig.languages.filter((l) => l !== lang),
                            };
                            setDraftConfig(next);
                            saveConfig(next, 'Language removed');
                          }}
                          className="text-zinc-500 hover:text-rose-400"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newLanguage}
                      onChange={(e) => setNewLanguage(e.target.value)}
                      placeholder="Add new language..."
                      className="flex-1 h-8 px-2.5 rounded-lg bg-[#121216] border border-white/10 text-xs text-white"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newLanguage.trim()) return;
                        const next = {
                          ...draftConfig,
                          languages: [...draftConfig.languages, newLanguage.trim()],
                        };
                        setDraftConfig(next);
                        setNewLanguage('');
                        saveConfig(next, 'Language added');
                      }}
                      className="px-3 h-8 rounded-lg bg-amber-400 text-black font-bold text-xs flex items-center gap-1"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Add</span>
                    </button>
                  </div>
                </div>

                <CopyBox
                  title="Copy Categories, Languages & Promotion Config JSON"
                  subtitle="Active categories, languages & promotion approval APIs"
                  icon={<Megaphone className="w-4 h-4 text-amber-400" />}
                  content={discoverPromoBoxCode}
                  copied={copiedKey === 'box_discover'}
                  onCopy={() => handleCopy('box_discover', discoverPromoBoxCode)}
                />
              </div>

              {/* BOX 8: ANDROID APK, FIREBASE & SERVER MASTER CONFIG */}
              <div className="rounded-2xl bg-[#121216] border border-white/10 p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-xl bg-amber-400/15 border border-amber-400/30 flex items-center justify-center text-amber-400 shrink-0">
                      <Smartphone className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
                        BOX 8 · APK &amp; MASTER BACKEND
                      </div>
                      <h3 className="font-display text-base font-bold text-white">
                        Android APK, Firebase &amp; Server Bundle
                      </h3>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTab('firebase')}
                    className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-amber-300 font-bold text-[11px] flex items-center gap-1 shrink-0"
                  >
                    <Flame className="w-3.5 h-3.5" />
                    <span>Firebase Box</span>
                  </button>
                </div>

                <CopyBox
                  title="Copy Master Android APK JSON Config"
                  subtitle="Includes all endpoints, Google OAuth, Firebase, 720p upload, categories"
                  icon={<Smartphone className="w-4 h-4 text-amber-400" />}
                  content={apkConfigJson}
                  copied={copiedKey === 'box_apk'}
                  onCopy={() => handleCopy('box_apk', apkConfigJson)}
                />

                <CopyBox
                  title="Copy Server .env Variables"
                  subtitle="Copy for your external Node.js / cloud server"
                  icon={<Server className="w-4 h-4 text-amber-400" />}
                  content={envSnippet}
                  copied={copiedKey === 'box_env'}
                  onCopy={() => handleCopy('box_env', envSnippet)}
                />
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: FEATURE CONTROLS */}
        {tab === 'features' && (
          <div className="rounded-2xl bg-[#121216] border border-white/10 p-5 space-y-4">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div>
                <h2 className="font-display text-base font-bold text-white">
                  Full Feature Control Switches
                </h2>
                <p className="text-xs text-zinc-400">
                  Turn any feature ON or OFF across the entire mixmeda website in real time.
                </p>
              </div>
              <button
                type="button"
                onClick={() => saveConfig(draftConfig, 'Feature switches updated!')}
                className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-black font-bold text-xs"
              >
                Apply Feature Changes
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {(
                [
                  {
                    key: 'enableFollowSystem',
                    label: 'Follow / Following System',
                    desc: 'Allow creators to follow/unfollow and browse Following feed',
                  },
                  {
                    key: 'enableLikes',
                    label: 'Video Likes & Double-Tap',
                    desc: 'Heart reactions on reels and liked tab',
                  },
                  {
                    key: 'enableComments',
                    label: 'Comments & Quick Reply Bar',
                    desc: 'Bottom comment bar and slide-up comments sheet',
                  },
                  {
                    key: 'enableShares',
                    label: 'Share Reels & Profiles',
                    desc: 'Share counter and copy-link / Web Share',
                  },
                  {
                    key: 'enableDownloads',
                    label: 'Video Download Button',
                    desc: 'Let viewers download uploaded video files',
                  },
                  {
                    key: 'enableDirectMessages',
                    label: 'Direct Messages (Chat)',
                    desc: 'Creator-to-creator messaging inbox tab',
                  },
                  {
                    key: 'enableVideoUploads',
                    label: 'Video & Photo Uploads (+)',
                    desc: 'Central + upload button and gallery picker',
                  },
                  {
                    key: 'enablePromotions',
                    label: 'Video Promotions & Boost',
                    desc: 'Promote button and Discover Promoted Videos',
                  },
                  {
                    key: 'enableSeries',
                    label: 'MixMeda Series Playlists',
                    desc: 'Multi-episode creator series on profiles',
                  },
                  {
                    key: 'enableCreatorWallet',
                    label: 'Creator Wallet (₹)',
                    desc: 'Show creator wallet balance pill on profile',
                  },
                  {
                    key: 'enableVerifiedBadges',
                    label: 'Verified & Rising Star Badges',
                    desc: 'Display creator verification badges',
                  },
                  {
                    key: 'enableNotifications',
                    label: 'Notifications Bell',
                    desc: 'Show activity bell across top headers',
                  },
                  {
                    key: 'requireLoginToPost',
                    label: 'Require Login to Upload',
                    desc: 'Guests must sign in before uploading videos',
                  },
                  {
                    key: 'requireLoginToInteract',
                    label: 'Require Login to Like/Follow',
                    desc: 'Guests must sign in before liking or following',
                  },
                  {
                    key: 'maintenanceMode',
                    label: 'Maintenance Mode',
                    desc: 'Show maintenance notice to non-admin visitors',
                  },
                ] as const
              ).map((item) => {
                const enabled = draftConfig.features[item.key];
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => {
                      const next = {
                        ...draftConfig,
                        features: {
                          ...draftConfig.features,
                          [item.key]: !enabled,
                        },
                      };
                      setDraftConfig(next);
                      saveConfig(next, `${item.label} ${!enabled ? 'enabled' : 'disabled'}`);
                    }}
                    className={`p-3.5 rounded-xl border text-left transition-colors flex items-start justify-between gap-3 ${
                      enabled
                        ? 'bg-amber-400/10 border-amber-400/35'
                        : 'bg-[#0A0A0C] border-white/10'
                    }`}
                  >
                    <div>
                      <div className="text-xs font-bold text-white">{item.label}</div>
                      <div className="text-[11px] text-zinc-400 mt-0.5 leading-snug">
                        {item.desc}
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase shrink-0 ${
                        enabled ? 'bg-amber-400 text-black' : 'bg-zinc-800 text-zinc-400'
                      }`}
                    >
                      {enabled ? 'ON' : 'OFF'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 3: FIREBASE CONNECT BOX */}
        {tab === 'firebase' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 rounded-2xl bg-[#121216] border border-white/10 p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
                    FIREBASE CONFIGURATION BOX
                  </div>
                  <h2 className="font-display text-lg font-bold text-white">
                    Connect Your Firebase Project
                  </h2>
                </div>
                <label className="flex items-center gap-2 text-xs font-bold text-white cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draftConfig.firebase.enabled}
                    onChange={(e) =>
                      setDraftConfig({
                        ...draftConfig,
                        firebase: { ...draftConfig.firebase, enabled: e.target.checked },
                      })
                    }
                    className="w-4 h-4 accent-amber-400"
                  />
                  <span>Enable Firebase</span>
                </label>
              </div>

              {/* Quick Paste Snippet */}
              <div className="p-3.5 rounded-xl bg-[#0A0A0C] border border-amber-400/25 space-y-2">
                <label className="block text-xs font-bold text-amber-400">
                  Quick Paste: Paste your Firebase SDK Config Object here
                </label>
                <textarea
                  value={firebaseSnippet}
                  onChange={(e) => setFirebaseSnippet(e.target.value)}
                  rows={3}
                  placeholder={`const firebaseConfig = {\n  apiKey: "AIza...",\n  authDomain: "your-app.firebaseapp.com",\n  projectId: "your-app",\n  storageBucket: "your-app.firebasestorage.app",\n  messagingSenderId: "123456",\n  appId: "1:123:web:abc"\n};`}
                  className="w-full p-2.5 rounded-lg bg-[#121216] border border-white/10 text-[11px] font-mono-code text-zinc-200 placeholder:text-zinc-600 focus:outline-none focus:border-amber-400"
                />
                <button
                  type="button"
                  onClick={() => {
                    const parsed = parseFirebaseSnippet(firebaseSnippet);
                    if (parsed) {
                      setDraftConfig({
                        ...draftConfig,
                        firebase: { ...draftConfig.firebase, ...parsed, enabled: true },
                      });
                      setFirebaseTestResult({
                        ok: true,
                        text: 'Fields auto-filled from pasted config! Click Save & Connect.',
                      });
                    } else {
                      setFirebaseTestResult({
                        ok: false,
                        text: 'Could not detect apiKey / projectId in pasted text.',
                      });
                    }
                  }}
                  className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold text-white"
                >
                  Auto-Fill Named Fields Below
                </button>
              </div>

              {/* Named Fields */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(
                  [
                    { field: 'apiKey', label: 'apiKey (Web API Key)', placeholder: 'AIzaSy...' },
                    {
                      field: 'authDomain',
                      label: 'authDomain (Auth Domain)',
                      placeholder: 'mixmeda.firebaseapp.com',
                    },
                    {
                      field: 'projectId',
                      label: 'projectId (Project ID)',
                      placeholder: 'mixmeda-prod',
                    },
                    {
                      field: 'storageBucket',
                      label: 'storageBucket (Video Storage Bucket)',
                      placeholder: 'mixmeda-prod.firebasestorage.app',
                    },
                    {
                      field: 'messagingSenderId',
                      label: 'messagingSenderId (Sender ID)',
                      placeholder: '992031225793',
                    },
                    {
                      field: 'appId',
                      label: 'appId (Web App ID)',
                      placeholder: '1:992031:web:abcd1234',
                    },
                    {
                      field: 'measurementId',
                      label: 'measurementId (Analytics - Optional)',
                      placeholder: 'G-XXXXXXXXXX',
                    },
                    {
                      field: 'databaseURL',
                      label: 'databaseURL (RTDB - Optional)',
                      placeholder: 'https://mixmeda.firebaseio.com',
                    },
                  ] as const
                ).map((item) => (
                  <div key={item.field}>
                    <label className="block text-[11px] font-semibold text-zinc-300 mb-1">
                      {item.label}
                    </label>
                    <input
                      type="text"
                      value={draftConfig.firebase[item.field]}
                      onChange={(e) =>
                        setDraftConfig({
                          ...draftConfig,
                          firebase: { ...draftConfig.firebase, [item.field]: e.target.value },
                        })
                      }
                      placeholder={item.placeholder}
                      className="w-full h-10 px-3 rounded-xl bg-[#0A0A0C] border border-white/10 text-xs font-mono-code text-white placeholder:text-zinc-600 focus:outline-none focus:border-amber-400"
                    />
                  </div>
                ))}
              </div>

              {/* Service Switches */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {(
                  [
                    { key: 'useFirebaseAuth', label: 'Use Firebase Auth' },
                    { key: 'useFirestoreSync', label: 'Use Firestore DB' },
                    { key: 'useFirebaseStorage', label: 'Use Firebase Storage' },
                  ] as const
                ).map((sw) => (
                  <label
                    key={sw.key}
                    className="p-2.5 rounded-xl bg-[#0A0A0C] border border-white/10 flex items-center justify-between text-xs font-semibold text-zinc-200 cursor-pointer"
                  >
                    <span>{sw.label}</span>
                    <input
                      type="checkbox"
                      checked={draftConfig.firebase[sw.key]}
                      onChange={(e) =>
                        setDraftConfig({
                          ...draftConfig,
                          firebase: { ...draftConfig.firebase, [sw.key]: e.target.checked },
                        })
                      }
                      className="w-4 h-4 accent-amber-400"
                    />
                  </label>
                ))}
              </div>

              {firebaseTestResult && (
                <div
                  className={`p-3 rounded-xl border text-xs ${
                    firebaseTestResult.ok
                      ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                      : 'bg-amber-400/15 border-amber-400/30 text-amber-300'
                  }`}
                >
                  {firebaseTestResult.text}
                </div>
              )}

              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={async () => {
                    const updated = {
                      ...draftConfig,
                      firebase: { ...draftConfig.firebase, enabled: true },
                    };
                    setDraftConfig(updated);
                    await saveConfig(updated, 'Firebase configuration saved!');
                    const res = await initDynamicFirebase(updated.firebase);
                    setFirebaseTestResult({ ok: res.ok, text: res.message });
                  }}
                  className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-black font-bold text-xs"
                >
                  Save &amp; Connect Firebase
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const res = await testFirebaseConnection(draftConfig.firebase);
                    setFirebaseTestResult({ ok: res.ok, text: res.message });
                  }}
                  className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white font-bold text-xs"
                >
                  Test Connection
                </button>
              </div>
            </div>

            {/* Right Column: What to Add in Firebase + Copyable Rules */}
            <div className="lg:col-span-5 space-y-4">
              <div className="rounded-2xl bg-[#121216] border border-white/10 p-5 space-y-3">
                <div className="flex items-center gap-2 text-amber-400 text-xs font-bold uppercase tracking-wider">
                  <Database className="w-4 h-4" />
                  <span>What to Enable in Firebase Console</span>
                </div>
                <ul className="space-y-2 text-xs text-zinc-300">
                  <li className="p-2.5 rounded-xl bg-[#0A0A0C] border border-white/10">
                    <span className="font-bold text-white">1. Authentication &rarr; Sign-in method:</span>{' '}
                    Enable <span className="text-amber-400">Email/Password</span>,{' '}
                    <span className="text-amber-400">Phone</span>, and{' '}
                    <span className="text-amber-400">Google</span>.
                  </li>
                  <li className="p-2.5 rounded-xl bg-[#0A0A0C] border border-white/10">
                    <span className="font-bold text-white">2. Authorized Domain (Copy &amp; Add):</span>
                    <div className="mt-1.5 flex items-center justify-between gap-2 bg-[#121216] px-2.5 py-1.5 rounded-lg border border-white/10">
                      <code className="text-[11px] font-mono-code text-amber-300 truncate">
                        {currentHostname}
                      </code>
                      <button
                        type="button"
                        onClick={() => handleCopy('domain', currentHostname)}
                        className="text-[11px] font-bold text-amber-400 shrink-0 flex items-center gap-1"
                      >
                        <ClipboardCopy className="w-3 h-3" />
                        {copiedKey === 'domain' ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                  </li>
                  <li className="p-2.5 rounded-xl bg-[#0A0A0C] border border-white/10">
                    <span className="font-bold text-white">3. Cloud Firestore &amp; Storage:</span>{' '}
                    Create Firestore database &amp; Firebase Storage bucket for video uploads.
                  </li>
                </ul>
              </div>

              <CopyBox
                title="Copyable Firestore Rules (firestore.rules)"
                content={firestoreRulesSnippet}
                copied={copiedKey === 'fsrules'}
                onCopy={() => handleCopy('fsrules', firestoreRulesSnippet)}
              />

              <CopyBox
                title="Copyable Storage Rules (storage.rules)"
                content={storageRulesSnippet}
                copied={copiedKey === 'strules'}
                onCopy={() => handleCopy('strules', storageRulesSnippet)}
              />
            </div>
          </div>
        )}

        {/* TAB 4: BACKEND SERVER, STORAGE & APK COPY BOXES */}
        {tab === 'storage' && (
          <div className="space-y-5">
            <div className="rounded-2xl bg-[#121216] border border-white/10 p-5 space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
                    BACKEND SERVER &amp; VIDEO STORAGE
                  </div>
                  <h2 className="font-display text-lg font-bold text-white">
                    Configure Storage &amp; Upload Server
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => saveConfig(draftConfig, 'Backend & storage settings saved!')}
                  className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-black font-bold text-xs"
                >
                  Save Storage Config
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-300 mb-1">
                    Storage Provider
                  </label>
                  <select
                    value={draftConfig.backendStorage.provider}
                    onChange={(e) =>
                      setDraftConfig({
                        ...draftConfig,
                        backendStorage: {
                          ...draftConfig.backendStorage,
                          provider: e.target.value as StorageProvider,
                        },
                      })
                    }
                    className="w-full h-10 px-3 rounded-xl bg-[#0A0A0C] border border-white/10 text-xs text-white focus:outline-none focus:border-amber-400"
                  >
                    <option value="local-server">Local Express Server (/uploads)</option>
                    <option value="firebase-storage">Firebase Storage</option>
                    <option value="cloudflare-r2">Cloudflare R2</option>
                    <option value="aws-s3">AWS S3 Bucket</option>
                    <option value="cloudinary">Cloudinary Video</option>
                    <option value="custom-rest">Custom REST Upload Server</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-zinc-300 mb-1">
                    Backend Server Base URL
                  </label>
                  <input
                    type="text"
                    value={draftConfig.backendStorage.serverBaseUrl}
                    onChange={(e) =>
                      setDraftConfig({
                        ...draftConfig,
                        backendStorage: {
                          ...draftConfig.backendStorage,
                          serverBaseUrl: e.target.value,
                        },
                      })
                    }
                    placeholder={originUrl}
                    className="w-full h-10 px-3 rounded-xl bg-[#0A0A0C] border border-white/10 text-xs font-mono-code text-white placeholder:text-zinc-600 focus:outline-none focus:border-amber-400"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-zinc-300 mb-1">
                    Video Upload Endpoint
                  </label>
                  <input
                    type="text"
                    value={draftConfig.backendStorage.uploadEndpoint}
                    onChange={(e) =>
                      setDraftConfig({
                        ...draftConfig,
                        backendStorage: {
                          ...draftConfig.backendStorage,
                          uploadEndpoint: e.target.value,
                        },
                      })
                    }
                    placeholder="/api/upload"
                    className="w-full h-10 px-3 rounded-xl bg-[#0A0A0C] border border-white/10 text-xs font-mono-code text-white focus:outline-none focus:border-amber-400"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-zinc-300 mb-1">
                    CDN / Public Media URL
                  </label>
                  <input
                    type="text"
                    value={draftConfig.backendStorage.cdnBaseUrl}
                    onChange={(e) =>
                      setDraftConfig({
                        ...draftConfig,
                        backendStorage: {
                          ...draftConfig.backendStorage,
                          cdnBaseUrl: e.target.value,
                        },
                      })
                    }
                    placeholder="https://cdn.mixmeda.app/videos"
                    className="w-full h-10 px-3 rounded-xl bg-[#0A0A0C] border border-white/10 text-xs font-mono-code text-white placeholder:text-zinc-600 focus:outline-none focus:border-amber-400"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-zinc-300 mb-1">
                    Bucket Name
                  </label>
                  <input
                    type="text"
                    value={draftConfig.backendStorage.bucketName}
                    onChange={(e) =>
                      setDraftConfig({
                        ...draftConfig,
                        backendStorage: {
                          ...draftConfig.backendStorage,
                          bucketName: e.target.value,
                        },
                      })
                    }
                    className="w-full h-10 px-3 rounded-xl bg-[#0A0A0C] border border-white/10 text-xs font-mono-code text-white focus:outline-none focus:border-amber-400"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-zinc-300 mb-1">
                    Region &amp; Max Upload Size (MB)
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={draftConfig.backendStorage.region}
                      onChange={(e) =>
                        setDraftConfig({
                          ...draftConfig,
                          backendStorage: {
                            ...draftConfig.backendStorage,
                            region: e.target.value,
                          },
                        })
                      }
                      placeholder="asia-south1"
                      className="w-full h-10 px-2.5 rounded-xl bg-[#0A0A0C] border border-white/10 text-xs font-mono-code text-white focus:outline-none focus:border-amber-400"
                    />
                    <input
                      type="number"
                      min={5}
                      max={2048}
                      value={draftConfig.backendStorage.maxFileSizeMb}
                      onChange={(e) =>
                        setDraftConfig({
                          ...draftConfig,
                          backendStorage: {
                            ...draftConfig.backendStorage,
                            maxFileSizeMb: Number(e.target.value) || 100,
                          },
                        })
                      }
                      className="w-full h-10 px-2.5 rounded-xl bg-[#0A0A0C] border border-white/10 text-xs font-mono-code text-white focus:outline-none focus:border-amber-400"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Copyable Boxes for APK & Storage */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <CopyBox
                title="Storage Requirements & Setup Checklist (Copy)"
                subtitle="Folders, Bucket Rules, MIME types & CORS needed for video storage"
                icon={<HardDrive className="w-4 h-4 text-amber-400" />}
                content={storageChecklistText}
                copied={copiedKey === 'storageChecklist'}
                onCopy={() => handleCopy('storageChecklist', storageChecklistText)}
              />

              <CopyBox
                title="Android APK Integration Config JSON (Copy)"
                subtitle="Paste directly into your Android APK / WebView / Retrofit client"
                icon={<Smartphone className="w-4 h-4 text-amber-400" />}
                content={apkConfigJson}
                copied={copiedKey === 'apkJson'}
                onCopy={() => handleCopy('apkJson', apkConfigJson)}
              />
            </div>

            <CopyBox
              title="Backend Server .env Variables (Copy)"
              subtitle="Copy environment variables for your external backend or cloud server"
              icon={<Server className="w-4 h-4 text-amber-400" />}
              content={envSnippet}
              copied={copiedKey === 'envSnippet'}
              onCopy={() => handleCopy('envSnippet', envSnippet)}
            />
          </div>
        )}

        {/* TAB 5: LOGIN SYSTEM & USERS */}
        {tab === 'login' && (
          <div className="space-y-5">
            <div className="rounded-2xl bg-[#121216] border border-white/10 p-5 space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
                    AUTHENTICATION &amp; LOGIN CONTROLS
                  </div>
                  <h2 className="font-display text-lg font-bold text-white">
                    Configure Login System
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => saveConfig(draftConfig, 'Login system configuration saved!')}
                  className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-black font-bold text-xs"
                >
                  Save Login Config
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {(
                  [
                    { key: 'allowGoogleLogin', label: 'Phone Google Sign-In Button' },
                    { key: 'allowGalleryDirectLogin', label: 'Phone Gallery Direct Photo Login' },
                    { key: 'allowEmailPassword', label: 'Email & Password Login' },
                    { key: 'allowPhoneOtp', label: 'Phone Number + OTP Login' },
                    { key: 'allowGuestMode', label: 'Guest Creator Browsing' },
                    { key: 'autoApproveCreators', label: 'Auto-Approve New Accounts' },
                  ] as const
                ).map((item) => {
                  const active = draftConfig.loginSystem[item.key] !== false;
                  return (
                    <label
                      key={item.key}
                      className="p-3.5 rounded-xl bg-[#0A0A0C] border border-white/10 flex items-center justify-between cursor-pointer"
                    >
                      <span className="text-xs font-bold text-white">{item.label}</span>
                      <input
                        type="checkbox"
                        checked={active}
                        onChange={(e) =>
                          setDraftConfig({
                            ...draftConfig,
                            loginSystem: {
                              ...draftConfig.loginSystem,
                              [item.key]: e.target.checked,
                            },
                          })
                        }
                        className="w-4 h-4 accent-amber-400"
                      />
                    </label>
                  );
                })}

                <div className="p-3 rounded-xl bg-[#0A0A0C] border border-white/10">
                  <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                    Google Web Client ID (for Phone Google Login)
                  </label>
                  <input
                    type="text"
                    value={draftConfig.loginSystem.googleClientId || ''}
                    onChange={(e) =>
                      setDraftConfig({
                        ...draftConfig,
                        loginSystem: {
                          ...draftConfig.loginSystem,
                          googleClientId: e.target.value,
                        },
                      })
                    }
                    placeholder="992031225793-xxxx.apps.googleusercontent.com"
                    className="w-full h-8 px-2.5 rounded-lg bg-[#121216] border border-white/10 text-xs font-mono-code text-white focus:outline-none focus:border-amber-400"
                  />
                </div>

                <div className="p-3 rounded-xl bg-[#0A0A0C] border border-white/10">
                  <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                    Android Google Client ID (Optional)
                  </label>
                  <input
                    type="text"
                    value={draftConfig.loginSystem.googleAndroidClientId || ''}
                    onChange={(e) =>
                      setDraftConfig({
                        ...draftConfig,
                        loginSystem: {
                          ...draftConfig.loginSystem,
                          googleAndroidClientId: e.target.value,
                        },
                      })
                    }
                    placeholder="Android OAuth Client ID"
                    className="w-full h-8 px-2.5 rounded-lg bg-[#121216] border border-white/10 text-xs font-mono-code text-white focus:outline-none focus:border-amber-400"
                  />
                </div>

                <div className="p-3 rounded-xl bg-[#0A0A0C] border border-white/10">
                  <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                    Android Package &amp; SHA-1
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <input
                      type="text"
                      value={draftConfig.loginSystem.androidPackageId || ''}
                      onChange={(e) =>
                        setDraftConfig({
                          ...draftConfig,
                          loginSystem: {
                            ...draftConfig.loginSystem,
                            androidPackageId: e.target.value,
                          },
                        })
                      }
                      placeholder="com.mixmeda.app"
                      className="w-full h-8 px-2 rounded-lg bg-[#121216] border border-white/10 text-[11px] font-mono-code text-white focus:outline-none"
                    />
                    <input
                      type="text"
                      value={draftConfig.loginSystem.androidSha1 || ''}
                      onChange={(e) =>
                        setDraftConfig({
                          ...draftConfig,
                          loginSystem: {
                            ...draftConfig.loginSystem,
                            androidSha1: e.target.value,
                          },
                        })
                      }
                      placeholder="SHA-1"
                      className="w-full h-8 px-2 rounded-lg bg-[#121216] border border-white/10 text-[11px] font-mono-code text-white focus:outline-none"
                    />
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-[#0A0A0C] border border-white/10">
                  <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                    Admin Panel Passcode
                  </label>
                  <input
                    type="text"
                    value={draftConfig.loginSystem.adminPasscode}
                    onChange={(e) =>
                      setDraftConfig({
                        ...draftConfig,
                        loginSystem: {
                          ...draftConfig.loginSystem,
                          adminPasscode: e.target.value,
                        },
                      })
                    }
                    className="w-full h-8 px-2.5 rounded-lg bg-[#121216] border border-white/10 text-xs font-mono-code text-amber-300 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <CopyBox
              title="Login Module Code & OAuth Credentials (Copy)"
              subtitle="Phone Google OAuth + Phone Gallery Picker + Auth API endpoints"
              icon={<KeyRound className="w-4 h-4 text-amber-400" />}
              content={loginBoxCode}
              copied={copiedKey === 'loginBox'}
              onCopy={() => handleCopy('loginBox', loginBoxCode)}
            />

            {/* Users Management Table */}
            <div className="rounded-2xl bg-[#121216] border border-white/10 p-5 space-y-3">
              <h3 className="font-display text-base font-bold text-white">
                Creator &amp; User Accounts ({adminState.users.length})
              </h3>
              <div className="space-y-2.5">
                {adminState.users.map((u) => (
                  <div
                    key={u.id}
                    className="p-3.5 rounded-xl bg-[#0A0A0C] border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {u.avatarUrl ? (
                        <img
                          src={u.avatarUrl}
                          alt={u.displayName}
                          referrerPolicy="no-referrer"
                          className="w-10 h-10 rounded-full object-cover border border-amber-400/40 shrink-0"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-purple-700 text-white font-bold text-xs flex items-center justify-center shrink-0">
                          {u.displayName.charAt(0).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white truncate">
                          {u.displayName} (@{u.username})
                        </div>
                        <div className="text-[11px] text-zinc-400 tabular-nums">
                          {u.followers.length} Followers · {u.following.length} Following · Wallet ₹
                          {u.walletBalance}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={u.tier}
                        onChange={async (e) => {
                          await api.adminUpdateUser(u.id, { tier: e.target.value as CreatorTier });
                          await loadAdminState(activePasscode);
                          await onDataChanged();
                        }}
                        className="h-8 px-2 rounded-lg bg-[#121216] border border-white/10 text-[11px] text-white"
                      >
                        <option value="Creator">Creator</option>
                        <option value="Rising Star">Rising Star</option>
                        <option value="Verified">Verified</option>
                        <option value="Official">Official</option>
                      </select>

                      <select
                        value={u.role}
                        onChange={async (e) => {
                          await api.adminUpdateUser(u.id, { role: e.target.value as UserRole });
                          await loadAdminState(activePasscode);
                          await onDataChanged();
                        }}
                        className="h-8 px-2 rounded-lg bg-[#121216] border border-white/10 text-[11px] text-white"
                      >
                        <option value="creator">creator</option>
                        <option value="admin">admin</option>
                        <option value="viewer">viewer</option>
                      </select>

                      <button
                        type="button"
                        onClick={async () => {
                          await api.adminUpdateUser(u.id, { isVerified: !u.isVerified });
                          await loadAdminState(activePasscode);
                          await onDataChanged();
                        }}
                        className={`h-8 px-2.5 rounded-lg text-[11px] font-bold ${
                          u.isVerified
                            ? 'bg-amber-400 text-black'
                            : 'bg-white/10 text-zinc-300 hover:bg-white/15'
                        }`}
                      >
                        {u.isVerified ? 'Verified' : 'Verify'}
                      </button>

                      <button
                        type="button"
                        onClick={async () => {
                          await api.adminUpdateUser(u.id, {
                            walletBalance: u.walletBalance + 100,
                          });
                          await loadAdminState(activePasscode);
                          await onDataChanged();
                        }}
                        className="h-8 px-2.5 rounded-lg bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[11px] font-bold"
                      >
                        +₹100
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB: CREATOR ACCOUNT & ID APPROVALS */}
        {tab === 'creators' && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-[#121216] border border-white/10 p-5 space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
                    CREATOR VERIFICATION &amp; PERMANENT ID QUEUE
                  </div>
                  <h2 className="font-display text-lg font-bold text-white">
                    Creator Account Applications ({creatorApplicants.length})
                  </h2>
                  <p className="text-xs text-zinc-400">
                    Review each applicant&apos;s permanent Creator ID, profile details, and all
                    uploaded videos before approving.
                  </p>
                </div>
              </div>

              {creatorApplicants.length === 0 ? (
                <div className="py-10 text-center text-xs text-zinc-500">
                  No Creator Account applications yet. Users can apply from their Profile after
                  uploading at least 1 video.
                </div>
              ) : (
                <div className="space-y-4">
                  {creatorApplicants.map((u) => {
                    const applicantVideos = adminState.videos.filter((v) => v.creatorId === u.id);
                    const status = u.creatorStatus || 'none';
                    return (
                      <div
                        key={u.id}
                        className={`p-4 rounded-2xl bg-[#0A0A0C] border space-y-4 ${
                          status === 'pending'
                            ? 'border-amber-400/45'
                            : status === 'approved'
                            ? 'border-emerald-400/35'
                            : 'border-rose-500/30'
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            {u.avatarUrl ? (
                              <img
                                src={u.avatarUrl}
                                alt={u.displayName}
                                referrerPolicy="no-referrer"
                                className="w-12 h-12 rounded-full object-cover border border-amber-400/40 shrink-0"
                              />
                            ) : (
                              <div className="w-12 h-12 rounded-full bg-purple-700 text-white font-bold text-sm flex items-center justify-center shrink-0">
                                {u.displayName.charAt(0).toUpperCase()}
                              </div>
                            )}
                            <div className="min-w-0 space-y-0.5">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-sm font-bold text-white truncate">
                                  {u.creatorDetails?.fullName || u.displayName}
                                </span>
                                {u.creatorIdCode && (
                                  <span className="px-2 py-0.5 rounded-md bg-amber-400/15 border border-amber-400/40 text-[11px] font-mono-code font-bold text-amber-300">
                                    ID: {u.creatorIdCode}
                                  </span>
                                )}
                                <span
                                  className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${
                                    status === 'approved'
                                      ? 'bg-emerald-500/20 text-emerald-300'
                                      : status === 'pending'
                                      ? 'bg-amber-400 text-black'
                                      : 'bg-rose-500/20 text-rose-300'
                                  }`}
                                >
                                  {status}
                                </span>
                              </div>
                              <div className="text-xs text-zinc-400">
                                @{u.username} · Stage: {u.creatorDetails?.stageName || u.displayName}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {status !== 'approved' && (
                              <button
                                type="button"
                                onClick={async () => {
                                  await api.adminDecideCreator(u.id, 'approved');
                                  setStatusBanner({
                                    ok: true,
                                    text: `Creator ${u.creatorIdCode || u.displayName} Approved!`,
                                  });
                                  await loadAdminState(activePasscode);
                                  await onDataChanged();
                                }}
                                className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-xs flex items-center gap-1.5"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>Approve</span>
                              </button>
                            )}
                            {status !== 'rejected' && (
                              <button
                                type="button"
                                onClick={async () => {
                                  await api.adminDecideCreator(u.id, 'rejected');
                                  setStatusBanner({
                                    ok: true,
                                    text: `Creator ${u.creatorIdCode || u.displayName} Rejected.`,
                                  });
                                  await loadAdminState(activePasscode);
                                  await onDataChanged();
                                }}
                                className="px-3.5 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/30 font-bold text-xs"
                              >
                                Reject
                              </button>
                            )}
                          </div>
                        </div>

                        {u.creatorDetails && (
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-3 rounded-xl bg-[#121216] border border-white/10 text-[11px] text-zinc-400">
                            <div>
                              Category:{' '}
                              <span className="text-white font-semibold">
                                {u.creatorDetails.category}
                              </span>
                            </div>
                            <div>
                              Language:{' '}
                              <span className="text-white font-semibold">
                                {u.creatorDetails.language}
                              </span>
                            </div>
                            <div>
                              Phone:{' '}
                              <span className="text-white font-semibold">
                                {u.creatorDetails.phone}
                              </span>
                            </div>
                            <div>
                              City:{' '}
                              <span className="text-white font-semibold">
                                {u.creatorDetails.city || '—'}
                              </span>
                            </div>
                            {u.creatorDetails.email && (
                              <div className="col-span-2 truncate">
                                Email:{' '}
                                <span className="text-white">{u.creatorDetails.email}</span>
                              </div>
                            )}
                            {u.creatorDetails.socialLink && (
                              <div className="col-span-2 truncate">
                                Social:{' '}
                                <span className="text-amber-300">{u.creatorDetails.socialLink}</span>
                              </div>
                            )}
                            {u.creatorDetails.bio && (
                              <div className="col-span-2 sm:col-span-4 text-zinc-300">
                                Bio: {u.creatorDetails.bio}
                              </div>
                            )}
                          </div>
                        )}

                        {/* Uploaded Videos by this Applicant */}
                        <div className="space-y-2">
                          <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                            Uploaded Videos by Applicant ({applicantVideos.length})
                          </div>
                          {applicantVideos.length === 0 ? (
                            <div className="text-xs text-zinc-500">No videos found.</div>
                          ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                              {applicantVideos.map((v) => (
                                <div
                                  key={v.id}
                                  className="p-2 rounded-xl bg-[#121216] border border-white/10 flex items-center gap-2.5"
                                >
                                  {v.mediaType === 'video' ? (
                                    <video
                                      src={v.mediaUrl}
                                      controls
                                      muted
                                      playsInline
                                      className="w-14 h-20 rounded-lg object-cover bg-black shrink-0"
                                    />
                                  ) : (
                                    <img
                                      src={v.thumbnailUrl}
                                      alt={v.title}
                                      referrerPolicy="no-referrer"
                                      className="w-14 h-20 rounded-lg object-cover shrink-0"
                                    />
                                  )}
                                  <div className="min-w-0 flex-1 space-y-0.5">
                                    <div className="text-xs font-bold text-white truncate">
                                      {v.title}
                                    </div>
                                    <div className="text-[10px] text-zinc-400 truncate">
                                      {v.category} · {v.language}
                                    </div>
                                    <div className="text-[10px] text-amber-400 tabular-nums">
                                      {v.views} views · {v.likes.length} likes
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 6: PROMOTIONS, CONTENT & TOPICS */}
        {tab === 'content' && (
          <div className="space-y-5">
            {/* Priority Feed Slots Configuration */}
            <div className="rounded-2xl bg-[#121216] border border-amber-400/25 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
                  HOME FEED PRIORITY SLOTS (1–{draftConfig.maxPromotedFeedSlots ?? 15})
                </div>
                <h2 className="font-display text-base font-bold text-white">
                  Promoted Videos Play First When App Opens
                </h2>
                <p className="text-xs text-zinc-400">
                  Approved promoted reels play in exact Slot #1 to Slot #
                  {draftConfig.maxPromotedFeedSlots ?? 15} order before regular category-matched
                  videos.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <label className="text-xs text-zinc-300 font-semibold">Max Slots:</label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={draftConfig.maxPromotedFeedSlots ?? 15}
                  onChange={(e) =>
                    setDraftConfig({
                      ...draftConfig,
                      maxPromotedFeedSlots: Math.max(1, Math.min(50, Number(e.target.value) || 15)),
                    })
                  }
                  className="w-16 h-9 px-2.5 rounded-xl bg-[#0A0A0C] border border-white/15 text-xs font-mono-code text-amber-300 text-center focus:outline-none focus:border-amber-400"
                />
                <button
                  type="button"
                  onClick={() => saveConfig(draftConfig, 'Promoted feed slot limit saved!')}
                  className="px-3.5 h-9 rounded-xl bg-amber-400 hover:bg-amber-300 text-black font-bold text-xs"
                >
                  Save
                </button>
              </div>
            </div>

            {/* Active Promoted Priority Queue (Slot #1..#15) */}
            <div className="rounded-2xl bg-[#121216] border border-white/10 p-5 space-y-3">
              <h2 className="font-display text-base font-bold text-white">
                Live Promoted Feed Order ({approvedPromotions.length} Active)
              </h2>
              {approvedPromotions.length === 0 ? (
                <p className="text-xs text-zinc-500">
                  No live promoted videos yet. Approve a request below or assign a Slot # to any
                  uploaded video.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {[...approvedPromotions]
                    .sort((a, b) => (a.promotionOrder ?? 999) - (b.promotionOrder ?? 999))
                    .map((v) => (
                      <div
                        key={v.id}
                        className="p-3 rounded-xl bg-[#0A0A0C] border border-emerald-500/30 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="px-2.5 py-1 rounded-lg bg-amber-400 text-black font-mono-code font-extrabold text-xs shrink-0">
                            Slot #{v.promotionOrder || 1}
                          </span>
                          <img
                            src={v.thumbnailUrl}
                            alt={v.title}
                            referrerPolicy="no-referrer"
                            className="w-10 h-14 rounded-lg object-cover shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-white truncate">{v.title}</div>
                            <div className="text-[11px] text-zinc-400 tabular-nums">
                              {v.category} · {v.promotedViews} boosted views · {v.promotedLikes} likes
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <select
                            value={v.promotionOrder || 1}
                            onChange={async (e) => {
                              await api.decidePromotion(v.id, 'approved', Number(e.target.value));
                              await loadAdminState(activePasscode);
                              await onDataChanged();
                            }}
                            className="h-8 px-2 rounded-lg bg-[#121216] border border-white/15 text-xs text-amber-300 font-bold"
                          >
                            {Array.from(
                              { length: Math.max(15, draftConfig.maxPromotedFeedSlots ?? 15) },
                              (_, i) => i + 1
                            ).map((slotNum) => (
                              <option key={slotNum} value={slotNum}>
                                Slot #{slotNum}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={async () => {
                              await api.decidePromotion(v.id, 'rejected');
                              await loadAdminState(activePasscode);
                              await onDataChanged();
                            }}
                            className="px-2.5 h-8 rounded-lg bg-rose-500/20 text-rose-300 border border-rose-500/30 text-xs font-bold"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>

            {/* Promotion Approval Queue */}
            <div className="rounded-2xl bg-[#121216] border border-white/10 p-5 space-y-3">
              <h2 className="font-display text-base font-bold text-white">
                Video Promotion Approvals ({pendingPromotions.length} Pending)
              </h2>
              {pendingPromotions.length === 0 ? (
                <p className="text-xs text-zinc-500">
                  No pending promotion requests right now. Creators can tap Promote on any video.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {pendingPromotions.map((v) => (
                    <div
                      key={v.id}
                      className="p-3 rounded-xl bg-[#0A0A0C] border border-amber-400/30 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={v.thumbnailUrl}
                          alt={v.title}
                          referrerPolicy="no-referrer"
                          className="w-12 h-16 rounded-lg object-cover shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate">{v.title}</div>
                          <div className="text-[11px] text-zinc-400">
                            {v.category} · {v.language}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={async () => {
                            await api.decidePromotion(v.id, 'approved', 1);
                            await loadAdminState(activePasscode);
                            await onDataChanged();
                          }}
                          className="px-3 py-1.5 rounded-lg bg-amber-400 text-black font-bold text-xs flex items-center gap-1"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Approve #1</span>
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await api.decidePromotion(v.id, 'approved');
                            await loadAdminState(activePasscode);
                            await onDataChanged();
                          }}
                          className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-white font-bold text-xs"
                        >
                          Next Slot
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await api.decidePromotion(v.id, 'rejected');
                            await loadAdminState(activePasscode);
                            await onDataChanged();
                          }}
                          className="px-3 py-1.5 rounded-lg bg-rose-500/20 text-rose-300 border border-rose-500/30 font-bold text-xs"
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Categories & Languages Manager */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-2xl bg-[#121216] border border-white/10 p-5 space-y-3">
                <h3 className="font-display text-sm font-bold text-white">Discover Categories</h3>
                <div className="flex flex-wrap gap-1.5">
                  {draftConfig.categories.map((cat) => (
                    <span
                      key={cat}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#0A0A0C] border border-white/10 text-xs text-zinc-200"
                    >
                      <span>{cat}</span>
                      {cat !== 'All' && (
                        <button
                          type="button"
                          onClick={() => {
                            const next = {
                              ...draftConfig,
                              categories: draftConfig.categories.filter((c) => c !== cat),
                            };
                            setDraftConfig(next);
                            saveConfig(next, 'Category removed');
                          }}
                          className="text-zinc-500 hover:text-rose-400"
                        >
                          ×
                        </button>
                      )}
                    </span>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    placeholder="Add category..."
                    className="flex-1 h-9 px-3 rounded-xl bg-[#0A0A0C] border border-white/10 text-xs text-white"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newCategory.trim()) return;
                      const next = {
                        ...draftConfig,
                        categories: [...draftConfig.categories, newCategory.trim()],
                      };
                      setDraftConfig(next);
                      setNewCategory('');
                      saveConfig(next, 'Category added');
                    }}
                    className="px-3 h-9 rounded-xl bg-amber-400 text-black font-bold text-xs flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add</span>
                  </button>
                </div>
              </div>

              <div className="rounded-2xl bg-[#121216] border border-white/10 p-5 space-y-3">
                <h3 className="font-display text-sm font-bold text-white">Supported Languages</h3>
                <div className="flex flex-wrap gap-1.5">
                  {draftConfig.languages.map((lang) => (
                    <span
                      key={lang}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#0A0A0C] border border-white/10 text-xs text-zinc-200"
                    >
                      <span>{lang}</span>
                      <button
                        type="button"
                        onClick={() => {
                          const next = {
                            ...draftConfig,
                            languages: draftConfig.languages.filter((l) => l !== lang),
                          };
                          setDraftConfig(next);
                          saveConfig(next, 'Language removed');
                        }}
                        className="text-zinc-500 hover:text-rose-400"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newLanguage}
                    onChange={(e) => setNewLanguage(e.target.value)}
                    placeholder="Add language..."
                    className="flex-1 h-9 px-3 rounded-xl bg-[#0A0A0C] border border-white/10 text-xs text-white"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newLanguage.trim()) return;
                      const next = {
                        ...draftConfig,
                        languages: [...draftConfig.languages, newLanguage.trim()],
                      };
                      setDraftConfig(next);
                      setNewLanguage('');
                      saveConfig(next, 'Language added');
                    }}
                    className="px-3 h-9 rounded-xl bg-amber-400 text-black font-bold text-xs flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Video Moderation List */}
            <div className="rounded-2xl bg-[#121216] border border-white/10 p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-base font-bold text-white">
                  All Uploaded Videos ({adminState.videos.length})
                </h3>
                {adminState.videos.length > 0 && (
                  <button
                    type="button"
                    onClick={async () => {
                      await api.adminClearAllVideos();
                      await loadAdminState(activePasscode);
                      await onDataChanged();
                    }}
                    className="px-3 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-400 text-xs font-bold flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Clear All</span>
                  </button>
                )}
              </div>
              <div className="space-y-2">
                {adminState.videos.length === 0 ? (
                  <p className="text-xs text-zinc-500">No videos uploaded yet.</p>
                ) : (
                  adminState.videos.map((v) => (
                    <div
                      key={v.id}
                      className="p-3 rounded-xl bg-[#0A0A0C] border border-white/10 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {v.mediaType === 'video' ? (
                          <video
                            src={v.mediaUrl}
                            muted
                            playsInline
                            className="w-10 h-14 rounded-lg object-cover shrink-0 bg-black"
                          />
                        ) : (
                          <img
                            src={v.thumbnailUrl}
                            alt={v.title}
                            referrerPolicy="no-referrer"
                            className="w-10 h-14 rounded-lg object-cover shrink-0"
                          />
                        )}
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate">{v.title}</div>
                          <div className="text-[11px] text-zinc-400 tabular-nums">
                            {v.views} views · {v.likes.length} likes · Promotion: {v.promotionStatus}
                          </div>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <select
                          aria-label={`Assign promotion slot for ${v.title}`}
                          value={v.promotionStatus === 'approved' ? String(v.promotionOrder || 1) : ''}
                          onChange={async (e) => {
                            const val = e.target.value;
                            if (!val) {
                              await api.decidePromotion(v.id, 'rejected');
                            } else {
                              await api.decidePromotion(v.id, 'approved', Number(val));
                            }
                            await loadAdminState(activePasscode);
                            await onDataChanged();
                          }}
                          className="h-8 px-2 rounded-lg bg-[#121216] border border-white/15 text-[11px] font-bold text-amber-300"
                        >
                          <option value="">Regular Feed</option>
                          {Array.from(
                            { length: Math.max(15, draftConfig.maxPromotedFeedSlots ?? 15) },
                            (_, i) => i + 1
                          ).map((slotNum) => (
                            <option key={slotNum} value={String(slotNum)}>
                              Promote Slot #{slotNum}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={async () => {
                            await api.adminDeleteVideo(v.id);
                            await loadAdminState(activePasscode);
                            await onDataChanged();
                          }}
                          className="px-3 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-400 text-xs font-bold flex items-center gap-1 shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function CopyBox({
  title,
  subtitle,
  icon,
  content,
  copied,
  onCopy,
}: {
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  content: string;
  copied: boolean;
  onCopy: () => void;
}) {
  return (
    <div className="rounded-2xl bg-[#121216] border border-white/10 p-4 space-y-2.5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-white">
            {icon}
            <span>{title}</span>
          </div>
          {subtitle && <p className="text-[11px] text-zinc-400 mt-0.5">{subtitle}</p>}
        </div>
        <button
          type="button"
          onClick={onCopy}
          className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-black font-bold text-[11px] flex items-center gap-1.5 shrink-0 transition-colors"
        >
          {copied ? <Check className="w-3.5 h-3.5" /> : <ClipboardCopy className="w-3.5 h-3.5" />}
          <span>{copied ? 'Copied!' : 'Copy'}</span>
        </button>
      </div>
      <pre className="p-3 rounded-xl bg-[#0A0A0C] border border-white/10 text-[11px] font-mono-code text-amber-200/90 overflow-x-auto max-h-56 leading-relaxed">
        {content}
      </pre>
    </div>
  );
}
