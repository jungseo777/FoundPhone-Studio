/* React/data adapters for dudwo5/Mymy UI templates: kt/ktn/KHD/bub,
 * igHome/igProfile/igDM/igSheet, xHome. See NOTICE.txt for permission.
 * Author content, DOM globals, timers and media dependencies are excluded. */
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Search,
  Plus,
  Settings,
  Users,
  MessageCircle,
  MoreHorizontal,
  Heart,
  Home,
  Grid,
  Send,
  Bookmark,
  Repeat2,
  BarChart2,
  Share,
  User,
  Bell,
  X,
  Smile,
  Menu,
  Compass,
  RotateCcw,
} from "lucide-react";
import type { SkinProps } from "../../AppSkins";
import { Avatar, Media } from "../../skins/shared";
import { useSkinState } from "../../skinState";
import { VideoPopup } from "../../VideoPopup";
import { makeItem, safeMedia, type Item } from "../../schema";
import "./ui.css";
import "./adapter.css";
function grouped(items: Item[]) {
  return [...new Set(items.map((i) => i.title))].map((title) => ({
    title,
    items: items.filter((i) => i.title === title),
  }));
}
// Chat times show the full date, e.g. "2026-11-01 23:11".
// A bare "HH:MM" (locally sent messages only carry the virtual
// clock time) reads as today, using the phone's date.
function fullTime(time: string, phoneDate?: string) {
  if (time.length <= 5) return phoneDate ? `${phoneDate} ${time}` : time;
  return time.slice(0, 10) + " " + time.slice(-5);
}
export function messageRun(items: Item[], index: number) {
  const m = items[index],
    previous = items[index - 1],
    next = items[index + 1],
    // A run also breaks when the calendar date changes, so each day's
    // messages get their own time label instead of sharing one run.
    sameDay = (a?: Item) => !!a && a.time.slice(0, 10) === m.time.slice(0, 10);
  return {
    first:
      !previous ||
      previous.outgoing !== m.outgoing ||
      previous.sender !== m.sender ||
      !sameDay(previous),
    last:
      !next ||
      next.outgoing !== m.outgoing ||
      next.sender !== m.sender ||
      !sameDay(next),
  };
}
const read = (p: SkinProps, i: Item) =>
  p.creator || i.password ? p.onItem(i) : p.onRead(i.id);
