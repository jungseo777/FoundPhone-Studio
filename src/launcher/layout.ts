import { z } from "zod";
import { useState, useEffect, useMemo } from "react";
import { workSchema, type Work } from "../schema";
export const widgetSchema = z.object({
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
  // Content item a photos/music widget presents (a photo or a track).
  itemId: z.string().max(150).default(""),
  // Free text a widget shows next to its main face (the time
  // widget's line beside the clock).
  text: z.string().max(120).default(""),
});
export const layoutSchema = z
  .object({
    version: z.literal(1),
    workId: z.string(),
    previewLayoutRevision: z.number().int().min(0).default(0),
    apps: workSchema.shape.apps,
    widgets: z.array(widgetSchema).max(24),
    // Whether the default widgets below were ever seeded, so a player
    // who removes them does not get them back on the next load.
    widgetsSeeded: z.boolean().default(false),
    // Authored-home revision this layout was seeded from; a newer
    // authored home (work.home.revision) re-seeds widgets, order,
    // positions and dock flags so author layout updates reach
    // returning players.
    homeRevision: z.number().int().min(0).default(0),
    order: z.array(z.string().max(150)).max(500),
    cleared: z.array(z.string()).max(100),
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
  .strict();
// Default home-screen widgets for a work that installs the matching
// apps: the weather widget (full width) first, then the clock widget.
// The widget face reads the app's own data, and tapping a widget opens
// that app, so this only applies when the app is installed.
export function defaultWidgets(w: Work): Widget[] {
  if (w.home) return structuredClone(w.home.widgets) as Widget[];
  const has = (id: string) => w.apps.some((a) => a.id === id && a.installed);
  return [
    ...(has("weather")
      ? [
          {
            id: "widget-weather",
            type: "weather",
            size: "medium",
            itemId: "", text: "",
          } as Widget,
        ]
      : []),
    ...(has("clock")
      ? [
          {
            id: "widget-clock",
            type: "clock",
            size: "small",
            itemId: "", text: "",
          } as Widget,
        ]
      : []),
  ];
}
// Apps that should appear on the first home page, ahead of the older
// apps: the apps added in revision 8. A player should see them without
// swiping; the first page only fits 12 app icons once the widgets take
// their cells.
const firstPageApps = ["weather", "clock", "wallet", "taobao", "tiktok"];
export type DeviceLayout = z.infer<typeof layoutSchema>;
export type Widget = z.infer<typeof widgetSchema>;
export type AppConfig = Work["apps"][number];
export function ensureAppStore(work: Work): Work {
  return work.apps.some((a) => a.id === "appstore")
    ? work
    : {
        ...work,
        apps: [
          ...work.apps,
          {
            id: "appstore",
            name: "App Store",
            installed: true,
            visible: true,
            dock: false,
            folder: "",
            icon: "",
          },
        ],
      };
}
export function defaultLayout(input: Work): DeviceLayout {
  const w = ensureAppStore(input);
  const widgets = defaultWidgets(w);
  // An authored home (work.home) is the author's exact desktop: its
  // widgets, order and fixed positions win, and the App Store is not
  // forced visible when the author left it off the desktop.
  const authored = !!w.home;
  return {
    version: 1,
    workId: w.id,
    previewLayoutRevision: w.id === "ui-test-phone-v2" ? 1 : 0,
    apps: structuredClone(w.apps)
      .sort((a, b) => (a.id === "appstore" ? -1 : b.id === "appstore" ? 1 : 0))
      .map((a) =>
        a.id === "appstore" && !authored
          ? { ...a, installed: true, visible: true, folder: "", dock: false }
          : a,
      ),
    widgets,
    widgetsSeeded: true,
    homeRevision: w.home?.revision ?? 0,
    order: authored
      ? [...w.home!.order]
      : [
          ...widgets.map((x) => x.id),
          ...firstPageApps.filter((id) =>
            w.apps.some((a) => a.id === id && a.installed),
          ),
        ],
    cleared: [],
    positions: authored ? structuredClone(w.home!.positions) : {},
  };
}
export function validateLayout(raw: unknown, input: Work) {
  const w = ensureAppStore(input);
  const layout = layoutSchema.parse(raw);
  if (layout.workId !== w.id) throw Error("布局属于其他作品");
  const known = new Set(w.apps.map((a) => a.id));
  if (layout.apps.some((a) => !known.has(a.id))) throw Error("布局含未注册App");
  if (new Set(layout.apps.map((a) => a.id)).size !== layout.apps.length)
    throw Error("App ID重复");
  if (new Set(layout.widgets.map((a) => a.id)).size !== layout.widgets.length)
    throw Error("小组件ID重复");
  if (layout.apps.filter((a) => a.installed && a.visible && a.dock).length > 4)
    throw Error("Dock最多4个App");
  if (layout.widgets.some((w) => known.has(w.id)))
    throw Error("小组件与App ID冲突");
  if (w.home && layout.homeRevision !== w.home.revision) {
    // The author published a new desktop: re-seed widgets, order,
    // positions and app placement from the work, replacing the
    // player's arrangement for this revision.
    layout.widgets = structuredClone(w.home.widgets) as Widget[];
    layout.order = [...w.home.order];
    layout.positions = structuredClone(w.home.positions);
    for (const a of w.apps) {
      const existing = layout.apps.find((b) => b.id === a.id);
      if (existing) {
        existing.installed = a.installed;
        existing.visible = a.visible;
        existing.dock = a.dock;
        existing.folder = a.folder;
        existing.name = a.name;
      } else layout.apps.push(structuredClone(a));
    }
    layout.widgetsSeeded = true;
    layout.homeRevision = w.home.revision;
  }
  if (!layout.widgetsSeeded) {
    // A stored layout from before widgets were seeded (e.g. a player
    // returning after the author added the weather/clock apps) gets the
    // same defaults, up front, without touching their app layout.
    const seeded = defaultWidgets(w).filter(
      (x) => !layout.widgets.some((y) => y.id === x.id),
    );
    layout.widgets = [...seeded, ...layout.widgets];
    layout.order = [
      ...seeded.map((x) => x.id),
      ...layout.order.filter((id) => !seeded.some((x) => x.id === id)),
    ];
    layout.widgetsSeeded = true;
  }
  // Apps the work installs but the stored layout does not (either
  // missing entirely, or present from an earlier revision when they
  // were not installed yet): install them from the work's state.
  // Presence alone is not enough — a layout saved before revision 8
  // already lists weather/clock/wallet/taobao/tiktok as not installed,
  // and without syncing the flag they would never get an icon.
  const added = w.apps.filter(
    (a) => a.installed && !layout.apps.some((b) => b.id === a.id && b.installed),
  );
  for (const a of added) {
    const existing = layout.apps.find((b) => b.id === a.id);
    if (existing) {
      existing.installed = true;
      existing.visible = a.visible;
    } else {
      layout.apps.push(a);
    }
  }
  if (added.length > 0 && w.home) {
    // Authored desktop: keep the author's fixed positions; new apps
    // join the end of the order and pack into free cells.
    layout.order = [
      ...layout.order,
      ...added.map((a) => a.id).filter((id) => !layout.order.includes(id)),
    ];
  } else if (added.length > 0) {
    // The story gained apps since this layout was saved: give the new
    // apps the first home-page cells (after the widgets) and re-pack
    // from scratch, because positions saved for the old grid cannot
    // make room for them on the first page.
    const widgetIds = layout.widgets.map((x) => x.id);
    layout.order = [
      ...widgetIds,
      ...added.map((a) => a.id),
      ...layout.order.filter(
        (id) => !widgetIds.includes(id) && !added.some((a) => a.id === id),
      ),
    ];
    layout.positions = {};
  }
  const store = layout.apps.find((a) => a.id === "appstore");
  if (store && !w.home) {
    store.installed = true;
    store.visible = true;
    store.folder = "";
  }
  if (w.id === "ui-test-phone-v2" && layout.previewLayoutRevision < 1) {
    const visibleApps = ["wechat", "douyin"];
    for (const app of layout.apps) {
      if (
        visibleApps.includes(app.id) ||
        ["中国", "国内", "国际", "海外", "国内App", "国际App"].includes(
          app.folder,
        )
      ) {
        app.folder = "";
        delete layout.positions[app.id];
        if (visibleApps.includes(app.id)) {
          app.installed = true;
          app.visible = true;
          app.dock = false;
        }
      }
    }
    layout.order = [
      ...visibleApps,
      ...layout.order.filter((id) => !visibleApps.includes(id)),
    ];
    layout.previewLayoutRevision = 1;
  }
  const entries = homeEntries(layout),
    packed = packHome(entries, layout.positions);
  for (const entry of entries) {
    const requested = layout.positions[entry.key];
    if (!requested) continue;
    const actual = packed[requested.page]?.find(
      (c) => c.entry.key === entry.key,
    );
    if (!actual || actual.x !== requested.x || actual.y !== requested.y)
      throw Error("桌面位置冲突或超出范围");
  }
  return layout;
}
export function useDeviceLayout(authored: Work, creator = false) {
  const base = useMemo(() => ensureAppStore(authored), [authored]);
  const key = "foundphone-layout-v1:" + base.id;
  const [stored, setStored] = useState(() => {
      try {
        const text = localStorage.getItem(key);
        return text
          ? validateLayout(JSON.parse(text), base)
          : defaultLayout(base);
      } catch {
        return defaultLayout(base);
      }
    }),
    [error, setError] = useState("");
  const layout = stored.workId === base.id ? stored : defaultLayout(base);
  useEffect(() => {
    if (creator) return;
    try {
      localStorage.setItem(key, JSON.stringify(layout));
    } catch {
      setError("桌面布局保存失败，请检查本地存储空间");
    }
  }, [layout, key, creator]);
  const change = (fn: (draft: DeviceLayout) => void) =>
    setStored((old) => {
      const next = structuredClone(
        old.workId === base.id ? old : defaultLayout(base),
      );
      fn(next);
      return next;
    });
  const work = useMemo(() => {
    if (creator) return base;
    const known = new Map(base.apps.map((a) => [a.id, a]));
    const apps = [
      ...layout.apps.filter((a) => known.has(a.id)),
      ...base.apps.filter((a) => !layout.apps.some((b) => b.id === a.id)),
    ];
    return {
      ...base,
      apps,
      data: Object.fromEntries(
        Object.entries(base.data).map(([id, items]) => [
          id,
          layout.cleared.includes(id) ? [] : items,
        ]),
      ),
    };
  }, [base, creator, layout]);
  return {
    work,
    layout,
    error,
    change,
    importLayout: (raw: unknown) => setStored(validateLayout(raw, base)),
  };
}
export type HomeEntry = {
  key: string;
  kind: "app" | "folder" | "widget";
  app?: AppConfig;
  folder?: string;
  widget?: Widget;
};
export function homeEntries(layout: DeviceLayout): HomeEntry[] {
  const apps = layout.apps.filter((a) => a.installed && a.visible && !a.dock);
  const folders = [
    ...new Set(apps.filter((a) => a.folder).map((a) => a.folder)),
  ];
  const entries: HomeEntry[] = [
    ...apps
      .filter((a) => !a.folder)
      .map((app) => ({ key: app.id, kind: "app" as const, app })),
    ...folders.map((folder) => ({
      key: "folder:" + folder,
      kind: "folder" as const,
      folder,
    })),
    ...layout.widgets.map((widget) => ({
      key: widget.id,
      kind: "widget" as const,
      widget,
    })),
  ];
  return entries.sort((a, b) => {
    const x = layout.order.indexOf(a.key),
      y = layout.order.indexOf(b.key);
    return (x < 0 ? 999 : x) - (y < 0 ? 999 : y);
  });
}
export function packHome(
  entries: HomeEntry[],
  positions: DeviceLayout["positions"] = {},
) {
  type Cell = { entry: HomeEntry; x: number; y: number; w: number; h: number };
  const pages: Cell[][] = [[]],
    busy: boolean[][] = [Array(24).fill(false)],
    fixed = new Set<string>();
  const ensure = (n: number) => {
    while (pages.length <= n) {
      pages.push([]);
      busy.push(Array(24).fill(false));
    }
  };
  const size = (e: HomeEntry) => ({
    w: e.widget ? (e.widget.size === "small" ? 2 : 4) : 1,
    h: e.widget
      ? e.widget.size === "xlarge"
        ? 6
        : e.widget.size === "large"
          ? 4
          : 2
      : 1,
  });
  const free = (page: number, x: number, y: number, w: number, h: number) => {
    if (x + w > 4 || y + h > 6) return false;
    for (let dy = 0; dy < h; dy++)
      for (let dx = 0; dx < w; dx++)
        if (busy[page][(y + dy) * 4 + x + dx]) return false;
    return true;
  };
  const place = (
    e: HomeEntry,
    page: number,
    x: number,
    y: number,
    w: number,
    h: number,
  ) => {
    for (let dy = 0; dy < h; dy++)
      for (let dx = 0; dx < w; dx++) busy[page][(y + dy) * 4 + x + dx] = true;
    pages[page].push({ entry: e, x, y, w, h });
  };
  for (const e of entries) {
    const p = positions[e.key];
    if (!p) continue;
    ensure(p.page);
    const { w, h } = size(e);
    if (free(p.page, p.x, p.y, w, h)) {
      place(e, p.page, p.x, p.y, w, h);
      fixed.add(e.key);
    }
  }
  for (const e of entries) {
    if (fixed.has(e.key)) continue;
    const { w, h } = size(e);
    let done = false;
    for (let page = 0; page < pages.length && !done; page++)
      for (let y = 0; y <= 6 - h && !done; y++)
        for (let x = 0; x <= 4 - w && !done; x++)
          if (free(page, x, y, w, h)) {
            place(e, page, x, y, w, h);
            done = true;
          }
    if (!done) {
      ensure(pages.length);
      place(e, pages.length - 1, 0, 0, w, h);
    }
  }
  for (const page of pages)
    page.sort((a, b) => entries.indexOf(a.entry) - entries.indexOf(b.entry));
  return pages;
}
export function moveHome(layout: DeviceLayout, key: string, target: string) {
  const order = homeEntries(layout).map((e) => e.key);
  const from = order.indexOf(key),
    to = order.indexOf(target);
  if (from < 0 || to < 0 || from === to) return;
  order.splice(from, 1);
  order.splice(to, 0, key);
  layout.order = order;
}
