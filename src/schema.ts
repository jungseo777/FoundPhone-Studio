import { z } from "zod";
export const uid = () => crypto.randomUUID();
export const itemSchema = z.object({
  id: z.string(),
  title: z.string().max(1000),
  body: z.string().max(200000),
  richText: z.string().max(400000).default(""),
  meta: z.record(z.string().max(60), z.string().max(2000)).default({}),
  time: z.string(),
  sender: z.string(),
  avatar: z.string().default(""),
  kind: z
    .enum([
      "text",
      "image",
      "audio",
      "video",
      "file",
      "transfer",
      "call",
      "order",
      "note",
      "post",
      "event",
    ])
    .default("text"),
  media: z.string().default(""),
  hidden: z.boolean().default(false),
  unlock: z.string().default(""),
  password: z.string().default(""),
  folder: z.string().default(""),
  favorite: z.boolean().default(false),
  outgoing: z.boolean().default(false),
  read: z.boolean().default(false),
  likes: z.number().default(0),
  comments: z.array(z.string()).default([]),
});
export type Item = z.infer<typeof itemSchema>;
export const conditionSchema = z.object({
  key: z.string(),
  op: z.enum(["eq", "neq", "gt", "lt", "includes"]),
  value: z.union([z.string(), z.number(), z.boolean()]),
});
export type Condition = z.infer<typeof conditionSchema>;
export const actionSchema = z.object({
  type: z.enum([
    "date",
    "variable",
    "unlock",
    "hide",
    "notification",
    "message",
    "time",
    "ending",
    "choice",
    "clue",
    "call",
  ]),
  key: z.string(),
  value: z.union([z.string(), z.number(), z.boolean()]),
});
export type Action = z.infer<typeof actionSchema>;
export const nodeSchema = z.object({
  delayMs: z.number().int().min(0).max(86400000).optional(),
  id: z.string(),
  label: z.string(),
  type: z.enum([
    "start",
    "event",
    "condition",
    "action",
    "choice",
    "delay",
    "ending",
    "comment",
  ]),
  event: z.string(),
  target: z.string(),
  conditions: z.array(conditionSchema),
  logic: z.enum(["and", "or", "not"]).default("and"),
  actions: z.array(actionSchema),
  next: z.array(z.string()),
  once: z.boolean(),
  x: z.number(),
  y: z.number(),
});
export type StoryNode = z.infer<typeof nodeSchema>;
export const workSchema = z.object({
  formatVersion: z.literal(1),
  id: z.string(),
  title: z.string().min(1).max(200),
  description: z.string().max(5000),
  category: z.string(),
  cover: z.string(),
  updatedAt: z.number(),
  phone: z.object({
    owner: z.string(),
    date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional(),
    passcode: z.string().max(12),
    wallpaper: z.string(),
    theme: z.enum(["light", "dark"]),
    time: z.string(),
    battery: z.number().min(0).max(100),
    network: z.string(),
    notifications: z.boolean(),
    // Banner popups for notifications that arrived while locked.
    unlockBanner: z.boolean().default(true),
    // Optional lock-screen and ambient-audio authoring. Defaults keep
    // works saved before these fields existed rendering as before.
    ownerAvatar: z.string().default(""),
    lockSubtitle: z.string().max(80).default(""),
    lockHideDate: z.boolean().default(false),
    lockTimeWeight: z.number().int().min(100).max(900).default(600),
    backgroundAudio: z.string().default(""),
    backgroundTitle: z.string().max(200).default(""),
    // Liquid-glass material for home-screen widgets (and the dock).
    // Opt-in per story so existing stories keep their solid widgets.
    glassWidgets: z.boolean().default(false),
    // Optional video that pops up when KakaoTalk opens.
    kakaoPopupVideo: z.string().default(""),
    // Optional gate button label shown over a blurred screen before
    // the KakaoTalk opening video plays.
    kakaoPopupGate: z.string().max(120).default(""),
    // Keep the phone clock frozen at phone.time.
    freezeTime: z.boolean().default(false),
    // Video card that autoplays when the calendar app opens.
    calendarPopupVideo: z.string().default(""),
    // Video that autoplays when the camera app opens; when it ends
    // the player returns to the home screen.
    cameraPopupVideo: z.string().default(""),
    // Ending letter: tapping the time widget pops a white envelope
    // with this letter, then a blurred screen with one button that
    // signals ui:home:endingButton to the story engine.
    endingLetter: z
      .object({
        text: z.string().max(500),
        translation: z.string().max(500).default(""),
        button: z.string().max(120),
        // Optional ticket stub image shown before the envelope;
        // tapping it reveals the letter.
        ticket: z.string().default(""),
        // Optional voice line played while the envelope letter shows.
        audio: z.string().default(""),
      })
      .nullable()
      .default(null),
    // Avatars for named commenters (e.g. IG comments), name -> image.
    commentAvatars: z.record(z.string(), z.string()).default({}),
  }),
  // Optional author-defined home screen: widgets, entry order and
  // fixed grid positions per page. Absent means the launcher derives
  // its defaults from the installed apps, as before.
  home: z
    .object({
      revision: z.number().int().min(0).default(1),
      widgets: z
        .array(
          z.object({
            id: z
              .string()
              .regex(/^widget-[a-zA-Z0-9-]+$/)
              .max(80),
            type: z.enum([
              "calendar",
              "clock",
              "weather",
              "notes",
              "battery",
              "photos",
              "music",
              "time",
            ]),
            size: z.enum(["small", "medium", "large", "xlarge"]),
            itemId: z.string().max(150).default(""),
            // Free text a widget shows next to its main face (the
            // time widget's line beside the clock).
            text: z.string().max(120).default(""),
          }),
        )
        .max(24)
        .default([]),
      order: z.array(z.string().max(150)).max(500).default([]),
      positions: z
        .record(
          z.string().max(150),
          z.object({
            page: z.number().int().min(0).max(19),
            x: z.number().int().min(0).max(3),
            y: z.number().int().min(0).max(5),
          }),
        )
        .default({}),
    })
    .optional(),
  apps: z
    .array(
      z.object({
        id: z.string(),
        name: z.string(),
        installed: z.boolean().default(true),
        visible: z.boolean(),
        dock: z.boolean(),
        folder: z.string(),
        icon: z.string(),
      }),
    )
    .max(100),
  data: z.record(z.string(), z.array(itemSchema).max(20000)),
  nodes: z.array(nodeSchema).max(2000),
  variables: z.record(
    z.string(),
    z.union([z.string(), z.number(), z.boolean()]),
  ),
  // Serialized works may store a repeated long data URL once here and
  // reference it by token everywhere else (see dedupeWorkMedia).
  // validateWork expands the tokens back, so the runtime and the
  // editor always see full media strings.
  mediaRefs: z.record(z.string(), z.string()).default({}),
  mode: z.enum(["explore", "story", "mixed"]),
});
export type Work = z.infer<typeof workSchema>;
export type UiValue = string | number | boolean | string[];
export type Runtime = {
  date?: string;
  elapsedMs?: number;
  clockRemainderMs?: number;
  scheduled?: { nodeId: string; due: number }[];
  incomingCall?: {
    caller: string;
    target: string;
    status: "ringing" | "answered";
  } | null;
  ui?: Record<string, Record<string, UiValue>>;
  workId: string;
  revision: number;
  variables: Record<string, string | number | boolean>;
  visited: string[];
  read: string[];
  clues: string[];
  unlocked: string[];
  hidden: string[];
  completed: string[];
  notifications: string[];
  endings: string[];
  choices: { label: string; target: string }[];
  messages: Record<string, Item[]>;
  time: string;
  trace: string[];
};
export function initialRuntime(w: Work): Runtime {
  return {
    date: w.phone.date,
    elapsedMs: 0,
    clockRemainderMs: 0,
    scheduled: [],
    incomingCall: null,
    ui: {},
    workId: w.id,
    revision: w.updatedAt,
    variables: { ...w.variables },
    visited: [],
    read: [],
    clues: [],
    unlocked: [],
    hidden: [],
    completed: [],
    notifications: [],
    endings: [],
    choices: [],
    messages: {},
    time: w.phone.time,
    trace: [],
  };
}
export function makeItem(partial: Partial<Item> = {}): Item {
  return itemSchema.parse({
    id: uid(),
    title: "新内容",
    body: "在这里写下故事…",
    time: "2026-09-01 08:30",
    sender: "小林",
    ...partial,
  });
}
const MEDIA_REF_PREFIX = "foundphone-media-ref:";
// Only long data URLs are worth referencing; short strings stay inline.
const MEDIA_REF_MIN_LENGTH = 4096;
function expandMediaRefs(work: Work): Work {
  const refs = work.mediaRefs ?? {};
  if (!Object.keys(refs).length) return work;
  const walk = (value: unknown): unknown => {
    if (typeof value === "string") {
      if (value.startsWith(MEDIA_REF_PREFIX)) {
        const id = value.slice(MEDIA_REF_PREFIX.length);
        if (id in refs) return refs[id];
      }
      return value;
    }
    if (Array.isArray(value)) return value.map(walk);
    if (value && typeof value === "object") {
      const out: Record<string, unknown> = {};
      for (const [key, entry] of Object.entries(value))
        out[key] = key === "mediaRefs" ? entry : walk(entry);
      return out;
    }
    return value;
  };
  const expanded = walk(work) as Work;
  expanded.mediaRefs = {};
  return expanded;
}
export function validateWork(input: unknown): Work {
  return expandMediaRefs(workSchema.parse(input));
}
// Store each repeated long data URL once in mediaRefs and replace the
// copies with tokens. Avatars repeat on every chat message, so this
// cuts a story file's size by roughly the duplicated share; loading
// through validateWork restores the full strings. Serialization only:
// in-memory works keep their media inline.
export function dedupeWorkMedia(work: Work): Work {
  const clone = expandMediaRefs(
    JSON.parse(JSON.stringify(work)) as Work,
  );
  const counts = new Map<string, number>();
  const countWalk = (value: unknown, key = "") => {
    if (key === "mediaRefs") return;
    if (typeof value === "string") {
      if (value.length > MEDIA_REF_MIN_LENGTH && value.startsWith("data:"))
        counts.set(value, (counts.get(value) ?? 0) + 1);
      return;
    }
    if (Array.isArray(value)) value.forEach((entry) => countWalk(entry));
    else if (value && typeof value === "object")
      for (const [entryKey, entry] of Object.entries(value))
        countWalk(entry, entryKey);
  };
  countWalk(clone);
  const refs: Record<string, string> = {};
  const ids = new Map<string, string>();
  for (const [media, count] of counts) {
    if (count < 2) continue;
    const id = `m${ids.size + 1}`;
    ids.set(media, id);
    refs[id] = media;
  }
  if (!ids.size) return clone;
  const replaceWalk = (value: unknown, key = ""): unknown => {
    if (key === "mediaRefs") return value;
    if (typeof value === "string") {
      const id = ids.get(value);
      return id ? MEDIA_REF_PREFIX + id : value;
    }
    if (Array.isArray(value)) return value.map((entry) => replaceWalk(entry));
    if (value && typeof value === "object") {
      const out: Record<string, unknown> = {};
      for (const [entryKey, entry] of Object.entries(value))
        out[entryKey] = replaceWalk(entry, entryKey);
      return out;
    }
    return value;
  };
  const deduped = replaceWalk(clone) as Work;
  deduped.mediaRefs = refs;
  return deduped;
}
export function safeMedia(value: string) {
  return /^data:(image\/(png|jpeg|webp|gif)|audio\/(mpeg|mp3|wav|ogg|webm|mp4)|video\/(mp4|webm));base64,[a-zA-Z0-9+/=\s]+$/.test(
    value,
  )
    ? value
    : "";
}
