import express from 'express';
import fs from 'fs';
import path from 'path';
import multer from 'multer';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { fileURLToPath } from 'url';
import type {
  AppConfig,
  AppNotification,
  CreatorSeries,
  DirectMessage,
  MixMedaDatabase,
  UserProfile,
  VideoPost,
} from './src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.resolve(__dirname, 'data');
const UPLOADS_DIR = path.resolve(__dirname, 'uploads');
const DB_FILE = path.join(DATA_DIR, 'mixmeda-db.json');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const DEFAULT_CONFIG: AppConfig = {
  appName: 'mixmeda',
  tagline: 'Short Films, Reels & Creator Studio',
  maxPromotedFeedSlots: 15,
  features: {
    enableFollowSystem: true,
    enableLikes: true,
    enableComments: true,
    enableShares: true,
    enableDownloads: true,
    enableDirectMessages: true,
    enableVideoUploads: true,
    enablePromotions: true,
    enableSeries: true,
    enableCreatorWallet: true,
    enableVerifiedBadges: true,
    enableNotifications: true,
    requireLoginToPost: false,
    requireLoginToInteract: false,
    maintenanceMode: false,
  },
  categories: [
    'All',
    'Short Films & Acting',
    'Music & Singing',
    'Comedy & Entertainment',
    'Dance & Choreography',
    'Cinema & Drama Series',
    'Vlogs & Lifestyle',
    'Tech & Gaming',
  ],
  languages: ['Malayalam', 'Tamil', 'Hindi', 'English', 'Kannada', 'Telugu'],
  firebase: {
    enabled: false,
    apiKey: '',
    authDomain: '',
    projectId: '',
    storageBucket: '',
    messagingSenderId: '',
    appId: '',
    measurementId: '',
    databaseURL: '',
    useFirebaseAuth: true,
    useFirestoreSync: true,
    useFirebaseStorage: true,
  },
  backendStorage: {
    provider: 'local-server',
    serverBaseUrl: '',
    uploadEndpoint: '/api/upload',
    cdnBaseUrl: '',
    bucketName: 'mixmeda-media-bucket',
    region: 'asia-south1',
    apiKeyRef: '',
    maxFileSizeMb: 2048,
    allowedFormats: ['video/mp4', 'video/webm', 'video/quicktime', 'image/jpeg', 'image/png'],
    enableApkBridge: true,
  },
  loginSystem: {
    allowEmailPassword: true,
    allowPhoneOtp: true,
    allowGoogleLogin: true,
    allowGalleryDirectLogin: true,
    allowGuestMode: true,
    autoApproveCreators: true,
    adminPasscode: 'Vengakkal',
    googleClientId: '',
    googleAndroidClientId: '',
    androidPackageId: 'com.mixmeda.app',
    androidSha1: '',
  },
};

function createSeedDatabase(): MixMedaDatabase {
  const now = Date.now();
  const users: UserProfile[] = [
    {
      id: 'user_admin',
      username: 'mixmeda_admin',
      displayName: 'mixmeda Admin',
      bio: 'Official MixMeda Creator & Administrator',
      avatarUrl: '/src/assets/images/mixmeda_logo_1797172504094.jpg',
      role: 'admin',
      tier: 'Official',
      isVerified: true,
      email: 'admin@mixmeda.app',
      followers: [],
      following: [],
      savedVideos: [],
      walletBalance: 0,
      trophiesCount: 0,
      subscriptionStatus: 'active',
      createdAt: new Date(now).toISOString(),
    },
  ];

  return {
    users,
    videos: [],
    series: [],
    messages: [],
    notifications: [],
    config: DEFAULT_CONFIG,
  };
}

const LEGACY_DEMO_USER_IDS = new Set(['user_amj252', 'user_libin', 'user_arjun', 'user_meera']);
const LEGACY_DEMO_VIDEO_IDS = new Set(['vid_kerala_1', 'vid_music_2', 'vid_dance_3']);

const liveClients = new Set<express.Response>();
const MAX_SSE_CLIENTS = 2000;
let liveBroadcastTimer: ReturnType<typeof setTimeout> | null = null;

function broadcastLiveUpdate(): void {
  if (liveBroadcastTimer || liveClients.size === 0) return;
  liveBroadcastTimer = setTimeout(() => {
    liveBroadcastTimer = null;
    const payload = `data: ${JSON.stringify({ type: 'sync', ts: Date.now() })}\n\n`;
    for (const client of liveClients) {
      try {
        client.write(payload);
      } catch {
        liveClients.delete(client);
      }
    }
  }, 150);
}

function generateCreatorIdCode(fullName: string, sequenceNum: number): string {
  const lettersOnly = fullName.trim().replace(/[^a-zA-Z]/g, '');
  const fallback = fullName.trim().replace(/\s+/g, '');
  const source = lettersOnly || fallback || 'CREATOR';
  const firstLetter = source.charAt(0).toUpperCase();
  const lastLetter = source.charAt(source.length - 1).toUpperCase();

  const safeSeq = Math.max(1, sequenceNum);
  const batch = Math.floor((safeSeq - 1) / 99999) + 1;
  const unit = ((safeSeq - 1) % 99999) + 1;

  const batchStr = String(batch).padStart(2, '0');
  const unitStr = String(unit).padStart(5, '0');
  return `${firstLetter}${batchStr}${lastLetter}${unitStr}`;
}

