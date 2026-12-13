import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Bell,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Film,
  Heart,
  ListVideo,
  LogIn,
  Mail,
  MessageCircle,
  Phone,
  Plus,
  Send,
  Share2,
  Sparkles,
  Trophy,
  Upload,
  UserCheck,
  UserPlus,
  Wallet,
  X,
} from 'lucide-react';
import { api } from '../services/api';
import {
  firebaseEmailAuth,
  firebaseGoogleSignIn,
  getActiveFirebase,
  googleClientIdSignIn,
} from '../services/firebaseDynamic';
import type {
  AppConfig,
  AppNotification,
  CreatorSeries,
  UserProfile,
  VideoPost,
} from '../types';

export { UploadStudioModal as UploadModal } from './UploadStudioModal';

/* -------------------------------------------------------------------------- */
/* 2. Multi-Method Login Modal (Configured from Admin Panel)                  */
/* -------------------------------------------------------------------------- */
interface LoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  config: AppConfig;
  users: UserProfile[];
  onAuthenticated: (user: UserProfile) => void;
}

export function LoginModal({
  isOpen,
  onClose,
  config,
  users,
  onAuthenticated,
}: LoginModalProps) {
  const [method, setMethod] = useState<'email' | 'phone' | 'accounts'>('email');
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [phone, setPhone] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const firebaseConnected = config.firebase.enabled && Boolean(getActiveFirebase().auth);

  const handleGalleryPhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setUploadingPhoto(true);
    try {
      const uploaded = await api.uploadMedia(file);
      setAvatarUrl(uploaded.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload gallery photo');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleQuickGallerySignIn = async () => {
    if (!avatarUrl && !displayName.trim()) {
      setError('Please pick a photo from your gallery and enter your name.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const { user } = await api.authUser({
        mode: 'guest',
        displayName: displayName.trim() || 'Creator',
        avatarUrl: avatarUrl || undefined,
        provider: 'Gallery Profile',
      });
      onAuthenticated(user);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed');
    } finally {
      setLoading(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (firebaseConnected && config.firebase.useFirebaseAuth) {
        const fbUser = await firebaseEmailAuth(email.trim(), password, isRegister);
        const { user } = await api.authUser({
          mode: isRegister ? 'register' : 'login',
          email: fbUser.email,
          displayName: displayName.trim() || fbUser.displayName,
          avatarUrl: avatarUrl || undefined,
          provider: 'Firebase Email',
        });
        onAuthenticated(user);
      } else {
        const { user } = await api.authUser({
          mode: isRegister ? 'register' : 'login',
          email: email.trim(),
          displayName: displayName.trim() || undefined,
          avatarUrl: avatarUrl || undefined,
          provider: 'Email',
        });
        onAuthenticated(user);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  const hasGoogleOAuthClient = Boolean(config.loginSystem.googleClientId?.trim());

  const handleGoogleSignIn = async () => {
    setError('');
    setLoading(true);
    try {
      if (firebaseConnected && config.firebase.useFirebaseAuth) {
        const fbUser = await firebaseGoogleSignIn();
        const { user } = await api.authUser({
          mode: 'google',
          email: fbUser.email,
          displayName: displayName.trim() || fbUser.displayName,
          avatarUrl: avatarUrl || fbUser.avatarUrl,
          provider: 'Google (Firebase)',
        });
        onAuthenticated(user);
        onClose();
      } else if (hasGoogleOAuthClient) {
        const gUser = await googleClientIdSignIn(config.loginSystem.googleClientId);
        const { user } = await api.authUser({
          mode: 'google',
          email: gUser.email,
          displayName: displayName.trim() || gUser.displayName,
          avatarUrl: avatarUrl || gUser.avatarUrl,
          provider: 'Google Account',
        });
        onAuthenticated(user);
        onClose();
      } else {
        const { user } = await api.authUser({
          mode: 'google',
          email: `creator_${Math.floor(100 + Math.random() * 900)}@gmail.com`,
          displayName: displayName.trim() || 'Google Creator',
          avatarUrl: avatarUrl || undefined,
          provider: 'Google Demo',
        });
        onAuthenticated(user);
        onClose();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google Sign-In failed');
    } finally {
      setLoading(false);
    }
  };

  const handlePhoneSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!otpSent) {
      if (phone.trim().length < 8) {
        setError('Enter a valid phone number.');
        return;
      }
      setOtpSent(true);
      setOtpCode('123456');
      return;
    }
    if (otpCode.trim().length < 4) {
      setError('Enter the 6-digit OTP code.');
      return;
    }
    setLoading(true);
    try {
      const { user } = await api.authUser({
        mode: 'phone',
        phone: phone.trim(),
        displayName: displayName.trim() || `Creator ${phone.slice(-4)}`,
        avatarUrl: avatarUrl || undefined,
        provider: 'Phone OTP',
      });
      onAuthenticated(user);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'OTP verification failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-[#121216] border border-white/10 max-h-[90dvh] overflow-y-auto p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <img
              src="/src/assets/images/mixmeda_logo_1797172504094.jpg"
              alt="mixmeda"
              referrerPolicy="no-referrer"
              className="w-9 h-9 rounded-xl object-cover border border-amber-400/30"
            />
            <div>
              <h2 className="font-display text-lg font-bold text-white">Sign in to mixmeda</h2>
              <p className="text-[11px] text-zinc-400">
                {firebaseConnected
                  ? 'Connected via Firebase Auth'
                  : 'Select your photo & name to set up your profile'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close login modal"
            className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center text-zinc-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Direct Phone Google Login */}
        {config.loginSystem.allowGoogleLogin && (
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={loading || uploadingPhoto}
            className="w-full h-12 rounded-2xl bg-white text-black hover:bg-zinc-100 font-bold text-sm flex items-center justify-center gap-2.5 shadow-lg transition-colors disabled:opacity-50"
          >
            <LogIn className="w-4 h-4 text-amber-500" />
            <span>
              {firebaseConnected || hasGoogleOAuthClient
                ? 'Continue with Phone Google'
                : 'Continue with Google'}
            </span>
          </button>
        )}

        {/* Direct Phone Gallery Photo + Name Picker */}
        {config.loginSystem.allowGalleryDirectLogin !== false && (
          <div className="p-3.5 rounded-2xl bg-[#0A0A0C] border border-amber-400/25 space-y-3">
            <div className="flex items-center gap-3">
              <label className="relative cursor-pointer shrink-0 group">
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleGalleryPhotoSelect}
                  className="hidden"
                />
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt="Selected profile"
                    referrerPolicy="no-referrer"
                    className="w-16 h-16 rounded-full object-cover border-2 border-amber-400"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-full bg-[#15151A] border-2 border-dashed border-amber-400/50 flex flex-col items-center justify-center text-amber-400 group-hover:border-amber-400">
                    <Camera className="w-5 h-5" />
                    <span className="text-[9px] font-bold mt-0.5">GALLERY</span>
                  </div>
                )}
                <span className="absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full bg-amber-400 text-black flex items-center justify-center border-2 border-[#0A0A0C]">
                  <Plus className="w-3.5 h-3.5" />
                </span>
              </label>

              <div className="flex-1 min-w-0 space-y-2">
                <label className="block text-[11px] font-bold text-amber-400 uppercase tracking-wider">
                  Phone Gallery Photo &amp; Name
                </label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Your Name (e.g. Libin)"
                  className="w-full h-10 px-3 rounded-xl bg-[#121216] border border-white/10 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-amber-400"
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <label className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-semibold text-white cursor-pointer flex items-center gap-1.5">
                <Camera className="w-3.5 h-3.5 text-amber-400" />
                <span>{uploadingPhoto ? 'Uploading...' : 'Open Phone Gallery'}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleGalleryPhotoSelect}
                  className="hidden"
                />
              </label>

              <button
                type="button"
                disabled={loading || uploadingPhoto}
                onClick={handleQuickGallerySignIn}
                className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-black font-bold text-[11px] disabled:opacity-50"
              >
                Save Photo &amp; Enter
              </button>
            </div>
          </div>
        )}

        {/* Auth Method Selector */}
        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#0A0A0C] border border-white/10">
          {config.loginSystem.allowEmailPassword && (
            <button
              type="button"
              onClick={() => setMethod('email')}
              className={`py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                method === 'email' ? 'bg-amber-400 text-black' : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Mail className="w-3.5 h-3.5" />
              <span>Email</span>
            </button>
          )}
          {config.loginSystem.allowPhoneOtp && (
            <button
              type="button"
              onClick={() => setMethod('phone')}
              className={`py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                method === 'phone' ? 'bg-amber-400 text-black' : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Phone className="w-3.5 h-3.5" />
              <span>Phone</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setMethod('accounts')}
            className={`py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
              method === 'accounts' ? 'bg-amber-400 text-black' : 'text-zinc-400 hover:text-white'
            }`}
          >
            <UserCheck className="w-3.5 h-3.5" />
            <span>Switch</span>
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-xs text-rose-300">
            {error}
          </div>
        )}

        {method === 'email' && config.loginSystem.allowEmailPassword && (
          <form onSubmit={handleEmailSubmit} className="space-y-3">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email address"
              required
              className="w-full h-11 px-3.5 rounded-xl bg-[#0A0A0C] border border-white/10 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-amber-400"
            />
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              required
              className="w-full h-11 px-3.5 rounded-xl bg-[#0A0A0C] border border-white/10 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-amber-400"
            />
            <button
              type="submit"
              disabled={loading || uploadingPhoto}
              className="w-full h-11 rounded-xl bg-amber-400 hover:bg-amber-300 text-black font-bold text-sm transition-colors"
            >
              {loading ? 'Please wait...' : isRegister ? 'Create Account' : 'Sign In with Email'}
            </button>
            <button
              type="button"
              onClick={() => setIsRegister((r) => !r)}
              className="w-full text-xs text-zinc-400 hover:text-amber-400 py-1"
            >
              {isRegister ? 'Already have an account? Sign In' : 'New to mixmeda? Create Account'}
            </button>
          </form>
        )}

        {method === 'phone' && config.loginSystem.allowPhoneOtp && (
          <form onSubmit={handlePhoneSubmit} className="space-y-3">
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 9876543210"
              required
              className="w-full h-11 px-3.5 rounded-xl bg-[#0A0A0C] border border-white/10 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-amber-400"
            />
            {otpSent && (
              <div className="space-y-1.5">
                <input
                  type="text"
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value)}
                  placeholder="Enter 6-digit OTP"
                  className="w-full h-11 px-3.5 rounded-xl bg-[#0A0A0C] border border-amber-400/50 text-sm text-white tracking-widest text-center font-mono-code focus:outline-none"
                />
                <div className="text-[11px] text-amber-400 text-center">
                  Demo OTP pre-filled (123456) for instant preview testing
                </div>
              </div>
            )}
            <button
              type="submit"
              disabled={loading || uploadingPhoto}
              className="w-full h-11 rounded-xl bg-amber-400 hover:bg-amber-300 text-black font-bold text-sm"
            >
              {otpSent ? 'Verify & Sign In' : 'Send OTP'}
            </button>
          </form>
        )}

        {method === 'accounts' && (
          <div className="space-y-2 max-h-60 overflow-y-auto">
            {users.length === 0 ? (
              <div className="py-6 text-center text-xs text-zinc-500">
                No accounts created yet. Select a photo and sign in above.
              </div>
            ) : (
              users.map((u) => (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => {
                    onAuthenticated(u);
                    onClose();
                  }}
                  className="w-full p-2.5 rounded-xl bg-[#0A0A0C] hover:bg-white/5 border border-white/10 flex items-center justify-between gap-3 text-left"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {u.avatarUrl ? (
                      <img
                        src={u.avatarUrl}
                        alt={u.displayName}
                        referrerPolicy="no-referrer"
                        className="w-9 h-9 rounded-full object-cover border border-amber-400/40 shrink-0"
                      />
                    ) : (
                      <div className="w-9 h-9 rounded-full bg-purple-700 text-white font-bold text-xs flex items-center justify-center shrink-0">
                        {u.displayName.charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate">{u.displayName}</div>
                      <div className="text-[11px] text-zinc-400 truncate">
                        @{u.username}
                        {u.creatorIdCode ? ` · ${u.creatorIdCode}` : ''}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                      u.role === 'admin'
                        ? 'bg-amber-400/20 text-amber-400'
                        : 'bg-white/10 text-zinc-300'
                    }`}
                  >
                    {u.role}
                  </span>
                </button>
              ))
            )}
          </div>
        )}

        <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-2 text-xs">
          {config.loginSystem.allowGuestMode ? (
            <button
              type="button"
              onClick={async () => {
                const { user } = await api.authUser({
                  mode: 'guest',
                  displayName: displayName.trim() || undefined,
                  avatarUrl: avatarUrl || undefined,
                });
                onAuthenticated(user);
                onClose();
              }}
              className="text-zinc-400 hover:text-white"
            >
              Continue as Guest
            </button>
          ) : (
            <span />
          )}
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 3. Comments Bottom Sheet                                                   */
/* -------------------------------------------------------------------------- */
interface CommentsSheetProps {
  video: VideoPost | null;
  onClose: () => void;
  onAddComment: (videoId: string, text: string) => Promise<void>;
}

export function CommentsSheet({ video, onClose, onAddComment }: CommentsSheetProps) {
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);

  if (!video) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    setSending(true);
    try {
      await onAddComment(video.id, text.trim());
      setText('');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center">
      <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-[#121216] border border-white/10 max-h-[80dvh] flex flex-col">
        <div className="w-10 h-1 bg-zinc-700 rounded-full mx-auto mt-2.5 sm:hidden" />
        <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between">
          <div className="font-display text-sm font-bold text-white tabular-nums">
            Comments ({video.comments.length})
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close comments"
            className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center text-zinc-400"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3.5">
          {video.comments.length === 0 ? (
            <div className="py-10 text-center text-xs text-zinc-500">
              No comments yet. Be the first to share your thoughts!
            </div>
          ) : (
            video.comments.map((cmt) => (
              <div key={cmt.id} className="flex items-start gap-3">
                {cmt.avatarUrl ? (
                  <img
                    src={cmt.avatarUrl}
                    alt={cmt.displayName}
                    referrerPolicy="no-referrer"
                    className="w-8 h-8 rounded-full object-cover shrink-0 border border-white/10"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-purple-700 text-white text-xs font-bold flex items-center justify-center shrink-0">
                    {cmt.displayName.charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-bold text-zinc-300">@{cmt.username}</div>
                  <p className="text-xs text-white mt-0.5 leading-relaxed">{cmt.text}</p>
                </div>
              </div>
            ))
          )}
        </div>

        <form
          onSubmit={handleSubmit}
          className="p-3 border-t border-white/10 flex items-center gap-2 bg-[#0D0D10]"
        >
          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Write a comment..."
            className="flex-1 h-10 px-4 rounded-full bg-[#18181D] border border-white/10 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-amber-400"
          />
          <button
            type="submit"
            disabled={!text.trim() || sending}
            className="w-10 h-10 rounded-full bg-amber-400 text-black flex items-center justify-center disabled:opacity-40"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 4. Edit Profile Modal                                                      */
/* -------------------------------------------------------------------------- */
interface EditProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: UserProfile;
  onSave: (updated: UserProfile) => void;
}

export function EditProfileModal({ isOpen, onClose, user, onSave }: EditProfileModalProps) {
  const [displayName, setDisplayName] = useState(user.displayName);
  const [username, setUsername] = useState(user.username);
  const [bio, setBio] = useState(user.bio);
  const [avatarUrl, setAvatarUrl] = useState(user.avatarUrl);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setDisplayName(user.displayName);
      setUsername(user.username);
      setBio(user.bio);
      setAvatarUrl(user.avatarUrl);
    }
  }, [isOpen, user]);

  if (!isOpen) return null;

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const res = await api.uploadMedia(file);
    setAvatarUrl(res.url);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { user: updated } = await api.updateProfile(user.id, {
        displayName,
        username,
        bio,
        avatarUrl,
      });
      onSave(updated);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-[#121216] border border-white/10 p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-white">Edit Profile</h2>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center text-zinc-400"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="flex items-center gap-3">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt="Avatar"
                referrerPolicy="no-referrer"
                className="w-16 h-16 rounded-full object-cover border border-amber-400/50"
              />
            ) : (
              <div className="w-16 h-16 rounded-full bg-purple-700 text-white font-bold text-xl flex items-center justify-center">
                {displayName.charAt(0).toUpperCase()}
              </div>
            )}
            <label className="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-white cursor-pointer">
              Upload Photo
              <input type="file" accept="image/*" onChange={handleAvatarUpload} className="hidden" />
            </label>
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-400 mb-1">Display Name</label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full h-10 px-3 rounded-xl bg-[#0A0A0C] border border-white/10 text-sm text-white focus:outline-none focus:border-amber-400"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-400 mb-1">Username</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full h-10 px-3 rounded-xl bg-[#0A0A0C] border border-white/10 text-sm text-white focus:outline-none focus:border-amber-400"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-400 mb-1">Bio</label>
            <textarea
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              rows={3}
              className="w-full p-3 rounded-xl bg-[#0A0A0C] border border-white/10 text-sm text-white focus:outline-none focus:border-amber-400"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full h-11 rounded-xl bg-amber-400 hover:bg-amber-300 text-black font-bold text-sm"
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </form>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 5. Followers / Following Modal                                             */
/* -------------------------------------------------------------------------- */
interface FollowersModalProps {
  mode: 'followers' | 'following' | null;
  profileUser: UserProfile;
  currentUser: UserProfile | null;
  users: UserProfile[];
  onClose: () => void;
  onToggleFollow: (targetUserId: string) => void;
  onSelectUser: (user: UserProfile) => void;
}

export function FollowersModal({
  mode,
  profileUser,
  currentUser,
  users,
  onClose,
  onToggleFollow,
  onSelectUser,
}: FollowersModalProps) {
  if (!mode) return null;

  const ids = mode === 'followers' ? profileUser.followers : profileUser.following;
  const list = users.filter((u) => ids.includes(u.id));

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-[#121216] border border-white/10 max-h-[75dvh] flex flex-col">
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
          <h2 className="font-display text-base font-bold text-white capitalize">
            {mode} ({list.length})
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center text-zinc-400"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
          {list.length === 0 ? (
            <div className="py-10 text-center text-xs text-zinc-500">
              {mode === 'followers' ? 'No followers yet.' : 'Not following anyone yet.'}
            </div>
          ) : (
            list.map((u) => {
              const isFollowing = currentUser ? currentUser.following.includes(u.id) : false;
              const isMe = currentUser?.id === u.id;
              return (
                <div
                  key={u.id}
                  className="p-2.5 rounded-xl bg-[#0A0A0C] border border-white/10 flex items-center justify-between gap-3"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelectUser(u);
                      onClose();
                    }}
                    className="flex items-center gap-2.5 min-w-0 text-left"
                  >
                    {u.avatarUrl ? (
                      <img
                        src={u.avatarUrl}
                        alt={u.displayName}
                        referrerPolicy="no-referrer"
                        className="w-10 h-10 rounded-full object-cover shrink-0"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-purple-700 text-white text-xs font-bold flex items-center justify-center shrink-0">
                        {u.displayName.charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate">{u.displayName}</div>
                      <div className="text-[11px] text-zinc-400 truncate">@{u.username}</div>
                    </div>
                  </button>

                  {!isMe && (
                    <button
                      type="button"
                      onClick={() => onToggleFollow(u.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 shrink-0 ${
                        isFollowing
                          ? 'bg-white/10 text-zinc-200 border border-white/15'
                          : 'bg-amber-400 text-black'
                      }`}
                    >
                      {isFollowing ? (
                        <>
                          <Check className="w-3 h-3" />
                          <span>Following</span>
                        </>
                      ) : (
                        <>
                          <UserPlus className="w-3 h-3" />
                          <span>Follow</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 6. Notifications Sheet                                                     */
/* -------------------------------------------------------------------------- */
interface NotificationsSheetProps {
  isOpen: boolean;
  onClose: () => void;
  notifications: AppNotification[];
  onMarkAllRead: () => void;
}

export function NotificationsSheet({
  isOpen,
  onClose,
  notifications,
  onMarkAllRead,
}: NotificationsSheetProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-[#121216] border border-white/10 max-h-[75dvh] flex flex-col">
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-amber-400" />
            <h2 className="font-display text-base font-bold text-white">Notifications</h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onMarkAllRead}
              className="text-xs font-semibold text-amber-400 hover:underline"
            >
              Mark read
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center text-zinc-400"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
          {notifications.length === 0 ? (
            <div className="py-10 text-center text-xs text-zinc-500">All caught up!</div>
          ) : (
            notifications.map((n) => (
              <div
                key={n.id}
                className={`p-3 rounded-xl border ${
                  n.read
                    ? 'bg-[#0A0A0C] border-white/5'
                    : 'bg-amber-400/10 border-amber-400/25'
                }`}
              >
                <div className="text-xs text-white">
                  <span className="font-bold">@{n.actorUsername}</span> {n.message}
                </div>
                <div className="text-[10px] text-zinc-500 mt-1">
                  {new Date(n.createdAt).toLocaleString()}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 7. Creator Account, Permanent ID & Studio Modal                            */
/* -------------------------------------------------------------------------- */
interface CreatorAccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: UserProfile | null;
  videos: VideoPost[];
  series: CreatorSeries[];
  config: AppConfig;
  onOpenLogin: () => void;
  onOpenUpload: () => void;
  onCreatorUpdated: (updated: UserProfile) => void;
  onCreateSeries: (s: CreatorSeries) => void;
}

function previewCreatorId(fullName: string): string {
  const letters = fullName.trim().toUpperCase().replace(/[^A-Z]/g, '');
  const first = letters.charAt(0) || 'X';
  const last = letters.charAt(letters.length - 1) || first;
  return `${first}01${last}00001`;
}

export function CreatorAccountModal({
  isOpen,
  onClose,
  user,
  videos,
  series,
  config,
  onOpenLogin,
  onOpenUpload,
  onCreatorUpdated,
  onCreateSeries,
}: CreatorAccountModalProps) {
  const [fullName, setFullName] = useState(user?.creatorDetails?.fullName || user?.displayName || '');
  const [stageName, setStageName] = useState(
    user?.creatorDetails?.stageName || user?.displayName || ''
  );
  const [category, setCategory] = useState(
    user?.creatorDetails?.category ||
      config.categories.find((c) => c !== 'All') ||
      'Short Films & Acting'
  );
  const [language, setLanguage] = useState(
    user?.creatorDetails?.language || config.languages[0] || 'Malayalam'
  );
  const [phone, setPhone] = useState(user?.creatorDetails?.phone || user?.phone || '');
  const [email, setEmail] = useState(user?.creatorDetails?.email || user?.email || '');
  const [city, setCity] = useState(user?.creatorDetails?.city || '');
  const [bio, setBio] = useState(user?.creatorDetails?.bio || user?.bio || '');
  const [socialLink, setSocialLink] = useState(user?.creatorDetails?.socialLink || '');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [seriesTitle, setSeriesTitle] = useState('');
  const [seriesDesc, setSeriesDesc] = useState('');
  const [creatingSeries, setCreatingSeries] = useState(false);

  useEffect(() => {
    if (isOpen && user) {
      setFullName(user.creatorDetails?.fullName || user.displayName || '');
      setStageName(user.creatorDetails?.stageName || user.displayName || '');
      setCategory(
        user.creatorDetails?.category ||
          config.categories.find((c) => c !== 'All') ||
          'Short Films & Acting'
      );
      setLanguage(user.creatorDetails?.language || config.languages[0] || 'Malayalam');
      setPhone(user.creatorDetails?.phone || user.phone || '');
      setEmail(user.creatorDetails?.email || user.email || '');
      setCity(user.creatorDetails?.city || '');
      setBio(user.creatorDetails?.bio || user.bio || '');
      setSocialLink(user.creatorDetails?.socialLink || '');
      setError('');
    }
  }, [isOpen, user, config.categories, config.languages]);

  if (!isOpen) return null;

  const myVideos = user ? videos.filter((v) => v.creatorId === user.id) : [];
  const mySeries = user ? series.filter((s) => s.creatorId === user.id) : [];
  const totalViews = myVideos.reduce((acc, v) => acc + v.views, 0);
  const totalLikes = myVideos.reduce((acc, v) => acc + v.likes.length, 0);

  const handleApplyCreator = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!fullName.trim() || !phone.trim()) {
      setError('Full Name and Phone Number are required.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const { user: updated } = await api.applyCreator(user.id, {
        fullName: fullName.trim(),
        stageName: stageName.trim() || fullName.trim(),
        category,
        language,
        phone: phone.trim(),
        email: email.trim(),
        city: city.trim(),
        bio: bio.trim(),
        socialLink: socialLink.trim(),
      });
      onCreatorUpdated(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit Creator Application');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateSeries = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !seriesTitle.trim()) return;
    setCreatingSeries(true);
    try {
      const { series: created } = await api.createSeries({
        creatorId: user.id,
        title: seriesTitle.trim(),
        description: seriesDesc.trim(),
      });
      onCreateSeries(created);
      setSeriesTitle('');
      setSeriesDesc('');
    } finally {
      setCreatingSeries(false);
    }
  };

  const status = user?.creatorStatus || 'none';

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl bg-[#121216] border border-white/10 max-h-[90dvh] flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-400" />
            <h2 className="font-display text-lg font-bold text-white">Creator Account</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close creator modal"
            className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center text-zinc-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-5">
          {/* Gate 1: Not Logged In */}
          {!user ? (
            <div className="py-6 text-center space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-amber-400/15 border border-amber-400/35 text-amber-400 flex items-center justify-center mx-auto">
                <LogIn className="w-6 h-6" />
              </div>
              <div className="space-y-1.5">
                <h3 className="font-display text-base font-bold text-white">LOGIN Required</h3>
                <p className="text-xs text-zinc-400 max-w-xs mx-auto">
                  Please sign in first and pick your profile photo from your gallery to unlock Creator
                  Account registration.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenLogin();
                }}
                className="px-6 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-black font-bold text-xs uppercase tracking-wider"
              >
                LOGIN NOW
              </button>
            </div>
          ) : myVideos.length < 1 && status !== 'approved' && status !== 'pending' ? (
            /* Gate 2: Must Upload at least 1 Video */
            <div className="py-6 text-center space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-amber-400/15 border border-amber-400/35 text-amber-400 flex items-center justify-center mx-auto">
                <Film className="w-6 h-6" />
              </div>
              <div className="space-y-1.5">
                <h3 className="font-display text-base font-bold text-white">
                  Upload at Least 1 Video First
                </h3>
                <p className="text-xs text-zinc-400 max-w-xs mx-auto">
                  Creator Account application opens after you upload your first video so our Admin
                  team can review your content.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenUpload();
                }}
                className="px-6 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-black font-bold text-xs uppercase tracking-wider inline-flex items-center gap-2"
              >
                <Upload className="w-4 h-4" />
                <span>Upload First Video</span>
              </button>
            </div>
          ) : status === 'pending' ? (
            /* State 3: CREATOR PENDING */
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-amber-400/10 border border-amber-400/35 space-y-2 text-center">
                <div className="w-12 h-12 rounded-2xl bg-amber-400/20 text-amber-400 flex items-center justify-center mx-auto">
                  <Clock className="w-6 h-6" />
                </div>
                <div className="text-sm font-bold text-amber-300 uppercase tracking-wider">
                  CREATOR PENDING
                </div>
                {user.creatorIdCode && (
                  <div className="inline-block px-3 py-1 rounded-lg bg-[#0A0A0C] border border-amber-400/40 text-xs font-mono-code font-bold text-amber-400">
                    Creator ID: {user.creatorIdCode}
                  </div>
                )}
                <p className="text-xs text-zinc-300 leading-relaxed">
                  Your Creator Account application and {myVideos.length} uploaded video
                  {myVideos.length === 1 ? '' : 's'} are currently under Admin review. Your permanent
                  Creator ID will remain {user.creatorIdCode} across all future logins.
                </p>
              </div>

              {user.creatorDetails && (
                <div className="p-4 rounded-2xl bg-[#0A0A0C] border border-white/10 space-y-2 text-xs">
                  <div className="font-bold text-white">Submitted Details</div>
                  <div className="grid grid-cols-2 gap-2 text-zinc-400">
                    <div>
                      Name: <span className="text-white">{user.creatorDetails.fullName}</span>
                    </div>
                    <div>
                      Stage: <span className="text-white">{user.creatorDetails.stageName}</span>
                    </div>
                    <div>
                      Category: <span className="text-white">{user.creatorDetails.category}</span>
                    </div>
                    <div>
                      Language: <span className="text-white">{user.creatorDetails.language}</span>
                    </div>
                    <div>
                      Phone: <span className="text-white">{user.creatorDetails.phone}</span>
                    </div>
                    <div>
                      City: <span className="text-white">{user.creatorDetails.city || '—'}</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          ) : status === 'approved' ? (
            /* State 4: CREATOR APPROVED + Studio Stats & Series */
            <div className="space-y-5">
              <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-400/40 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-emerald-300 uppercase tracking-wider">
                      CREATOR APPROVED
                    </div>
                    <div className="text-[11px] font-mono-code text-amber-400 font-bold">
                      Permanent ID: {user.creatorIdCode}
                    </div>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-amber-400/15 border border-amber-400/30 text-[10px] font-bold text-amber-300">
                  {user.tier}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2.5 text-center tabular-nums">
                <div className="p-3 rounded-xl bg-[#0A0A0C] border border-white/10">
                  <Film className="w-4 h-4 text-amber-400 mx-auto mb-1" />
                  <div className="text-base font-bold text-white">{totalViews}</div>
                  <div className="text-[11px] text-zinc-400">Total Views</div>
                </div>
                <div className="p-3 rounded-xl bg-[#0A0A0C] border border-white/10">
                  <Heart className="w-4 h-4 text-rose-400 mx-auto mb-1" />
                  <div className="text-base font-bold text-white">{totalLikes}</div>
                  <div className="text-[11px] text-zinc-400">Total Likes</div>
                </div>
                <div className="p-3 rounded-xl bg-[#0A0A0C] border border-white/10">
                  <Wallet className="w-4 h-4 text-emerald-400 mx-auto mb-1" />
                  <div className="text-base font-bold text-white">₹{user.walletBalance}</div>
                  <div className="text-[11px] text-zinc-400">Wallet</div>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#0A0A0C] border border-amber-400/25 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Trophy className="w-5 h-5 text-amber-400" />
                  <div>
                    <div className="text-xs font-bold text-white">
                      {user.tier} · {user.trophiesCount} Trophies
                    </div>
                    <div className="text-[11px] text-zinc-400">
                      Uploaded Videos: {myVideos.length}
                    </div>
                  </div>
                </div>
              </div>

              {/* Series Creation */}
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-400">
                  <ListVideo className="w-4 h-4" />
                  <span>MixMeda Series ({mySeries.length})</span>
                </div>

                {mySeries.map((s) => (
                  <div
                    key={s.id}
                    className="p-3 rounded-xl bg-[#0A0A0C] border border-white/10 flex items-center justify-between"
                  >
                    <div>
                      <div className="text-xs font-bold text-white">{s.title}</div>
                      <div className="text-[11px] text-zinc-400">
                        {s.description || 'Original Series'}
                      </div>
                    </div>
                    <span className="text-[11px] font-bold text-amber-400">Series</span>
                  </div>
                ))}

                <form onSubmit={handleCreateSeries} className="space-y-2 pt-1">
                  <input
                    type="text"
                    value={seriesTitle}
                    onChange={(e) => setSeriesTitle(e.target.value)}
                    placeholder="New Series Title (e.g. Comedy Night Ep)"
                    className="w-full h-10 px-3 rounded-xl bg-[#0A0A0C] border border-white/10 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-amber-400"
                  />
                  <input
                    type="text"
                    value={seriesDesc}
                    onChange={(e) => setSeriesDesc(e.target.value)}
                    placeholder="Short description..."
                    className="w-full h-10 px-3 rounded-xl bg-[#0A0A0C] border border-white/10 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-amber-400"
                  />
                  <button
                    type="submit"
                    disabled={creatingSeries || !seriesTitle.trim()}
                    className="w-full h-10 rounded-xl bg-amber-400 hover:bg-amber-300 text-black font-bold text-xs flex items-center justify-center gap-1.5 disabled:opacity-50"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Create MixMeda Series</span>
                  </button>
                </form>
              </div>
            </div>
          ) : (
            /* State 5: Application Form (none or rejected) */
            <form onSubmit={handleApplyCreator} className="space-y-3.5">
              {status === 'rejected' && (
                <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-xs text-rose-300 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    Previous application was rejected. Update your details and re-submit. Your ID (
                    {user.creatorIdCode}) stays reserved.
                  </span>
                </div>
              )}

              {error && (
                <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-xs text-rose-300">
                  {error}
                </div>
              )}

              <div className="p-3 rounded-xl bg-[#0A0A0C] border border-amber-400/25 flex items-center justify-between gap-2">
                <div>
                  <div className="text-[11px] font-bold text-amber-400 uppercase">
                    Permanent Creator ID Format
                  </div>
                  <div className="text-[11px] text-zinc-400">
                    Assigned once &amp; never changes on login ({myVideos.length} video ready)
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-amber-400/15 border border-amber-400/40 font-mono-code text-xs font-bold text-amber-300 shrink-0">
                  {user.creatorIdCode || previewCreatorId(fullName || user.displayName)}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-300 mb-1">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Libin"
                    required
                    className="w-full h-10 px-3 rounded-xl bg-[#0A0A0C] border border-white/10 text-xs text-white focus:outline-none focus:border-amber-400"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-300 mb-1">
                    Stage / Creator Name
                  </label>
                  <input
                    type="text"
                    value={stageName}
                    onChange={(e) => setStageName(e.target.value)}
                    placeholder="Public creator name"
                    className="w-full h-10 px-3 rounded-xl bg-[#0A0A0C] border border-white/10 text-xs text-white focus:outline-none focus:border-amber-400"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-300 mb-1">
                    Content Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-[#0A0A0C] border border-white/10 text-xs text-white focus:outline-none focus:border-amber-400"
                  >
                    {config.categories
                      .filter((c) => c !== 'All')
                      .map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-300 mb-1">
                    Primary Language
                  </label>
                  <select
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-[#0A0A0C] border border-white/10 text-xs text-white focus:outline-none focus:border-amber-400"
                  >
                    {config.languages.map((lang) => (
                      <option key={lang} value={lang}>
                        {lang}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-300 mb-1">
                    Phone Number *
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 9876543210"
                    required
                    className="w-full h-10 px-3 rounded-xl bg-[#0A0A0C] border border-white/10 text-xs text-white focus:outline-none focus:border-amber-400"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-300 mb-1">
                    Email Address
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="creator@example.com"
                    className="w-full h-10 px-3 rounded-xl bg-[#0A0A0C] border border-white/10 text-xs text-white focus:outline-none focus:border-amber-400"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-300 mb-1">
                    City / Location
                  </label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Kochi, Kerala"
                    className="w-full h-10 px-3 rounded-xl bg-[#0A0A0C] border border-white/10 text-xs text-white focus:outline-none focus:border-amber-400"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-300 mb-1">
                    Social / Portfolio Link
                  </label>
                  <input
                    type="text"
                    value={socialLink}
                    onChange={(e) => setSocialLink(e.target.value)}
                    placeholder="Instagram / YouTube link"
                    className="w-full h-10 px-3 rounded-xl bg-[#0A0A0C] border border-white/10 text-xs text-white focus:outline-none focus:border-amber-400"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-zinc-300 mb-1">
                  Creator Bio
                </label>
                <textarea
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  rows={2}
                  placeholder="Tell viewers about your content style..."
                  className="w-full p-3 rounded-xl bg-[#0A0A0C] border border-white/10 text-xs text-white focus:outline-none focus:border-amber-400"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full h-11 rounded-xl bg-amber-400 hover:bg-amber-300 text-black font-bold text-xs uppercase tracking-wider disabled:opacity-50"
              >
                {submitting ? 'Submitting Application...' : 'Submit Creator Application'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 8. Reliable Share Sheet Modal                                              */
/* -------------------------------------------------------------------------- */
export async function copyTextReliable(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fallback below
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

interface ShareModalProps {
  video: VideoPost | null;
  onClose: () => void;
  onCopySuccess: () => void;
  onDownload: (video: VideoPost) => void;
}

export function ShareModal({ video, onClose, onCopySuccess, onDownload }: ShareModalProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setCopied(false);
  }, [video?.id]);

  if (!video) return null;

  const shareUrl = `${window.location.origin}/?reel=${encodeURIComponent(video.id)}`;
  const shareText = `${video.title} — Watch on mixmeda!`;
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(`${shareText}\n${shareUrl}`)}`;
  const telegramUrl = `https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(shareText)}`;
  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const handleCopy = async () => {
    const ok = await copyTextReliable(shareUrl);
    if (ok) {
      setCopied(true);
      onCopySuccess();
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleNativeShare = async () => {
    try {
      await navigator.share({
        title: video.title,
        text: video.caption || shareText,
        url: shareUrl,
      });
    } catch {
      await handleCopy();
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-[#121216] border border-white/10 p-5 space-y-4"
      >
        <div className="w-10 h-1 bg-zinc-700 rounded-full mx-auto sm:hidden" />
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={video.mediaType === 'video' ? video.thumbnailUrl : video.mediaUrl}
              alt={video.title}
              referrerPolicy="no-referrer"
              className="w-11 h-14 rounded-xl object-cover border border-white/10 shrink-0 bg-zinc-900"
            />
            <div className="min-w-0">
              <div className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
                Share Reel
              </div>
              <div className="text-sm font-bold text-white truncate">{video.title}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share sheet"
            className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center text-zinc-400 hover:text-white shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-2 p-2 rounded-xl bg-[#0A0A0C] border border-white/10">
          <input
            type="text"
            readOnly
            value={shareUrl}
            onFocus={(e) => e.currentTarget.select()}
            className="flex-1 bg-transparent text-xs text-zinc-300 px-2 focus:outline-none truncate"
          />
          <button
            type="button"
            onClick={handleCopy}
            className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-black font-bold text-xs flex items-center gap-1.5 shrink-0"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="py-3 px-2 rounded-2xl bg-[#18181D] hover:bg-white/10 border border-white/10 flex flex-col items-center gap-1.5 text-center"
          >
            <span className="w-9 h-9 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
              <MessageCircle className="w-4 h-4" />
            </span>
            <span className="text-[11px] font-semibold text-white">WhatsApp</span>
          </a>

          <a
            href={telegramUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="py-3 px-2 rounded-2xl bg-[#18181D] hover:bg-white/10 border border-white/10 flex flex-col items-center gap-1.5 text-center"
          >
            <span className="w-9 h-9 rounded-full bg-sky-500/20 text-sky-400 flex items-center justify-center">
              <Send className="w-4 h-4" />
            </span>
            <span className="text-[11px] font-semibold text-white">Telegram</span>
          </a>

          {canNativeShare ? (
            <button
              type="button"
              onClick={handleNativeShare}
              className="py-3 px-2 rounded-2xl bg-[#18181D] hover:bg-white/10 border border-white/10 flex flex-col items-center gap-1.5 text-center"
            >
              <span className="w-9 h-9 rounded-full bg-amber-400/20 text-amber-400 flex items-center justify-center">
                <Share2 className="w-4 h-4" />
              </span>
              <span className="text-[11px] font-semibold text-white">More Apps</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                onDownload(video);
                onClose();
              }}
              className="py-3 px-2 rounded-2xl bg-[#18181D] hover:bg-white/10 border border-white/10 flex flex-col items-center gap-1.5 text-center"
            >
              <span className="w-9 h-9 rounded-full bg-amber-400/20 text-amber-400 flex items-center justify-center">
                <Download className="w-4 h-4" />
              </span>
              <span className="text-[11px] font-semibold text-white">Download</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