function Blank() {
  return <p className="mymy-empty">暂无内容</p>;
}
function Back({ onClick }: { onClick: () => void }) {
  return (
    <button aria-label="返回" onClick={onClick}>
      <ArrowLeft size={22} />
    </button>
  );
}
export function MymyKakao(p: SkinProps) {
  // Opening video popup: stories may set phone.kakaoPopupVideo; it
  // autoplays in a centered card (not fullscreen) when the app opens.
  const popupSrc = !p.creator ? p.kakaoPopupVideo || "" : "";
  const gateLabel = !p.creator ? p.kakaoPopupGate || "" : "";
  const [popup, setPopup] = useState(!!popupSrc && !gateLabel);
  const [gate, setGate] = useState(!!popupSrc && !!gateLabel);
  const [tab, setTab] = useSkinState<string>(p, "mymyTab", "聊天"),
    [sent, setSent] = useSkinState<string[]>(p, "mymyKktSent", []),
    [draft, setDraft] = useState(""),
    [query, setQuery] = useState(""),
    [menu, setMenu] = useState(false);
  // Live messages (meta.live) stay hidden until the player taps the
  // input in that thread; they are then revealed one by one, and the
  // quick reply from the last one's meta.reply is offered. Revealed
  // messages are stored as [body, time] entries, like locally sent
  // ones, so they survive leaving the thread.
  const [live, setLive] = useSkinState<string[]>(p, "mymyKktLive", []),
    [liveReplied, setLiveReplied] = useSkinState<boolean>(
      p,
      "mymyKktLiveReplied",
      false,
    ),
    [revealing, setRevealing] = useState(false);
  // Flow threads (meta.flow): the whole conversation replays in real
  // time on first opening — messages appear one by one with delays
  // scaled by their length, while their timestamps flow forward from
  // the thread's start time. Revealed message IDs persist, a skip
  // button reveals the rest, and the chat list previews the latest
  // revealed message (the first one before any reveal).
  const [flowIds, setFlowIds] = useSkinState<string[]>(p, "mymyKktFlow", []);
  const flowForThread = p.items.filter(
      (i) => i.meta.flow && i.title === p.thread,
    ),
    flowPending = flowForThread.filter((i) => !flowIds.includes(i.id)),
    firstFlowIds = new Set(
      [...new Set(p.items.filter((i) => i.meta.flow).map((i) => i.title))].map(
        (title) => p.items.find((i) => i.meta.flow && i.title === title)!.id,
      ),
    );
  useEffect(() => {
    if (p.creator || !p.thread || !flowPending.length) return;
    const next = flowPending[0];
    const timer = setTimeout(
      () => setFlowIds((ids) => [...ids, next.id]),
      900 + Math.min(next.body.length * 55, 3200),
    );
    return () => clearTimeout(timer);
  }, [p.creator, p.thread, flowPending.length, flowIds.length]);
  const showAllFlow = () =>
    setFlowIds((ids) => [
      ...ids,
      ...flowPending.map((i) => i.id).filter((id) => !ids.includes(id)),
    ]);
  // When a flow thread finishes revealing, tell the story engine once
  // per thread opening so an ending can hang off "finished reading"
  // (ui:kakao:flowDone-<meta.flow>). Stories without a node listening
  // for it are unaffected.
  const flowDoneFor = useRef("");
  useEffect(() => {
    if (p.creator || !p.thread || !flowForThread.length || flowPending.length)
      return;
    const flowId = flowForThread[0].meta.flow;
    if (!flowId || flowDoneFor.current === p.thread) return;
    flowDoneFor.current = p.thread;
    p.onUi?.(`flowDone-${flowId}`, true);
  }, [p.creator, p.thread, flowForThread.length, flowPending.length]);
  const pending = p.items.filter((i) => i.meta.live === "bloo-snow"),
    pendingRef = useRef(pending);
  pendingRef.current = pending;
  const quickReply =
    p.thread === "Bloo" &&
    pending.length > 0 &&
    live.length >= pending.length &&
    !liveReplied
      ? pending.at(-1)?.meta.reply || ""
      : "";
  useEffect(() => {
    if (!revealing || p.thread !== "Bloo") return;
    const list = pendingRef.current;
    if (live.length >= list.length) return;
    const timer = setTimeout(() => {
      const next = list[live.length];
      setLive([
        ...live,
        JSON.stringify([
          next.body,
          p.phoneDate && p.virtualTime
            ? `${p.phoneDate} ${p.virtualTime}`
            : next.time,
        ]),
      ]);
    }, 1200);
    return () => clearTimeout(timer);
  }, [revealing, live, p.thread, p.phoneDate, p.virtualTime, setLive]);
  const startLive = () => {
    if (
      p.thread === "Bloo" &&
      pending.length > 0 &&
      live.length < pending.length &&
      !revealing
    )
      setRevealing(true);
  };
  const sendQuickReply = () => {
    if (!quickReply) return;
    setSent([
      ...sent,
      JSON.stringify(["Bloo", quickReply, p.virtualTime || "09:41"]),
    ]);
    setLiveReplied(true);
  };
  // Live messages are hidden from the chat list and the thread until
  // revealed, so they do not spoil the surprise or change the last
  // message preview.
  const list = grouped(
      p.items.filter(
        (i) =>
          !i.meta.live &&
          (!i.meta.flow ||
            p.creator ||
            flowIds.includes(i.id) ||
            firstFlowIds.has(i.id)),
      ),
    ),
    messages = [
      ...p.items.filter(
        (i) =>
          i.title === p.thread &&
          !i.meta.live &&
          (!i.meta.flow || p.creator || flowIds.includes(i.id)),
      ),
      // Bloo's revealed live messages come before the owner's sent
      // messages, so a quick reply lands below them, in the owner's
      // outgoing position at the bottom of the thread.
      ...(p.thread === "Bloo"
        ? live.flatMap((raw, index) => {
            try {
              const entry: unknown = JSON.parse(raw);
              if (
                !Array.isArray(entry) ||
                entry.length !== 2 ||
                !entry.every((v) => typeof v === "string")
              )
                return [];
              return [
                makeItem({
                  id: "live-kkt-" + index,
                  title: p.thread,
                  body: entry[0],
                  time: entry[1],
                  sender: pending[0]?.sender || "Bloo",
                  avatar: pending[0]?.avatar || "",
                  outgoing: false,
                  meta: {},
                }),
              ];
            } catch {
              return [];
            }
          })
        : []),
      ...sent.flatMap((raw, index) => {
        try {
          const entry: unknown = JSON.parse(raw);
          if (
            !Array.isArray(entry) ||
            entry.length !== 3 ||
            !entry.every((v) => typeof v === "string") ||
            entry[0] !== p.thread
          )
            return [];
          return [
            makeItem({
              id: "local-kkt-" + index,
              title: entry[0],
              body: entry[1],
              time: entry[2],
              sender: p.owner || "机主",
              outgoing: true,
              meta: { local: "true" },
            }),
          ];
        } catch {
          return [];
        }
      }),
    ],
    scroll = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = scroll.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [p.thread, messages.length]);
  return (
    <div className="mymy-ui mymy-kakao" data-mymy="kakao">
      {p.thread ? (
        <>
          <header className="kzth">
            <Back onClick={() => p.onThread("")} />
            <span className="kzname">{p.thread}</span>
            <span className="kzpill">
              <button aria-label="聊天菜单" onClick={() => setMenu(!menu)}>
                <Menu size={21} />
              </button>
            </span>
          </header>
          <div className="msgs kk" ref={scroll}>
            {messages.map((m, i) => {
              const run = messageRun(messages, i);
              return (
                <div
                  key={m.id}
                  className={
                    "kzm " +
                    (m.outgoing ? "kzmy" : "kzot") +
                    (run.first ? " first" : "")
                  }
                >
                  {!m.outgoing && run.first && (
                    <>
                      <div className="kzmav">
                        <Avatar name={m.sender} src={m.avatar} />
                      </div>
                      <div className="kzmn">{m.sender}</div>
                    </>
                  )}
                  {m.outgoing && run.last && (
                    <span className="kzt">
                      {m.meta.unread || ""}
                      <br />
                      {fullTime(m.time, p.phoneDate)}
                    </span>
                  )}
                  <button
                    className={"kzbub" + (m.media ? " kzimg" : "")}
                    onClick={() => m.meta.local !== "true" && read(p, m)}
                  >
                    {m.media ? <Media item={m} /> : m.body}
                  </button>
                  {!m.outgoing && run.last && (
                    <span className="kzt">{fullTime(m.time, p.phoneDate)}</span>
                  )}
                </div>
              );
            })}
            {!messages.length && <Blank />}
            {!p.creator && flowPending.length > 0 && !flowPending[0].outgoing && (
              <div className="kzm kzot first kztyping" aria-label="对方正在输入">
                {messages.at(-1)?.sender !== flowPending[0].sender && (
                  <>
                    <div className="kzmav">
                      <Avatar
                        name={flowPending[0].sender}
                        src={flowPending[0].avatar}
                      />
                    </div>
                    <div className="kzmn">{flowPending[0].sender}</div>
                  </>
                )}
                <span className="kzbub kztyping-dots">
                  <i />
                  <i />
                  <i />
                </span>
              </div>
            )}
          </div>
          {!p.creator && flowPending.length > 0 && (
            <button className="kzkflow-skip" onClick={showAllFlow}>
              全部显示
            </button>
          )}
          {quickReply && (
            <button className="kzkreply" onClick={sendQuickReply}>
              {quickReply}
            </button>
          )}
          <form
            className="kzinp"
            onSubmit={(e) => {
              e.preventDefault();
              if (draft.trim()) {
                setSent([
                  ...sent,
                  JSON.stringify([
                    p.thread,
                    draft.trim(),
                    p.virtualTime || "09:41",
                  ]),
                ]);
                setDraft("");
              }
            }}
          >
            <button
              type="button"
              aria-label="添加聊天内容"
              onClick={() => (p.creator ? p.onAdd() : setMenu(!menu))}
            >
              <Plus size={21} />
            </button>
            <input
              aria-label="KKT消息"
              placeholder="输入消息"
              value={draft}
              maxLength={2000}
              onFocus={startLive}
              onChange={(e) => setDraft(e.target.value)}
            />
            <Smile size={22} />
            <button
              className={draft.trim() ? "go" : ""}
              aria-label="发送KKT消息"
              disabled={!draft.trim()}
            >
              ↑
            </button>
          </form>
          {menu && (
            <div className="mymy-local-menu">
              <strong>{p.thread}</strong>
              <p>
                群成员：{[...new Set(messages.map((m) => m.sender))].join("、")}
              </p>
              <button onClick={() => setMenu(false)}>完成</button>
            </div>
          )}
        </>
      ) : (
        <div className="kzkk">
          <div className="kzhd">
            <header className="kzkh">
              <b className="kzti">
                {tab === "好友" ? p.owner || "好友" : "聊天"}
              </b>
              <span className="kzic">
                <button
                  aria-label="搜索聊天"
                  onClick={() => setQuery(query ? "" : " ")}
                >
                  <Search size={21} />
                </button>
                {p.creator && (
                  <button aria-label="新增内容" onClick={p.onAdd}>
                    <Plus />
                  </button>
                )}
                <button aria-label="KKT设置" onClick={() => setMenu(!menu)}>
                  <Settings size={21} />
                </button>
              </span>
            </header>
            <div className="kzkc2">
              {["好友", "聊天"].map((t) => (
                <button
                  key={t}
                  className={
                    "kzkpl " +
                    (t === tab || (t === "为你推荐" && tab === "推荐")
                      ? "on"
                      : "")
                  }
                  onClick={() => setTab(t)}
                >
                  {t}
                </button>
              ))}
            </div>
            {query !== "" && (
              <input
                className="mymy-search"
                aria-label="搜索KKT"
                value={query.trimStart()}
                onChange={(e) => setQuery(e.target.value || " ")}
                placeholder="搜索"
              />
            )}
          </div>
          <div className="kzkb">
            <div className="kzksec">
              {tab === "好友" ? "好友" : "全部聊天"} {list.length}
            </div>
            {tab === "好友" && (
              <div className="kzkme">
                <Avatar name={p.owner || "机主"} src={p.ownerAvatar || ""} />
                <span className="kzkn">
                  <b>{p.owner || "机主"}</b>
                  <small>我的主页</small>
                </span>
              </div>
            )}
            {list
              .filter((g) => g.title.includes(query.trim()))
              .map((g) => {
                const last = g.items.at(-1)!;
                // The row shows the other person, not whoever sent the last
                // message: when the last message is ours, last.avatar is
                // empty and the row falls back to our initial.
                // Flow threads may preview only the owner's first
                // message before reveal; the row avatar must still be
                // the other person, so fall back to any peer message
                // in the full thread.
                const peer =
                  g.items.filter((m) => !m.outgoing).at(-1) ??
                  p.items.find((m) => m.title === g.title && !m.outgoing);
                return (
                  <button
                    className="kzkr kzkcr"
                    key={g.title}
                    onClick={() => p.onThread(g.title)}
                  >
                    <Avatar name={g.title} src={peer?.avatar || last.avatar} />
                    <span className="kzkn">
                      <b>{g.title}</b>
                      <small>{tab === "好友" ? last.sender : last.body}</small>
                    </span>
                    <span className="kzkmt">
                      {fullTime(last.time, p.phoneDate)}
                      {last.meta.unread && (
                        <i className="kzkbd">{last.meta.unread}</i>
                      )}
                    </span>
                  </button>
                );
              })}
            {!list.length && <Blank />}
          </div>
          <nav className="kzknv">
            {[Users, MessageCircle, Compass, Grid, MoreHorizontal].map(
              (Icon, i) => (
                <button
                  key={i}
                  aria-label={["好友", "聊天", "发现", "更多功能", "设置"][i]}
                  className={(tab === "好友" ? 0 : 1) === i ? "on" : ""}
                  onClick={() =>
                    i < 2 ? setTab(["好友", "聊天"][i]) : setMenu(true)
                  }
                >
                  <Icon />
                </button>
              ),
            )}
          </nav>
          {menu && (
            <div className="mymy-local-menu">
              <strong>KakaoTalk</strong>
              <p>作品内聊天</p>
              <button onClick={() => setMenu(false)}>完成</button>
            </div>
          )}
        </div>
      )}
      {(gate || popup) && popupSrc && (
        <>
          {gate && (
            <div className="kakao-gate-backdrop">
              <button
                className="kakao-gate-button"
                onClick={() => {
                  setGate(false);
                  setPopup(true);
                }}
              >
                {gateLabel}
              </button>
            </div>
          )}
          {popup && (
            <VideoPopup
              src={popupSrc}
              loop={false}
              onEnded={() => setPopup(false)}
              onClose={() => setPopup(false)}
            />
          )}
        </>
      )}
    </div>
  );
}
export function MymyInstagram(p: SkinProps) {
  const [tab, setTab] = useSkinState<string>(p, "mymyTab", "主页"),
    [liked, setLiked] = useSkinState<string[]>(p, "mymyLiked", []),
    [saved, setSaved] = useSkinState<string[]>(p, "mymySaved", []),
    [replies, setReplies] = useSkinState<string[]>(p, "mymyReplies", []),
    [seen, setSeen] = useSkinState<string[]>(p, "mymySeen", []);
  const [sheet, setSheet] = useState<Item | null>(null),
    [selected, setSelected] = useState<Item | null>(null),
    [story, setStory] = useState(0),
    [draft, setDraft] = useState(""),
    [pop, setPop] = useState("");
  // Voice popup: some posts carry a companion audio item
  // (meta.likeAudioFor === post id); liking such a post opens it.
  // The companions are plain items kept out of the feed by the
  // marker above, not hidden items: hidden items never reach the
  // skin in player mode (see engine.visible).
  const [voice, setVoice] = useState<Item | null>(null),
    voiceRef = useRef<HTMLAudioElement>(null);
  const posts = p.items.filter(
      (i) =>
        i.folder !== "私信" &&
        i.meta.story !== "true" &&
        !i.meta.likeAudioFor,
    ),
    // The profile page shows only the phone owner's own posts
    // (meta.mine === "true"), never another account's posts.
    mine = posts.filter((i) => i.meta.mine === "true"),
    stories = p.items.filter((i) => i.meta.story === "true"),
    dms = p.items.filter((i) => i.folder === "私信"),
    active = stories[story - 1];
  const toggle = (id: string, values: string[], set: (v: string[]) => void) =>
    set(values.includes(id) ? values.filter((v) => v !== id) : [...values, id]);
  // Like a post; when it becomes liked and carries a voice companion,
  // pop up the audio player.
  const likePost = (i: Item) => {
    const liking = !liked.includes(i.id);
    toggle(i.id, liked, setLiked);
    // Per-item like signal, like MymyX: the story engine listens
    // for ui:instagram:liked-<itemId> so a single post can
    // trigger an event (e.g. an incoming call).
    p.onUi?.(`liked-${i.id}`, liking);
    if (liking) {
      const audio = p.items.find((x) => x.meta.likeAudioFor === i.id);
      if (audio) setVoice(audio);
    }
  };
  useEffect(() => {
    if (!active) return;
    const t = setTimeout(
      () => setStory((n) => (n < stories.length ? n + 1 : 0)),
      5000,
    );
    return () => clearTimeout(t);
  }, [active, stories.length]);
  const openStory = (i: number) => {
    const m = stories[i];
    setSeen([...new Set([...seen, m.id])]);
    read(p, m);
    setStory(i + 1);
  };
  const openPost = (i: Item) => {
    if (p.creator || i.password) p.onItem(i);
    else {
      read(p, i);
      setSelected(i);
    }
  };
  const post = (i: Item) => (
    <article className="igp" key={i.id}>
      <header className="igph">
        <Avatar name={i.sender} src={i.avatar} />
        <div className="igpn">
          <button onClick={() => setTab("个人主页")}>
            <b>{i.sender}</b>
          </button>
          <small>{i.meta.location || i.time}</small>
        </div>
        <button aria-label="帖子详情" onClick={() => openPost(i)}>
          <MoreHorizontal />
        </button>
      </header>
      <div
        className="carw"
        onDoubleClick={() => {
          if (!liked.includes(i.id)) likePost(i);
          setPop(i.id);
        }}
      >
        <Media item={i} />
        {pop === i.id && (
          <Heart
            className="mymy-heart-pop"
            fill="white"
            onAnimationEnd={() => setPop("")}
          />
        )}
      </div>
      <div className="iga">
        <button
          aria-label={"点赞" + i.title}
          aria-pressed={liked.includes(i.id)}
          onClick={() => likePost(i)}
        >
          <Heart
            fill={liked.includes(i.id) ? "#ff3040" : "none"}
            color={liked.includes(i.id) ? "#ff3040" : "currentColor"}
          />
        </button>
        <button
          aria-label={"评论" + i.title}
          onClick={() => {
            read(p, i);
            setSheet(i);
          }}
        >
          <MessageCircle />
        </button>
        <button aria-label="分享帖子" onClick={() => setTab("私信")}>
          <Send />
        </button>
        <button
          className="mymy-save"
          aria-label={"收藏" + i.title}
          aria-pressed={saved.includes(i.id)}
          onClick={() => toggle(i.id, saved, setSaved)}
        >
          <Bookmark fill={saved.includes(i.id) ? "currentColor" : "none"} />
        </button>
      </div>
      <p className="lk2">{i.likes + (liked.includes(i.id) ? 1 : 0)} 次赞</p>
      <button
        className="igc"
        onClick={() => {
          openPost(i);
        }}
      >
        <b>{i.sender}</b> {i.body}
      </button>
      <button className="cmall" onClick={() => setSheet(i)}>
        查看评论{" "}
        {i.comments.length +
          replies.filter((r) => r.startsWith(i.id + "\t")).length}
      </button>
      <p className="igt">{i.time}</p>
    </article>
  );
  return (
    <div className="mymy-ui mymy-instagram" data-mymy="instagram">
      <div className="ig">
        <header className="igh">
          <button
            aria-label={selected ? "返回Instagram动态" : "关闭当前App"}
            onClick={() => (selected ? setSelected(null) : p.onBack())}
          >
            <ArrowLeft />
          </button>
          <span className="igl2">
            {selected ? "帖子" : tab === "主页" ? "Instagram" : tab}
          </span>
          <button aria-label="打开私信" onClick={() => setTab("私信")}>
            <Send />
          </button>
        </header>
        <div className="igb">
          {selected && post(selected)}
          {!selected && tab === "主页" && (
            <>
              <div className="sts">
                {stories.map((s, n) => (
                  <button
                    className="st"
                    key={s.id}
                    onClick={() => openStory(n)}
                  >
                    <span
                      className={"sr on " + (seen.includes(s.id) ? "seen" : "")}
                    >
                      <Avatar name={s.sender} src={s.avatar} />
                    </span>
                    <small>{s.sender}</small>
                  </button>
                ))}
              </div>
              {posts.map(post)}
              {!posts.length && <Blank />}
            </>
          )}
          {!selected && tab === "个人主页" && (
            <>
              <div className="pf">
                <Avatar
                  name={mine[0]?.sender || p.owner || "机主"}
                  src={mine[0]?.avatar}
                />
                <div className="ps">
                  <div>
                    <b>{mine.length}</b>
                    <small>帖子</small>
                  </div>
                  <div>
                    <b>{mine[0]?.meta.followers ?? "—"}</b>
                    <small>粉丝</small>
                  </div>
                  <div>
                    <b>{mine[0]?.meta.following ?? "—"}</b>
                    <small>关注</small>
                  </div>
                </div>
              </div>
              <p className="pn">{mine[0]?.sender || p.owner}</p>
              {mine[0]?.meta.bio && (
                <p className="pbio">{mine[0].meta.bio}</p>
              )}
              <div className="ptab">
                <div className="on">
                  <Grid />
                </div>
              </div>
              <div className="pg2">
                {mine.map((i) => (
                  <button key={i.id} onClick={() => openPost(i)}>
                    <Media item={i} />
                  </button>
                ))}
              </div>
            </>
          )}
          {!selected && tab === "私信" && (
            <>
              {dms.map((i) => (
                <button className="kzkr" key={i.id} onClick={() => openPost(i)}>
                  <Avatar name={i.sender} src={i.avatar} />
                  <span className="kzkn">
                    <b>{i.title}</b>
                    <small>{i.body}</small>
                  </span>
                </button>
              ))}
              {!dms.length && <Blank />}
            </>
          )}
          {!selected && tab === "搜索" && (
            <>
              <input
                className="mymy-search"
                aria-label="搜索Instagram"
                placeholder="搜索"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
              />
              {posts
                .filter((i) => (i.title + i.body + i.sender).includes(draft))
                .map(post)}
            </>
          )}
        </div>
        <nav className="mymy-ig-nav">
          {[Home, Search, Send, User].map((Icon, n) => (
            <button
              key={n}
              aria-label={["主页", "搜索", "私信", "个人主页"][n]}
              aria-pressed={
                !selected && tab === ["主页", "搜索", "私信", "个人主页"][n]
              }
              onClick={() => {
                setSelected(null);
                setTab(["主页", "搜索", "私信", "个人主页"][n]);
              }}
            >
              <Icon />
            </button>
          ))}
        </nav>
      </div>
      {sheet && (
        <div className="kzcs">
          <button
            className="kzbk"
            aria-label="关闭评论"
            onClick={() => setSheet(null)}
          />
          <section className="kzsh" role="dialog" aria-label="Instagram评论">
            <div className="mymy-sheet-handle" />
            <header>
              <b>评论</b>
              <button aria-label="关闭评论面板" onClick={() => setSheet(null)}>
                <X />
              </button>
            </header>
            <div className="mymy-comments">
              {[
                ...sheet.comments,
                ...replies
                  .filter((r) => r.startsWith(sheet.id + "\t"))
                  .map((r) => r.split("\t").slice(1).join("\t")),
              ].map((c, n) => {
                // Comment avatars come from phone.commentAvatars; the
                // post author's own comments fall back to the post
                // avatar.
                const avatars = p.commentAvatars ?? {};
                const sender = c.split(":")[0].split(" 回复 ")[0].trim();
                return (
                  <p key={n}>
                    <Avatar
                      name={sender}
                      src={
                        avatars[sender] ||
                        (sender === sheet.sender ? sheet.avatar : "")
                      }
                    />
                    {c}
                  </p>
                );
              })}
            </div>
            <form
              className="cmb2"
              onSubmit={(e) => {
                e.preventDefault();
                if (draft.trim()) {
                  setReplies([...replies, sheet.id + "\t" + draft.trim()]);
                  setDraft("");
                }
              }}
            >
              <input
                aria-label="添加评论"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="添加评论"
                maxLength={500}
              />
              <button>发布</button>
            </form>
          </section>
        </div>
      )}
      {voice && (
        <div className="kzcs">
          <button
            className="kzbk"
            aria-label="关闭语音"
            onClick={() => setVoice(null)}
          />
          <section
            className="kzsh mymy-voice"
            role="dialog"
            aria-label="Instagram语音"
          >
            <div className="mymy-sheet-handle" />
            <header>
              <span className="mymy-voice-who">
                <Avatar name={voice.sender} src={voice.avatar} />
                <b>{voice.sender}</b>
              </span>
              <button aria-label="关闭语音" onClick={() => setVoice(null)}>
                <X />
              </button>
            </header>
            <audio
              key={voice.id}
              ref={voiceRef}
              controls
              autoPlay
              playsInline
              src={safeMedia(voice.media)}
            />
            <button
              className="mymy-voice-replay"
              onClick={() => {
                const a = voiceRef.current;
                if (a) {
                  a.currentTime = 0;
                  void a.play();
                }
              }}
            >
              <RotateCcw size={16} /> 重新播放
            </button>
            <p className="mymy-voice-text">{voice.body}</p>
          </section>
        </div>
      )}
      {active && (
        <div
          className="mymy-story"
          onPointerDown={(e) => {
            const box = e.currentTarget.getBoundingClientRect();
            const next =
              e.clientX - box.left < box.width * 0.3 ? story - 1 : story + 1;
            setStory(next > stories.length ? 0 : Math.max(0, next));
          }}
        >
          <div className="mymy-story-bars">
            {stories.map((s, n) => (
              <i key={s.id} className={n < story ? "seen" : ""} />
            ))}
          </div>
          <header>
            <Avatar name={active.sender} src={active.avatar} />
            <b>{active.sender}</b>
            <button
              aria-label="关闭快拍"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => setStory(0)}
            >
              <X />
            </button>
          </header>
          <Media item={active} />
          <p>{active.body}</p>
        </div>
      )}
    </div>
  );
}
export function MymyX(p: SkinProps) {
  const [dark, setDark] = useSkinState<boolean>(p, "x-dark", true);
  const [tab, setTab] = useSkinState<string>(p, "mymyTab", "推荐"),
    [likes, setLikes] = useSkinState<string[]>(p, "mymyXLikes", []),
    [reposts, setReposts] = useSkinState<string[]>(p, "mymyXReposts", []),
    [marks, setMarks] = useSkinState<string[]>(p, "mymyXMarks", []),
    [query, setQuery] = useState(""),
    [likeVideo, setLikeVideo] = useState("");
  const isLiked = (id: string) =>
    typeof p.ui?.["liked-" + id] === "boolean"
      ? Boolean(p.ui["liked-" + id])
      : likes.includes(id);
  const isSaved = (id: string) =>
    typeof p.ui?.["saved-" + id] === "boolean"
      ? Boolean(p.ui["saved-" + id])
      : marks.includes(id);
  const toggle = (id: string, v: string[], set: (x: string[]) => void) =>
    set(v.includes(id) ? v.filter((x) => x !== id) : [...v, id]);
  return (
    <div
      className={"mymy-ui mymy-x " + (dark ? "x-reference-dark" : "")}
      data-mymy="twitter"
    >
      <div className="kzxw">
        <header className="kzxh">
          <button aria-label="关闭当前App" onClick={p.onBack}>
            <ArrowLeft />
          </button>
          <div className="kzxlg">𝕏</div>
          <button aria-label="切换X外观" onClick={() => setDark(!dark)}>
            <User />
          </button>
        </header>
        <div className="kzxtb">
          {["为你推荐", "正在关注", "添加 +", "时间"].map((t) => (
            <button
              className={t === tab ? "on" : ""}
              key={t}
              onClick={() => setTab(t)}
            >
              {t}
            </button>
          ))}
        </div>
        {tab === "搜索" && (
          <input
            className="mymy-search"
            aria-label="搜索X"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索"
          />
        )}
        {(() => {
          // A meta.profile item carries the account card only; it is
          // not a post and stays out of the feed.
          const profile = p.items.find((i) => i.meta.profile === "true");
          return profile ? (
            <div className="kzxprofile">
              <Avatar name={profile.sender} src={profile.avatar} />
              <div>
                <b>{profile.sender}</b>
                <small>@{profile.meta.handle || profile.sender}</small>
                {profile.meta.bio && <p>{profile.meta.bio}</p>}
                <small>
                  {profile.meta.following ?? "—"} 关注 ·{" "}
                  {profile.meta.followers ?? "—"} 粉丝
                </small>
              </div>
            </div>
          ) : null;
        })()}
        <div className="kzxfd">
          {p.items
            .filter((i) => i.meta.profile !== "true" && !i.meta.likeVideoFor)
            .filter((i) => (i.title + i.body).includes(query))
            .map((i) => (
              <article className="kzxt" key={i.id}>
                <Avatar name={i.sender} src={i.avatar} />
                <div className="kzxb">
                  <div className="kzxn">
                    <b>{i.sender}</b>
                    <small>
                      @{i.meta.handle || "user"} · {i.time.slice(-5)}
                    </small>
                    <em>
                      <MoreHorizontal size={18} />
                    </em>
                  </div>
                  <button
                    className="kzxx"
                    onClick={() => {
                      read(p, i);
                      p.onItem(i);
                    }}
                  >
                    {i.body}
                  </button>
                  {i.media && (
                    <button
                      className="kzxv"
                      aria-label="打开媒体"
                      onClick={() => p.onItem(i)}
                    >
                      <Media item={i} />
                    </button>
                  )}
                  <div className="kzxac">
                    <button
                      aria-label={"评论" + i.title}
                      onClick={() => p.onItem(i)}
                    >
                      <MessageCircle />
                      {i.comments.length}
                    </button>
                    <button
                      aria-label={"转发" + i.title}
                      aria-pressed={reposts.includes(i.id)}
                      onClick={() => toggle(i.id, reposts, setReposts)}
                    >
                      <Repeat2 />
                      {reposts.includes(i.id) ? 1 : 0}
                    </button>
                    <button
                      aria-label={"点赞" + i.title}
                      aria-pressed={isLiked(i.id)}
                      onClick={() => {
                        const liking = !isLiked(i.id);
                        toggle(i.id, likes, setLikes);
                        p.onUi?.("liked-" + i.id, liking);
                        // A companion item (meta.likeVideoFor) pops its
                        // video in a card when the post becomes liked.
                        if (liking && !p.creator) {
                          const v = p.items.find(
                            (x) => x.meta.likeVideoFor === i.id,
                          );
                          if (v?.media) setLikeVideo(v.media);
                        }
                      }}
                    >
                      <Heart fill={isLiked(i.id) ? "#f91880" : "none"} />
                      {i.likes + (isLiked(i.id) ? 1 : 0)}
                    </button>
                    <span>
                      <BarChart2 />
                      {i.meta.views || "—"}
                    </span>
                    <button
                      aria-label={"收藏" + i.title}
                      aria-pressed={isSaved(i.id)}
                      onClick={() => {
                        toggle(i.id, marks, setMarks);
                        p.onUi?.("saved-" + i.id, !isSaved(i.id));
                      }}
                    >
                      <Bookmark />
                    </button>
                    <button aria-label="分享" onClick={() => p.onItem(i)}>
                      <Share />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          {!p.items.length && <Blank />}
        </div>
        <nav className="kzxnav">
          {[Home, Search, Bell, MessageCircle].map((Icon, n) => (
            <button
              key={n}
              aria-label={["时间线", "搜索", "通知", "私信"][n]}
              onClick={() => n < 2 && setTab(n ? "搜索" : "推荐")}
              disabled={n > 1}
            >
              <Icon />
            </button>
          ))}
        </nav>
      </div>
      {likeVideo && (
        <VideoPopup
          src={likeVideo}
          loop={false}
          onEnded={() => setLikeVideo("")}
          onClose={() => setLikeVideo("")}
        />
      )}
    </div>
  );
}