let cachedDb: MixMedaDatabase | null = null;
let diskFlushTimer: ReturnType<typeof setTimeout> | null = null;

function flushDbToDisk(): void {
  if (!cachedDb) return;
  try {
    const tmpFile = `${DB_FILE}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(cachedDb, null, 2), 'utf8');
    fs.renameSync(tmpFile, DB_FILE);
  } catch {
    // ignore transient disk write errors; in-memory state remains intact
  }
}

function readDb(): MixMedaDatabase {
  if (cachedDb) return cachedDb;
  if (!fs.existsSync(DB_FILE)) {
    const seed = createSeedDatabase();
    cachedDb = seed;
    flushDbToDisk();
    return cachedDb;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw) as MixMedaDatabase;
    const hasLegacy =
      (parsed.videos || []).some((v) => LEGACY_DEMO_VIDEO_IDS.has(v.id)) ||
      (parsed.users || []).some((u) => LEGACY_DEMO_USER_IDS.has(u.id));

    const cleanUsers = (parsed.users || []).filter((u) => !LEGACY_DEMO_USER_IDS.has(u.id));
    const seed = createSeedDatabase();
    const db: MixMedaDatabase = {
      users: cleanUsers.length > 0 ? cleanUsers : seed.users,
      videos: (parsed.videos || []).filter((v) => !LEGACY_DEMO_VIDEO_IDS.has(v.id)),
      series: (parsed.series || []).filter((s) => s.id !== 'series_pachil'),
      messages: (parsed.messages || []).filter((m) => m.id !== 'msg_1' && m.id !== 'msg_2'),
      notifications: (parsed.notifications || [])
        .filter((n) => n.id !== 'notif_1' && n.id !== 'notif_2')
        .slice(0, 200),
      creatorSequenceCounter: parsed.creatorSequenceCounter || 0,
      config: {
        ...DEFAULT_CONFIG,
        ...(parsed.config || {}),
        features: { ...DEFAULT_CONFIG.features, ...(parsed.config?.features || {}) },
        firebase: { ...DEFAULT_CONFIG.firebase, ...(parsed.config?.firebase || {}) },
        backendStorage: {
          ...DEFAULT_CONFIG.backendStorage,
          ...(parsed.config?.backendStorage || {}),
        },
        loginSystem: {
          ...DEFAULT_CONFIG.loginSystem,
          ...(parsed.config?.loginSystem || {}),
          adminPasscode:
            !parsed.config?.loginSystem?.adminPasscode ||
            parsed.config?.loginSystem?.adminPasscode === 'mixmeda-admin'
              ? 'Vengakkal'
              : parsed.config.loginSystem.adminPasscode,
        },
      },
    };
    cachedDb = db;
    if (hasLegacy || parsed.config?.loginSystem?.adminPasscode === 'mixmeda-admin') {
      flushDbToDisk();
    }
    return cachedDb;
  } catch {
    const seed = createSeedDatabase();
    cachedDb = seed;
    flushDbToDisk();
    return cachedDb;
  }
}

function writeDb(db: MixMedaDatabase, options?: { silent?: boolean }): void {
  if (db.notifications.length > 200) {
    db.notifications = db.notifications.slice(0, 200);
  }
  cachedDb = db;
  if (!diskFlushTimer) {
    diskFlushTimer = setTimeout(() => {
      diskFlushTimer = null;
      flushDbToDisk();
    }, 250);
  }
  if (!options?.silent) {
    broadcastLiveUpdate();
  }
}

function bumpUserCategoryAffinity(db: MixMedaDatabase, userId: string | undefined, category: string, weight: number): UserProfile | undefined {
  if (!userId || !category) return undefined;
  const user = db.users.find((u) => u.id === userId);
  if (!user) return undefined;
  if (!user.categoryAffinity) user.categoryAffinity = {};
  user.categoryAffinity[category] = (user.categoryAffinity[category] || 0) + weight;
  return user;
}

function sanitizeConfigForPublic(config: AppConfig): AppConfig {
  return {
    ...config,
    loginSystem: {
      ...config.loginSystem,
      adminPasscode: '',
    },
    backendStorage: {
      ...config.backendStorage,
      apiKeyRef: config.backendStorage.apiKeyRef ? '••••••••' : '',
    },
  };
}

const execFileAsync = promisify(execFile);

const VIDEO_EXT_REGEX = /\.(mp4|mov|m4v|webm|mkv|avi|3gp|flv|wmv)$/i;

function formatDurationLabel(seconds?: number): string {
  if (!seconds || !Number.isFinite(seconds) || seconds <= 0) return '0:15';
  const totalSec = Math.max(1, Math.round(seconds));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

async function probeVideoMeta(
  filePath: string
): Promise<{ width: number; height: number; duration: number }> {
  try {
    const { stdout } = await execFileAsync('ffprobe', [
      '-v',
      'error',
      '-select_streams',
      'v:0',
      '-show_entries',
      'stream=width,height,duration:format=duration',
      '-of',
      'json',
      filePath,
    ]);
    const parsed = JSON.parse(stdout) as {
      streams?: Array<{ width?: number; height?: number; duration?: string }>;
      format?: { duration?: string };
    };
    const stream = parsed.streams?.[0];
    const width = Number(stream?.width || 0);
    const height = Number(stream?.height || 0);
    const duration = Number(stream?.duration || parsed.format?.duration || 0);
    return { width, height, duration };
  } catch {
    return { width: 0, height: 0, duration: 0 };
  }
}

async function transcodeVideoTo720p(
  inputPath: string,
  outputPath: string,
  thumbPath?: string
): Promise<{ width: number; height: number; durationLabel: string; hasThumb: boolean }> {
  await execFileAsync(
    'ffmpeg',
    [
      '-y',
      '-i',
      inputPath,
      '-map',
      '0:v:0',
      '-map',
      '0:a?',
      '-vf',
      'scale=w=if(gte(iw\\,ih)\\,-2\\,720):h=if(gte(iw\\,ih)\\,720\\,-2),setsar=1',
      '-c:v',
      'libx264',
      '-preset',
      'veryfast',
      '-crf',
      '23',
      '-pix_fmt',
      'yuv420p',
      '-c:a',
      'aac',
      '-b:a',
      '128k',
      '-movflags',
      '+faststart',
      outputPath,
    ],
    { maxBuffer: 20 * 1024 * 1024 }
  );

  let hasThumb = false;
  if (thumbPath) {
    try {
      await execFileAsync('ffmpeg', [
        '-y',
        '-ss',
        '0.2',
        '-i',
        outputPath,
        '-vframes',
        '1',
        '-q:v',
        '3',
        thumbPath,
      ]);
      hasThumb = fs.existsSync(thumbPath);
    } catch {
      try {
        await execFileAsync('ffmpeg', [
          '-y',
          '-i',
          outputPath,
          '-vframes',
          '1',
          '-q:v',
          '3',
          thumbPath,
        ]);
        hasThumb = fs.existsSync(thumbPath);
      } catch {
        hasThumb = false;
      }
    }
  }

  const meta = await probeVideoMeta(outputPath);
  return {
    width: meta.width,
    height: meta.height,
    durationLabel: formatDurationLabel(meta.duration),
    hasThumb,
  };
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, UPLOADS_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname) || '.mp4';
    const safeName = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}${ext}`;
    cb(null, safeName);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 2 * 1024 * 1024 * 1024 },
});

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));
  app.use(
    '/uploads',
    express.static(UPLOADS_DIR, {
      maxAge: '30d',
      acceptRanges: true,
    })
  );

  // CORS header for external APK testing
  app.use('/api', (req, res, next) => {
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Content-Type,Authorization,X-Admin-Passcode');
    if (req.method === 'OPTIONS') {
      res.sendStatus(204);
      return;
    }
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, app: 'mixmeda', timestamp: new Date().toISOString() });
  });

  app.get('/api/live', (req, res) => {
    if (liveClients.size >= MAX_SSE_CLIENTS) {
      res.status(503).json({ error: 'Live stream capacity reached, retry shortly' });
      return;
    }
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    });
    res.write(`data: ${JSON.stringify({ type: 'connected', ts: Date.now() })}\n\n`);
    liveClients.add(res);

    const keepAlive = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        clearInterval(keepAlive);
        liveClients.delete(res);
      }
    }, 25000);

    req.on('close', () => {
      clearInterval(keepAlive);
      liveClients.delete(res);
    });
  });

  app.get('/api/bootstrap', (_req, res) => {
    const db = readDb();
    res.json({
      users: db.users,
      videos: db.videos,
      series: db.series,
      messages: db.messages,
      notifications: db.notifications,
      config: sanitizeConfigForPublic(db.config),
    });
  });

  app.post('/api/upload', (req, res, next) => {
    req.setTimeout(0);
    res.setTimeout(0);
    upload.single('file')(req, res, async (err) => {
      if (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Upload failed' });
        return;
      }
      if (!req.file) {
        res.status(400).json({ error: 'No media file received' });
        return;
      }

      const isVideo =
        req.file.mimetype.startsWith('video/') || VIDEO_EXT_REGEX.test(req.file.originalname);

      if (!isVideo) {
        res.json({
          url: `/uploads/${req.file.filename}`,
          thumbnailUrl: `/uploads/${req.file.filename}`,
          filename: req.file.filename,
          originalName: req.file.originalname,
          mimeType: req.file.mimetype,
          mediaType: 'image',
          sizeBytes: req.file.size,
          originalSizeBytes: req.file.size,
        });
        return;
      }

      const rawPath = req.file.path;
      const baseName = path.basename(req.file.filename, path.extname(req.file.filename));
      const outFilename = `${baseName}_720p.mp4`;
      const outPath = path.join(UPLOADS_DIR, outFilename);
      const thumbFilename = `${baseName}_720p_thumb.jpg`;
      const thumbPath = path.join(UPLOADS_DIR, thumbFilename);

      try {
        const result = await transcodeVideoTo720p(rawPath, outPath, thumbPath);
        const finalStats = fs.statSync(outPath);
        try {
          if (fs.existsSync(rawPath) && rawPath !== outPath) {
            fs.unlinkSync(rawPath);
          }
        } catch {
          // ignore cleanup errors
        }

        res.json({
          url: `/uploads/${outFilename}`,
          thumbnailUrl: result.hasThumb ? `/uploads/${thumbFilename}` : `/uploads/${outFilename}`,
          filename: outFilename,
          originalName: req.file.originalname,
          mimeType: 'video/mp4',
          mediaType: 'video',
          resolution: '720p',
          width: result.width,
          height: result.height,
          durationLabel: result.durationLabel,
          originalSizeBytes: req.file.size,
          sizeBytes: finalStats.size,
        });
      } catch (transcodeErr) {
        try {
          if (fs.existsSync(rawPath)) fs.unlinkSync(rawPath);
          if (fs.existsSync(outPath)) fs.unlinkSync(outPath);
        } catch {
          // ignore cleanup errors
        }
        next(
          transcodeErr instanceof Error
            ? transcodeErr
            : new Error('Failed to convert uploaded video to 720p')
        );
      }
    });
  });

  app.post('/api/videos', (req, res) => {
    const db = readDb();
    if (!db.config.features.enableVideoUploads) {
      res.status(403).json({ error: 'Video uploads are currently disabled by Admin.' });
      return;
    }
    const {
      creatorId,
      title,
      caption,
      category,
      language,
      mediaUrl,
      thumbnailUrl,
      mediaType,
      durationLabel,
      seriesId,
      seriesTitle,
      requestPromote,
    } = req.body as Record<string, unknown>;

    if (!creatorId || !title || !mediaUrl) {
      res.status(400).json({ error: 'Missing required video fields (creatorId, title, mediaUrl).' });
      return;
    }

    const newVideo: VideoPost = {
      id: `vid_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      creatorId: String(creatorId),
      title: String(title).slice(0, 120),
      caption: String(caption || '').slice(0, 300),
      category: String(category || db.config.categories[1] || 'Short Films & Acting'),
      language: String(language || db.config.languages[0] || 'Malayalam'),
      mediaUrl: String(mediaUrl),
      thumbnailUrl: String(thumbnailUrl || mediaUrl),
      mediaType: mediaType === 'video' ? 'video' : 'image',
      durationLabel: durationLabel ? String(durationLabel) : mediaType === 'video' ? '0:30' : '0:15',
      seriesId: seriesId ? String(seriesId) : undefined,
      seriesTitle: seriesTitle ? String(seriesTitle) : undefined,
      likes: [],
      shares: 0,
      views: 1,
      downloads: 0,
      comments: [],
      promotionStatus: requestPromote ? 'pending' : 'none',
      promotedViews: 0,
      promotedLikes: 0,
      promotedShares: 0,
      createdAt: new Date().toISOString(),
    };

    db.videos.unshift(newVideo);
    writeDb(db);
    res.json({ video: newVideo });
  });

  app.post('/api/videos/:id/like', (req, res) => {
    const db = readDb();
    if (!db.config.features.enableLikes) {
      res.status(403).json({ error: 'Likes disabled by Admin.' });
      return;
    }
    const video = db.videos.find((v) => v.id === req.params.id);
    if (!video) {
      res.status(404).json({ error: 'Video not found' });
      return;
    }
    const userId = String(req.body.userId || '');
    if (!userId) {
      res.status(400).json({ error: 'userId required' });
      return;
    }
    const idx = video.likes.indexOf(userId);
    let liked = false;
    if (idx === -1) {
      video.likes.push(userId);
      liked = true;
      bumpUserCategoryAffinity(db, userId, video.category, 3);
      if (video.promotionStatus === 'approved') {
        video.promotedLikes += 1;
      }
      const actor = db.users.find((u) => u.id === userId);
      if (actor && video.creatorId !== userId) {
        db.notifications.unshift({
          id: `notif_${Date.now()}`,
          userId: video.creatorId,
          actorName: actor.displayName,
          actorUsername: actor.username,
          type: 'like',
          message: `liked your reel "${video.title.slice(0, 36)}"`,
          createdAt: new Date().toISOString(),
          read: false,
        });
      }
    } else {
      video.likes.splice(idx, 1);
    }
    writeDb(db, { silent: true });
    res.json({ video, liked });
  });

  app.post('/api/videos/:id/comment', (req, res) => {
    const db = readDb();
    if (!db.config.features.enableComments) {
      res.status(403).json({ error: 'Comments disabled by Admin.' });
      return;
    }
    const video = db.videos.find((v) => v.id === req.params.id);
    if (!video) {
      res.status(404).json({ error: 'Video not found' });
      return;
    }
    const { userId, text } = req.body as { userId?: string; text?: string };
    if (!userId || !text?.trim()) {
      res.status(400).json({ error: 'Comment text required' });
      return;
    }
    const actor = db.users.find((u) => u.id === userId);
    const comment = {
      id: `cmt_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      userId,
      username: actor?.username || 'creator',
      displayName: actor?.displayName || 'Creator',
      avatarUrl: actor?.avatarUrl || '/src/assets/images/mixmeda_logo_1797172504094.jpg',
      text: text.trim().slice(0, 280),
      createdAt: new Date().toISOString(),
    };
    video.comments.unshift(comment);
    bumpUserCategoryAffinity(db, userId, video.category, 2);
    if (actor && video.creatorId !== userId) {
      db.notifications.unshift({
        id: `notif_${Date.now()}`,
        userId: video.creatorId,
        actorName: actor.displayName,
        actorUsername: actor.username,
        type: 'comment',
        message: `commented: "${comment.text.slice(0, 40)}"`,
        createdAt: new Date().toISOString(),
        read: false,
      });
    }
    writeDb(db);
    res.json({ video, comment });
  });

  app.post('/api/videos/:id/share', (req, res) => {
    const db = readDb();
    const video = db.videos.find((v) => v.id === req.params.id);
    if (!video) {
      res.status(404).json({ error: 'Video not found' });
      return;
    }
    video.shares += 1;
    if (video.promotionStatus === 'approved') {
      video.promotedShares += 1;
    }
    writeDb(db, { silent: true });
    res.json({ video });
  });

  app.post('/api/videos/:id/view', (req, res) => {
    const db = readDb();
    const video = db.videos.find((v) => v.id === req.params.id);
    if (!video) {
      res.status(404).json({ error: 'Video not found' });
      return;
    }
    video.views += 1;
    if (video.promotionStatus === 'approved') {
      video.promotedViews += 1;
    }
    const viewerId = req.body && typeof req.body.userId === 'string' ? req.body.userId : undefined;
    const updatedUser = bumpUserCategoryAffinity(db, viewerId, video.category, 1);
    writeDb(db, { silent: true });
    res.json({ video, user: updatedUser });
  });

  app.post('/api/videos/:id/download', (req, res) => {
    const db = readDb();
    const video = db.videos.find((v) => v.id === req.params.id);
    if (!video) {
      res.status(404).json({ error: 'Video not found' });
      return;
    }
    video.downloads += 1;
    writeDb(db, { silent: true });
    res.json({ video });
  });

  app.get('/api/videos/:id/file', async (req, res) => {
    const db = readDb();
    const video = db.videos.find((v) => v.id === req.params.id);
    if (!video) {
      res.status(404).json({ error: 'Video not found' });
      return;
    }
    const cleanTitle = video.title.replace(/[^a-z0-9_-]/gi, '_') || 'mixmeda_video';

    if (video.mediaUrl.startsWith('/uploads/')) {
      const safeFile = path.basename(video.mediaUrl);
      const localPath = path.join(UPLOADS_DIR, safeFile);
      if (!fs.existsSync(localPath)) {
        res.status(404).json({ error: 'Media file not found on server' });
        return;
      }

      if (video.mediaType === 'video') {
        const meta = await probeVideoMeta(localPath);
        const minSide = Math.min(meta.width || 0, meta.height || 0);
        if (minSide !== 720 && !safeFile.endsWith('_720p.mp4')) {
          const baseName = path.basename(safeFile, path.extname(safeFile));
          const convertedName = `${baseName}_720p.mp4`;
          const convertedPath = path.join(UPLOADS_DIR, convertedName);
          try {
            await transcodeVideoTo720p(localPath, convertedPath);
            video.mediaUrl = `/uploads/${convertedName}`;
            writeDb(db);
            res.download(convertedPath, `${cleanTitle}_720p.mp4`);
            return;
          } catch {
            // fall through to existing file if transcode fails
          }
        }
        res.download(localPath, `${cleanTitle}_720p.mp4`);
        return;
      }

      res.download(localPath, `${cleanTitle}${path.extname(safeFile) || '.jpg'}`);
      return;
    }

    res.redirect(video.mediaUrl);
  });

  app.post('/api/videos/:id/promote', (req, res) => {
    const db = readDb();
    if (!db.config.features.enablePromotions) {
      res.status(403).json({ error: 'Promotions disabled by Admin.' });
      return;
    }
    const video = db.videos.find((v) => v.id === req.params.id);
    if (!video) {
      res.status(404).json({ error: 'Video not found' });
      return;
    }
    video.promotionStatus = 'pending';
    const actor = db.users.find((u) => u.id === video.creatorId);
    db.notifications.unshift({
      id: `notif_${Date.now()}`,
      userId: 'user_admin',
      actorName: actor?.displayName || 'Creator',
      actorUsername: actor?.username || 'creator',
      type: 'promote',
      message: `requested promotion approval for "${video.title.slice(0, 36)}"`,
      createdAt: new Date().toISOString(),
      read: false,
    });
    writeDb(db);
    res.json({ video });
  });

  app.post('/api/videos/:id/save', (req, res) => {
    const db = readDb();
    const userId = String(req.body.userId || '');
    const user = db.users.find((u) => u.id === userId);
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    const idx = user.savedVideos.indexOf(req.params.id);
    if (idx === -1) {
      user.savedVideos.push(req.params.id);
    } else {
      user.savedVideos.splice(idx, 1);
    }
    writeDb(db);
    res.json({ user });
  });

  app.delete('/api/videos/:id', (req, res) => {
    const db = readDb();
    db.videos = db.videos.filter((v) => v.id !== req.params.id);
    writeDb(db);
    res.json({ ok: true });
  });

  app.post('/api/users/auth', (req, res) => {
    const db = readDb();
    const { mode, email, phone, username, displayName, avatarUrl, provider } = req.body as {
      mode?: 'login' | 'register' | 'phone' | 'google' | 'guest';
      email?: string;
      phone?: string;
      username?: string;
      displayName?: string;
      avatarUrl?: string;
      provider?: string;
    };

    if (mode === 'guest') {
      const cleanName = displayName?.trim() || 'Creator';
      const cleanUser =
        displayName?.trim()
          ? displayName
              .trim()
              .toLowerCase()
              .replace(/[^a-z0-9_]/g, '') || `creator_${Math.floor(1000 + Math.random() * 9000)}`
          : `creator_${Math.floor(1000 + Math.random() * 9000)}`;
      const guestUser: UserProfile = {
        id: `user_guest_${Date.now().toString().slice(-4)}`,
        username: cleanUser,
        displayName: cleanName,
        bio: 'Short-Film & Reel Creator',
        avatarUrl: avatarUrl || '',
        role: 'creator',
        tier: 'Creator',
        creatorStatus: 'none',
        isVerified: false,
        followers: [],
        following: [],
        savedVideos: [],
        walletBalance: 0,
        trophiesCount: 0,
        subscriptionStatus: 'none',
        createdAt: new Date().toISOString(),
      };
      db.users.push(guestUser);
      writeDb(db);
      res.json({ user: guestUser });
      return;
    }

    let existing: UserProfile | undefined;
    if (email) {
      existing = db.users.find((u) => u.email?.toLowerCase() === email.toLowerCase());
    } else if (phone) {
      existing = db.users.find((u) => u.phone === phone);
    } else if (username) {
      existing = db.users.find((u) => u.username.toLowerCase() === username.toLowerCase());
    }

    if (existing) {
      if (existing.isSuspended) {
        res.status(403).json({ error: 'This account has been suspended by an administrator.' });
        return;
      }
      let changed = false;
      if (avatarUrl) {
        existing.avatarUrl = avatarUrl;
        changed = true;
      }
      if (displayName?.trim() && (!existing.displayName || existing.displayName === 'Creator')) {
        existing.displayName = displayName.trim().slice(0, 60);
        changed = true;
      }
      if (changed) {
        writeDb(db);
      }
      res.json({ user: existing });
      return;
    }

    const cleanUsername = (
      username ||
      displayName ||
      email?.split('@')[0] ||
      `creator_${Math.floor(1000 + Math.random() * 9000)}`
    )
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, '');

    const newUser: UserProfile = {
      id: `user_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      username: cleanUsername || `user_${Date.now().toString().slice(-4)}`,
      displayName: displayName || cleanUsername || 'MixMeda User',
      bio: provider ? `Signed in via ${provider} · MixMeda` : 'MixMeda Member',
      avatarUrl: avatarUrl || '',
      role: 'creator',
      tier: 'Creator',
      isVerified: false,
      creatorStatus: 'none',
      email: email || undefined,
      phone: phone || undefined,
      followers: [],
      following: [],
      savedVideos: [],
      walletBalance: 0,
      trophiesCount: 0,
      subscriptionStatus: 'none',
      createdAt: new Date().toISOString(),
    };

    db.users.push(newUser);
    writeDb(db);
    res.json({ user: newUser });
  });

  app.post('/api/users/:id/creator-apply', (req, res) => {
    const db = readDb();
    const user = db.users.find((u) => u.id === req.params.id);
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    const userVideosCount = db.videos.filter((v) => v.creatorId === user.id).length;
    if (userVideosCount < 1) {
      res.status(400).json({
        error: 'Please upload at least 1 video before applying for a Creator Account.',
      });
      return;
    }

    const { fullName, stageName, category, language, phone, email, city, bio, socialLink } =
      req.body as {
        fullName?: string;
        stageName?: string;
        category?: string;
        language?: string;
        phone?: string;
        email?: string;
        city?: string;
        bio?: string;
        socialLink?: string;
      };

    if (!fullName?.trim() || !phone?.trim()) {
      res.status(400).json({ error: 'Full Name and Phone Number are required.' });
      return;
    }

    // Generate permanent Creator ID ONLY if not already assigned (never changes on re-login)
    if (!user.creatorIdCode) {
      const nextSeq = (db.creatorSequenceCounter || 0) + 1;
      db.creatorSequenceCounter = nextSeq;
      user.creatorIdCode = generateCreatorIdCode(fullName.trim(), nextSeq);
    }

    user.creatorStatus = 'pending';
    user.creatorDetails = {
      fullName: fullName.trim().slice(0, 80),
      stageName: (stageName || user.displayName || fullName).trim().slice(0, 80),
      category: String(category || 'Short Films & Acting'),
      language: String(language || 'Malayalam'),
      phone: phone.trim().slice(0, 30),
      email: (email || user.email || '').trim().slice(0, 100),
      city: String(city || '').trim().slice(0, 80),
      bio: String(bio || user.bio || '').trim().slice(0, 200),
      socialLink: String(socialLink || '').trim().slice(0, 200),
      submittedAt: new Date().toISOString(),
    };
    if (stageName?.trim()) user.displayName = stageName.trim().slice(0, 60);
    if (bio?.trim()) user.bio = bio.trim().slice(0, 160);
    if (phone?.trim()) user.phone = phone.trim();
    if (email?.trim()) user.email = email.trim();

    db.notifications.unshift({
      id: `notif_${Date.now()}`,
      userId: 'user_admin',
      actorName: user.displayName,
      actorUsername: user.username,
      type: 'system',
      message: `applied for Creator Account (${user.creatorIdCode})`,
      createdAt: new Date().toISOString(),
      read: false,
    });

    writeDb(db);
    res.json({ user });
  });

  app.put('/api/users/:id', (req, res) => {
    const db = readDb();
    const user = db.users.find((u) => u.id === req.params.id);
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    const { displayName, username, bio, avatarUrl } = req.body as Partial<UserProfile>;
    if (displayName !== undefined) user.displayName = String(displayName).slice(0, 60);
    if (username !== undefined) user.username = String(username).toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 30);
    if (bio !== undefined) user.bio = String(bio).slice(0, 160);
    if (avatarUrl !== undefined) user.avatarUrl = String(avatarUrl);
    writeDb(db);
    res.json({ user });
  });

  app.post('/api/users/:id/follow', (req, res) => {
    const db = readDb();
    if (!db.config.features.enableFollowSystem) {
      res.status(403).json({ error: 'Follow system is disabled by Admin.' });
      return;
    }
    const targetUser = db.users.find((u) => u.id === req.params.id);
    const followerId = String(req.body.followerId || '');
    const followerUser = db.users.find((u) => u.id === followerId);

    if (!targetUser || !followerUser || targetUser.id === followerUser.id) {
      res.status(400).json({ error: 'Invalid follow target or actor' });
      return;
    }

    const isAlreadyFollowing = followerUser.following.includes(targetUser.id);
    if (isAlreadyFollowing) {
      followerUser.following = followerUser.following.filter((id) => id !== targetUser.id);
      targetUser.followers = targetUser.followers.filter((id) => id !== followerUser.id);
    } else {
      followerUser.following.push(targetUser.id);
      targetUser.followers.push(followerUser.id);
      db.notifications.unshift({
        id: `notif_${Date.now()}`,
        userId: targetUser.id,
        actorName: followerUser.displayName,
        actorUsername: followerUser.username,
        type: 'follow',
        message: 'started following you',
        createdAt: new Date().toISOString(),
        read: false,
      });
    }

    writeDb(db);
    res.json({
      targetUser,
      followerUser,
      following: !isAlreadyFollowing,
    });
  });

  app.post('/api/series', (req, res) => {
    const db = readDb();
    const { creatorId, title, description, coverUrl } = req.body as Partial<CreatorSeries>;
    if (!creatorId || !title) {
      res.status(400).json({ error: 'Series creatorId and title are required' });
      return;
    }
    const newSeries: CreatorSeries = {
      id: `series_${Date.now()}`,
      creatorId,
      title: String(title).slice(0, 80),
      description: String(description || '').slice(0, 200),
      coverUrl: coverUrl || '/src/assets/images/mixmeda_logo_1797172504094.jpg',
      episodeCount: 1,
      createdAt: new Date().toISOString(),
    };
    db.series.unshift(newSeries);
    writeDb(db);
    res.json({ series: newSeries });
  });

  app.post('/api/messages', (req, res) => {
    const db = readDb();
    if (!db.config.features.enableDirectMessages) {
      res.status(403).json({ error: 'Direct Messages disabled by Admin.' });
      return;
    }
    const { senderId, receiverId, text } = req.body as {
      senderId?: string;
      receiverId?: string;
      text?: string;
    };
    if (!senderId || !receiverId || !text?.trim()) {
      res.status(400).json({ error: 'senderId, receiverId, and text are required' });
      return;
    }
    const msg: DirectMessage = {
      id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      senderId,
      receiverId,
      text: text.trim().slice(0, 500),
      createdAt: new Date().toISOString(),
      read: false,
    };
    db.messages.push(msg);
    writeDb(db);
    res.json({ message: msg });
  });

  app.post('/api/messages/read', (req, res) => {
    const db = readDb();
    const { userId, partnerId } = req.body as { userId?: string; partnerId?: string };
    if (!userId || !partnerId) {
      res.status(400).json({ error: 'userId and partnerId are required' });
      return;
    }
    let changed = false;
    db.messages.forEach((m) => {
      if (m.receiverId === userId && m.senderId === partnerId && !m.read) {
        m.read = true;
        changed = true;
      }
    });
    if (changed) {
      writeDb(db, { silent: true });
    }
    res.json({ ok: true });
  });

  app.post('/api/notifications/read', (req, res) => {
    const db = readDb();
    const userId = String(req.body.userId || '');
    db.notifications.forEach((n) => {
      if (!userId || n.userId === userId) {
        n.read = true;
      }
    });
    writeDb(db);
    res.json({ notifications: db.notifications });
  });

  // --- ADMIN ENDPOINTS ---
  app.post('/api/admin/verify', (req, res) => {
    const db = readDb();
    const { passcode } = req.body as { passcode?: string };
    const expected = db.config.loginSystem.adminPasscode || 'Vengakkal';
    if (!passcode || passcode !== expected) {
      res.status(401).json({ ok: false, error: 'Invalid Admin Password' });
      return;
    }
    res.json({ ok: true });
  });

  app.get('/api/admin/state', (req, res) => {
    const db = readDb();
    const passcode = req.header('X-Admin-Passcode');
    const expected = db.config.loginSystem.adminPasscode || 'Vengakkal';
    if (!passcode || passcode !== expected) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    let uploadedBytes = 0;
    let uploadedFilesCount = 0;
    try {
      const files = fs.readdirSync(UPLOADS_DIR);
      uploadedFilesCount = files.length;
      for (const f of files) {
        uploadedBytes += fs.statSync(path.join(UPLOADS_DIR, f)).size;
      }
    } catch {
      // ignore
    }

    res.json({
      config: db.config,
      users: db.users,
      videos: db.videos,
      series: db.series,
      storageStats: {
        uploadedFilesCount,
        uploadedBytes,
        uploadsPath: '/uploads',
        dbFile: 'data/mixmeda-db.json',
      },
    });
  });

  app.put('/api/admin/config', (req, res) => {
    const db = readDb();
    const incoming = req.body as Partial<AppConfig>;
    db.config = {
      ...db.config,
      ...incoming,
      features: { ...db.config.features, ...(incoming.features || {}) },
      firebase: { ...db.config.firebase, ...(incoming.firebase || {}) },
      backendStorage: { ...db.config.backendStorage, ...(incoming.backendStorage || {}) },
      loginSystem: { ...db.config.loginSystem, ...(incoming.loginSystem || {}) },
    };
    writeDb(db);
    res.json({ config: db.config });
  });

  app.post('/api/admin/promotions/:id', (req, res) => {
    const db = readDb();
    const video = db.videos.find((v) => v.id === req.params.id);
    if (!video) {
      res.status(404).json({ error: 'Video not found' });
      return;
    }
    const { decision, promotionOrder } = req.body as {
      decision: 'approved' | 'rejected';
      promotionOrder?: number;
    };
    const wasAlreadyApproved = video.promotionStatus === 'approved';
    video.promotionStatus = decision;
    if (decision === 'approved') {
      if (typeof promotionOrder === 'number' && Number.isFinite(promotionOrder)) {
        video.promotionOrder = Math.max(1, Math.min(99, Math.round(promotionOrder)));
      } else if (!video.promotionOrder) {
        const currentMax = db.videos
          .filter((v) => v.promotionStatus === 'approved' && v.id !== video.id)
          .reduce((max, v) => Math.max(max, v.promotionOrder || 0), 0);
        video.promotionOrder = currentMax + 1;
      }
      if (!wasAlreadyApproved) {
        video.promotedViews = 0;
        video.promotedLikes = 0;
        video.promotedShares = 0;
        video.approvedAt = new Date().toISOString();
        db.notifications.unshift({
          id: `notif_${Date.now()}`,
          userId: video.creatorId,
          actorName: 'MixMeda Admin',
          actorUsername: 'mixmeda_admin',
          type: 'promote',
          message: `approved your promotion for "${video.title.slice(0, 36)}" (Feed Slot #${video.promotionOrder})`,
          createdAt: new Date().toISOString(),
          read: false,
        });
      }
    } else {
      video.promotionOrder = undefined;
    }
    writeDb(db);
    res.json({ video });
  });

  app.put('/api/admin/users/:id', (req, res) => {
    const db = readDb();
    const user = db.users.find((u) => u.id === req.params.id);
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    const { isVerified, tier, role, walletBalance, isSuspended, subscriptionStatus } =
      req.body as Partial<UserProfile>;
    if (isVerified !== undefined) user.isVerified = isVerified;
    if (tier !== undefined) user.tier = tier;
    if (role !== undefined) user.role = role;
    if (walletBalance !== undefined) user.walletBalance = Number(walletBalance);
    if (isSuspended !== undefined) user.isSuspended = isSuspended;
    if (subscriptionStatus !== undefined) user.subscriptionStatus = subscriptionStatus;
    writeDb(db);
    res.json({ user });
  });

  app.post('/api/admin/creators/:id', (req, res) => {
    const db = readDb();
    const user = db.users.find((u) => u.id === req.params.id);
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    const { decision } = req.body as { decision: 'approved' | 'rejected' };
    user.creatorStatus = decision;
    if (user.creatorDetails) {
      user.creatorDetails.reviewedAt = new Date().toISOString();
    }
    if (decision === 'approved') {
      user.isVerified = true;
      if (user.tier === 'Creator') {
        user.tier = 'Verified';
      }
      db.notifications.unshift({
        id: `notif_${Date.now()}`,
        userId: user.id,
        actorName: 'mixmeda Admin',
        actorUsername: 'mixmeda_admin',
        type: 'system',
        message: `approved your Creator Account (${user.creatorIdCode || 'Creator'})`,
        createdAt: new Date().toISOString(),
        read: false,
      });
    }
    writeDb(db);
    res.json({ user });
  });

  app.delete('/api/admin/videos/all', (_req, res) => {
    const db = readDb();
    db.videos = [];
    writeDb(db);
    res.json({ ok: true });
  });

  app.delete('/api/admin/videos/:id', (req, res) => {
    const db = readDb();
    db.videos = db.videos.filter((v) => v.id !== req.params.id);
    writeDb(db);
    res.json({ ok: true });
  });

  // Vite middleware in dev, static dist in prod
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    const message = err instanceof Error ? err.message : 'Server error';
    res.status(500).json({ error: message });
  });

  const PORT = Number(process.env.PORT) || 3000;
  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`mixmeda server running on http://0.0.0.0:${PORT}`);
  });
  server.requestTimeout = 0;
  server.setTimeout(0);
}

startServer();
