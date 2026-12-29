import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { MathText } from "./MathText";
import { SUBJECTS } from "./data/subjects";
import { chapterCounts, chapterOf } from "./data/chapterJump";
import type { ExQ, FillQ, Subject } from "./data/types";


type Mode = "fill" | "exercise";
type Tab = "knowledge" | Mode;
type View = { kind: "home" } | { kind: "subject"; id: string; tab: Tab };
type Filter = "all" | "review" | "marked" | "unanswered";

interface Record_ {
  value: string;
  revealed: boolean;
  wrong: boolean;
}

const keyOf = (subjectId: string, mode: Mode, qid: string) => `${subjectId}|${mode}|${qid}`;

function normalize(s: string): string {
  return s
    .trim()
    .toLowerCase()
    .replace(/[\s　]/g, "")
    .replace(/−/g, "-")
    .replace(/／/g, "/")
    .replace(/，/g, ",")
    .replace(/。$/g, "");
}

function fillCorrect(q: FillQ, value: string): boolean {
  const v = normalize(value);
  if (!v) return false;
  return [q.answer, ...(q.accept ?? [])].some((a) => normalize(a) === v);
}

function exCorrect(q: ExQ, value: string): boolean | null {
  if (!value.trim()) return null;
  if (q.type === "short") return null;
  if (q.type === "fill") {
    const v = normalize(value);
    return [q.ans, ...(q.accept ?? [])].some((a) => normalize(a) === v);
  }
  return value.split("").sort().join("") === q.ans.split("").sort().join("");
}

function daysUntil(iso: string): number {
  const now = new Date();
  const start = new Date(iso);
  const dayMs = 24 * 60 * 60 * 1000;
  const a = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const b = new Date(start.getFullYear(), start.getMonth(), start.getDate()).getTime();
  return Math.round((b - a) / dayMs);
}

// 页面实际滚动的可能是外层容器而非 window：沿 main 的祖先链全部存取
function scrollContainers(): Element[] {
  const els = new Set<Element>();
  let el: Element | null = document.querySelector("main");
  while (el) {
    els.add(el);
    el = el.parentElement;
  }
  const root = document.getElementById("root");
  if (root) els.add(root);
  if (document.scrollingElement) els.add(document.scrollingElement);
  return [...els];
}

function pageScrollTop(): number {
  return Math.max(window.scrollY, ...scrollContainers().map((el) => el.scrollTop), 0);
}

function scrollPageTo(y: number) {
  window.scrollTo(0, y);
  for (const el of scrollContainers()) el.scrollTop = y;
}

export function App() {
  const queryClient = useQueryClient();
  const [view, setView] = useState<View>({ kind: "home" });
  const [overlay, setOverlay] = useState<Record<string, Record_>>({});
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [savedAt, setSavedAt] = useState<string>("");
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  // 从科目返回列表时恢复离开时的滚动位置，不要弹回页面最顶端；
  // 每科每个入口也各自记住上次位置，再进入时回到原地
  const homeScroll = useRef(0);
  const subjectScroll = useRef<Record<string, number>>({});
  const lastTab = useRef<Record<string, Tab>>({});
  // 章节跳转：知识点 → 本章填空 → 本章习题 → 下一章知识点
  const [jump, setJump] = useState<{ tab: Tab; chapter: number; nonce: number } | null>(null);
  const prevView = useRef<View>(view);

  const answersQuery = useQuery({
    queryKey: ["answers"],
    queryFn: () => api.getAnswers({}),
  });

  const records = useMemo(() => {
    const map: Record<string, Record_> = {};
    for (const a of answersQuery.data?.answers ?? []) {
      map[keyOf(a.subjectId, a.mode, a.questionId)] = {
        value: a.value,
        revealed: a.revealed,
        wrong: a.wrong,
      };
    }
    return { ...map, ...overlay };
  }, [answersQuery.data, overlay]);

  const saveMutation = useMutation({
    mutationFn: (args: {
      subjectId: string;
      mode: Mode;
      questionId: string;
      value: string;
      revealed: boolean;
      wrong: boolean;
    }) => api.saveAnswer(args),
    onSuccess: () => {
      setSaveState("saved");
      setSavedAt(
        new Date().toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
      );
    },
    onError: () => setSaveState("error"),
  });

  const clearMutation = useMutation({
    mutationFn: (args: { subjectId: string; mode: Mode }) => api.clearAnswers(args),
    onSuccess: (_data, args) => {
      setOverlay((prev) => {
        const next = { ...prev };
        for (const k of Object.keys(next)) {
          if (k.startsWith(`${args.subjectId}|${args.mode}|`)) delete next[k];
        }
        return next;
      });
      void queryClient.invalidateQueries({ queryKey: ["answers"] });
    },
    onError: () => setSaveState("error"),
  });

  // 一键重置本课进度：填空+习题答案和标记全清，可以反复刷
  const resetMutation = useMutation({
    mutationFn: (args: { subjectId: string }) => api.resetSubject(args),
    onSuccess: (_data, args) => {
      for (const k of Object.keys(timers.current)) {
        if (k.startsWith(`${args.subjectId}|`)) {
          clearTimeout(timers.current[k]);
          delete timers.current[k];
        }
      }
      setOverlay((prev) => {
        const next = { ...prev };
        for (const k of Object.keys(next)) {
          if (k.startsWith(`${args.subjectId}|`)) delete next[k];
        }
        return next;
      });
      void queryClient.invalidateQueries({ queryKey: ["answers"] });
    },
    onError: () => setSaveState("error"),
  });

  function persist(
    subjectId: string,
    mode: Mode,
    qid: string,
    patch: Partial<Record_>,
    immediate = false,
  ) {
    const k = keyOf(subjectId, mode, qid);
    const current: Record_ = records[k] ?? { value: "", revealed: false, wrong: false };
    const next: Record_ = {
      value: patch.value ?? current.value,
      revealed: current.revealed || (patch.revealed ?? false),
      wrong: current.wrong || (patch.wrong ?? false),
    };
    setOverlay((prev) => ({ ...prev, [k]: next }));
    const send = () => {
      setSaveState("saving");
      saveMutation.mutate({
        subjectId,
        mode,
        questionId: qid,
        value: next.value,
        revealed: next.revealed,
        wrong: next.wrong,
      });
    };
    if (timers.current[k]) clearTimeout(timers.current[k]);
    if (immediate) send();
    else timers.current[k] = setTimeout(send, 600);
  }

  useEffect(() => {
    const prev = prevView.current;
    prevView.current = view;
    if (prev.kind === "home" && view.kind === "home") return;
    // 章节跳转：滚到目标章节锚点（留出常驻返回键的高度）
    if (jump && view.kind === "subject" && view.tab === jump.tab) {
      const go = () => {
        const el = document.getElementById(`jump-${jump.tab}-${jump.chapter}`);
        if (el) scrollPageTo(el.getBoundingClientRect().top + pageScrollTop() - 64);
      };
      requestAnimationFrame(() => {
        go();
        requestAnimationFrame(go);
        setTimeout(go, 350);
      });
      return;
    }
    // 返回列表恢复离开位置；进入科目/切换入口恢复该科该入口上次位置（首次为顶部）
    const y =
      view.kind === "home"
        ? homeScroll.current
        : (subjectScroll.current[`${view.id}|${view.tab}`] ?? 0);
    requestAnimationFrame(() => {
      scrollPageTo(y);
      requestAnimationFrame(() => scrollPageTo(y));
    });
  }, [view, jump]);

  const subject = view.kind === "subject" ? SUBJECTS.find((s) => s.id === view.id) : undefined;

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      
      <main className="mx-auto w-full max-w-3xl px-4 pb-16">
        {view.kind === "home" || !subject ? (
          <Home
            records={records}
            loading={answersQuery.isPending}
            onOpen={(id) => {
              homeScroll.current = pageScrollTop();
              setView({ kind: "subject", id, tab: lastTab.current[id] ?? "knowledge" });
            }}
          />
        ) : (
          <SubjectView
            subject={subject}
            tab={view.tab}
            records={records}
            saveState={saveState}
            savedAt={savedAt}
            onBack={() => {
              subjectScroll.current[`${subject.id}|${view.tab}`] = pageScrollTop();
              lastTab.current[subject.id] = view.tab;
              setView({ kind: "home" });
            }}
            onTab={(tab) => {
              subjectScroll.current[`${subject.id}|${view.tab}`] = pageScrollTop();
              lastTab.current[subject.id] = tab;
              setJump(null);
              setView({ kind: "subject", id: subject.id, tab });
            }}
            jump={jump}
            onJump={(tab, chapter) => {
              subjectScroll.current[`${subject.id}|${view.tab}`] = pageScrollTop();
              lastTab.current[subject.id] = tab;
              setJump({ tab, chapter, nonce: Date.now() });
              setView({ kind: "subject", id: subject.id, tab });
            }}
            persist={persist}
            onClear={(mode) => clearMutation.mutate({ subjectId: subject.id, mode })}
            onResetSubject={() => resetMutation.mutate({ subjectId: subject.id })}
          />
        )}
      </main>
    </div>
  );
}

function subjectStats(subject: Subject, records: Record<string, Record_>) {
  const total = subject.fill.length + subject.exercises.length;
  let answered = 0;
  let marked = 0;
  for (const [mode, qs] of [
    ["fill", subject.fill],
    ["exercise", subject.exercises],
  ] as const) {
    for (const q of qs) {
      const r = records[keyOf(subject.id, mode, q.id)];
      if (r?.value.trim()) answered += 1;
      if (r?.revealed || r?.wrong) marked += 1;
    }
  }
  return { total, answered, marked };
}

function Home({
  records,
  loading,
  onOpen,
}: {
  records: Record<string, Record_>;
  loading: boolean;
  onOpen: (id: string) => void;
}) {
  // 时间线 = 各科目考试（模电实验已是独立科目 modianlab，1 月 5 日第一场）
  const timeline = SUBJECTS.map((s) => ({
    key: s.id,
    subject: s,
    name: s.name,
    shortName: s.id === "modianlab" ? "模电实验" : s.name,
    dateLabel: s.dateLabel,
    weekday: s.weekday,
    timePlace: s.timePlace,
    materialLabel: s.materialLabel,
    examStartISO: s.examStartISO,
    done: s.done,
  })).sort((a, b) => a.examStartISO.localeCompare(b.examStartISO));
  const upcoming = timeline.filter((s) => !s.done);
  const next = upcoming.find((s) => daysUntil(s.examStartISO) >= 0) ?? upcoming[0];
  const nextDays = next ? daysUntil(next.examStartISO) : 0;

  return (
    <>
      <header className="mt-4 rounded-[20px] bg-[var(--navy)] px-6 py-7 text-[var(--navy-ink)]">
        <p className="text-sm opacity-75">物理 2512 · 期末还剩 {upcoming.length} 场</p>
        <h1 className="font-serif-cn mt-2 text-3xl font-black leading-tight">
          {next
            ? nextDays > 0
              ? `距第一场还有 ${nextDays} 天，先打${next.name}。`
              : nextDays === 0
                ? `今天考${next.name}，稳住。`
                : "考试进行中，按时间线走。"
            : "全部考完，收工。"}
        </h1>
        <p className="mt-2 text-[15px] leading-relaxed opacity-90">
          点任意一门课进去：纯知识点、知识点填空、习题搭配讲解三个入口。填空和习题填完自动保存，不用手动存；看过答案和答错的题会自动打标记。
        </p>
        <div className="mt-5 grid grid-cols-2 gap-3 text-center">
          <div className="rounded-xl bg-white/10 px-2 py-3">
            <b className="font-serif-cn block text-2xl">{next ? `${Math.max(nextDays, 0)} 天` : "—"}</b>
            <span className="text-xs opacity-80">{next ? `到 ${next.dateLabel} ${next.shortName}` : ""}</span>
          </div>
          <div className="rounded-xl bg-white/10 px-2 py-3">
            <b className="font-serif-cn block text-2xl">{upcoming.length} 场</b>
            <span className="text-xs opacity-80">1 月 5 日至 1 月 13 日</span>
          </div>
        </div>
      </header>

      <section aria-label="考试时间线" className="mt-8">
        <div className="mb-3 flex items-baseline gap-3">
          <h2 className="font-serif-cn text-[22px] font-black">考试时间线</h2>
          <p className="text-sm text-[var(--dim)]">点一门课进入它的三个入口</p>
        </div>
        <div className="overflow-hidden rounded-[18px] border border-[var(--border)] bg-[var(--surface)] px-5">
          {timeline.map((s, i) => {
            const stats = subjectStats(s.subject, records);
            const days = daysUntil(s.examStartISO);
            return (
              <div key={s.key}>
                <button
                  type="button"
                  onClick={() => onOpen(s.subject.id)}
                  aria-label={`进入${s.name}`}
                  className={`grid w-full grid-cols-[104px_1fr_auto] items-center gap-3 py-4 text-left ${
                    i < timeline.length - 1 ? "border-b border-[var(--border)]" : ""
                  } ${s.done ? "opacity-55" : ""}`}
                >
                  <span className="text-[15px] font-bold">
                    {s.dateLabel}
                    <small className="block font-normal text-[var(--dim)]">{s.weekday}</small>
                  </span>
                  <span>
                    <b className="text-[17px]">{s.name}</b>
                    <span className="block text-sm text-[var(--dim)]">{s.timePlace}</span>
                    <span className="mt-1 block text-[13px]">
                      <span className="font-bold text-[var(--teal)]">{s.materialLabel}</span>
                      {stats.total > 0 && (
                        <span className="text-[var(--dim)]">
                          {" · "}已答 {loading ? "…" : `${stats.answered}/${stats.total}`}
                          {stats.marked > 0 && (
                            <span className="font-bold text-[var(--accent)]"> · 标记 {stats.marked} 题</span>
                          )}
                        </span>
                      )}
                    </span>
                  </span>
                  <span className="flex items-center gap-2">
                    {s.done ? (
                      <span className="rounded-full bg-[var(--surface2)] px-3 py-1 text-xs font-bold text-[var(--dim)]">
                        已考完
                      </span>
                    ) : (
                      <span className="rounded-full bg-[var(--accent-soft)] px-3 py-1 text-xs font-bold text-[var(--accent)]">
                        {days > 0 ? `还有 ${days} 天` : days === 0 ? "今天" : "已开始"}
                      </span>
                    )}
                    <span aria-hidden className="text-xl text-[var(--dim)]">›</span>
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </>
  );
}

function SubjectView({
  subject,
  tab,
  records,
  saveState,
  savedAt,
  onBack,
  onTab,
  jump,
  onJump,
  persist,
  onClear,
  onResetSubject,
}: {
  subject: Subject;
  tab: Tab;
  records: Record<string, Record_>;
  saveState: "idle" | "saving" | "saved" | "error";
  savedAt: string;
  onBack: () => void;
  jump: { tab: Tab; chapter: number; nonce: number } | null;
  onJump: (tab: Tab, chapter: number) => void;
  onTab: (tab: Tab) => void;
  persist: (subjectId: string, mode: Mode, qid: string, patch: Partial<Record_>, immediate?: boolean) => void;
  onClear: (mode: Mode) => void;
  onResetSubject: () => void;
}) {
  const [confirmReset, setConfirmReset] = useState(false);
  const stats = subjectStats(subject, records);
  const fillDone = subject.fill.filter((q) => records[keyOf(subject.id, "fill", q.id)]?.value.trim()).length;
  const exDone = subject.exercises.filter(
    (q) => records[keyOf(subject.id, "exercise", q.id)]?.value.trim(),
  ).length;

  const entries: { tab: Tab; title: string; desc: string; meta: string }[] = [
    {
      tab: "knowledge",
      title: "纯知识点",
      desc: "先看懂再做题",
      meta: `${subject.chapters.length} 个板块`,
    },
    {
      tab: "fill",
      title: "知识点填空",
      desc: "默写关键概念与公式",
      meta: subject.fill.length ? `已答 ${fillDone}/${subject.fill.length}` : "暂无题目",
    },
    {
      tab: "exercise",
      title: "习题搭配讲解",
      desc: "做一题看一题讲解",
      meta: subject.exercises.length ? `已答 ${exDone}/${subject.exercises.length}` : "暂无题目",
    },
  ];

  return (
    <>
      {/* 常驻左上角：滚动到哪都能随时点退出，不用回最顶端 */}
      <div className="sticky top-2 z-30 mt-4">
        <button
          type="button"
          onClick={onBack}
          aria-label="返回全部科目"
          className="rounded-full border border-[var(--border)] bg-[var(--surface)]/95 px-4 py-2 text-sm font-bold shadow-md backdrop-blur"
        >
          ‹ 返回全部科目
        </button>
      </div>

      <header className="mt-4">
        <span className="rounded-full bg-[var(--teal-soft)] px-3 py-1 text-xs font-bold text-[var(--teal)]">
          {subject.materialLabel}
        </span>
        <h1 className="font-serif-cn mt-3 text-[32px] font-black leading-tight">{subject.name}</h1>
        <p className="mt-1 text-[15px] text-[var(--dim)]">
          {subject.dateLabel} {subject.weekday} · {subject.timePlace}
        </p>
        <p className="mt-2 leading-relaxed"><MathText text={subject.intro} /></p>
        {subject.notice && (
          <section
            aria-label={subject.notice.title}
            className="mt-4 rounded-[16px] border-2 border-[var(--accent)] bg-[var(--accent-soft)] px-5 py-4"
          >
            <h2 className="font-serif-cn text-[17px] font-black text-[var(--accent)]">
              ⚠ {subject.notice.title}
            </h2>
            <ul className="mt-2 list-disc space-y-1.5 pl-5 leading-relaxed">
              {subject.notice.lines.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </section>
        )}
        {/* 常驻占位：标记数变化时不顶动下方按钮，避免点「显示答案」落空 */}
        <p
          className={`mt-2 min-h-12 text-sm font-bold sm:min-h-6 ${
            stats.marked > 0 ? "text-[var(--accent)]" : "font-normal text-[var(--dim)]"
          }`}
        >
          {stats.marked > 0
            ? `本课有 ${stats.marked} 道标记题（看过答案 / 错题），在填空或习题里切到「只看标记题」专门复习。`
            : "看过答案或答错的题会自动打标记，之后可切到「只看标记题」专门复习。"}
        </p>
      </header>

      <nav aria-label="三个入口" className="mt-5 grid grid-cols-3 gap-2 sm:gap-3">
        {entries.map((e, idx) => {
          const active = tab === e.tab;
          return (
            <button
              key={e.tab}
              type="button"
              onClick={() => onTab(e.tab)}
              aria-label={`${e.title}入口`}
              aria-pressed={active}
              className={`rounded-[16px] border px-3 py-4 text-left transition-colors ${
                active
                  ? "border-[var(--navy)] bg-[var(--navy)] text-[var(--navy-ink)]"
                  : "border-[var(--border)] bg-[var(--surface)]"
              }`}
            >
              <span className={`text-xs font-bold ${active ? "opacity-75" : "text-[var(--accent)]"}`}>
                入口 {idx + 1}
              </span>
              <b className="font-serif-cn mt-1 block text-[17px] leading-snug sm:text-xl">{e.title}</b>
              <span className={`mt-1 block text-[13px] leading-snug ${active ? "opacity-85" : "text-[var(--dim)]"}`}>
                {e.desc}
              </span>
              <span className={`mt-2 block text-[13px] font-bold ${active ? "" : "text-[var(--teal)]"}`}>
                {e.meta}
              </span>
            </button>
          );
        })}
      </nav>

      {/* 一键重置本课进度：填空+习题答案与标记全清，反复刷 */}
      <div className="mt-3">
        {confirmReset ? (
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--accent)] bg-[var(--accent-soft)] px-4 py-3">
            <span className="text-sm font-bold text-[var(--accent)]">
              清空本课全部答案和标记（已答 {stats.answered}/{stats.total}、标记 {stats.marked} 题）？
            </span>
            <button
              type="button"
              aria-label="确认重置本课进度"
              className="rounded-full bg-[var(--accent)] px-4 py-2 text-sm font-bold text-[var(--on-accent)]"
              onClick={() => {
                onResetSubject();
                setConfirmReset(false);
              }}
            >
              确认重置
            </button>
            <button
              type="button"
              aria-label="取消重置"
              className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm font-bold"
              onClick={() => setConfirmReset(false)}
            >
              取消
            </button>
          </div>
        ) : (
          <button
            type="button"
            aria-label="一键重置本课进度"
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-left font-bold text-[var(--accent)]"
            onClick={() => setConfirmReset(true)}
          >
            ↺ 一键重置本课进度
            <span className="ml-2 text-[13px] font-normal text-[var(--dim)]">
              清空填空+习题答案和标记，反复刷（已答 {stats.answered}/{stats.total}）
            </span>
          </button>
        )}
      </div>

      {(tab === "fill" || tab === "exercise") && (
        <p role="status" className="mt-3 text-[13px] text-[var(--dim)]">
          {saveState === "saving" && "正在自动保存…"}
          {saveState === "saved" && `已自动保存 ${savedAt}，不用手动存`}
          {saveState === "error" && <span className="font-bold text-[var(--accent)]">自动保存失败，检查网络后再改一笔重试</span>}
          {saveState === "idle" && "填完直接自动保存，不用手动存"}
        </p>
      )}

      <div className="mt-5">
        {tab === "knowledge" && (
          <Knowledge
            key={jump?.tab === "knowledge" ? jump.nonce : "knowledge"}
            subject={subject}
            focusChapter={jump?.tab === "knowledge" ? jump.chapter : undefined}
            onJump={onJump}
          />
        )}
        {tab === "fill" && (
          <QuizList
            key={jump?.tab === "fill" ? jump.nonce : "fill"}
            subject={subject}
            mode="fill"
            records={records}
            persist={persist}
            onClear={() => onClear("fill")}
            onJump={onJump}
          />
        )}
        {tab === "exercise" && (
          <QuizList
            key={jump?.tab === "exercise" ? jump.nonce : "exercise"}
            subject={subject}
            mode="exercise"
            records={records}
            persist={persist}
            onClear={() => onClear("exercise")}
            onJump={onJump}
          />
        )}
      </div>
    </>
  );
}

function JumpButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="block w-full rounded-xl bg-[var(--navy)] px-4 py-3 text-left font-bold text-[var(--navy-ink)]"
    >
      {label} →
    </button>
  );
}

function ReviewBadge() {
  return (
    <span className="inline-block shrink-0 rounded-full bg-[var(--accent)] px-2.5 py-0.5 align-middle text-xs font-black text-[var(--on-accent)]">
      ★ 复习课重点
    </span>
  );
}

function ReviewNote({ note }: { note: string }) {
  return (
    <p className="mt-1.5 rounded-xl bg-[var(--accent-soft)] px-3.5 py-2 text-[14px] font-bold leading-relaxed text-[var(--accent)]">
      <MathText text={note} />
    </p>
  );
}

function Knowledge({
  subject,
  focusChapter,
  onJump,
}: {
  subject: Subject;
  focusChapter?: number;
  onJump: (tab: Tab, chapter: number) => void;
}) {
  const fillCounts = chapterCounts(subject, "fill");
  const exCounts = chapterCounts(subject, "exercise");
  return (
    <div className="space-y-3">
      {subject.chapters.map((ch, i) => {
        const fillN = fillCounts.get(i) ?? 0;
        const exN = exCounts.get(i) ?? 0;
        return (
          <details
            key={ch.title}
            id={`jump-knowledge-${i}`}
            open={focusChapter !== undefined ? i === focusChapter : i === 0}
            className="overflow-hidden rounded-[16px] border border-[var(--border)] bg-[var(--surface)]"
          >
            <summary className="font-serif-cn cursor-pointer px-5 py-4 text-[17px] font-black">
              <MathText text={ch.title} />
              {ch.points.some((p) => p.review) && (
                <span className="ml-2 align-middle">
                  <ReviewBadge />
                </span>
              )}
            </summary>
            <div className="space-y-3 px-5 pb-5">
              {ch.points.map((p, j) => (
                <div key={j} className="leading-[1.9]">
                  {p.review && (
                    <span className="mr-1.5">
                      <ReviewBadge />
                    </span>
                  )}
                  {p.head && (
                    <b>
                      {p.star && <span className="text-[var(--accent)]">★ </span>}
                      <MathText text={p.head} />：
                    </b>
                  )}
                  {!p.head && p.star && <span className="font-bold text-[var(--accent)]">★ </span>}
                  <MathText text={p.body} />
                  {p.review && <ReviewNote note={p.review} />}
                </div>
              ))}
              {fillN > 0 ? (
                <JumpButton
                  label={`看完了，去做本章填空（${fillN} 题）`}
                  onClick={() => onJump("fill", i)}
                />
              ) : exN > 0 ? (
                <JumpButton
                  label={`看完了，去做本章习题（${exN} 题）`}
                  onClick={() => onJump("exercise", i)}
                />
              ) : null}
            </div>
          </details>
        );
      })}
      <p className="text-[13px] text-[var(--dim)]">
        ★ 为本课重点/高频考点；红色「★ 复习课重点」徽标是老师在复习课上讲到、划过范围的，先看这些。
      </p>
    </div>
  );
}

function Marks({ record, correct }: { record?: Record_; correct: boolean | null }) {
  return (
    <span className="flex flex-wrap gap-1.5">
      {record?.wrong && (
        <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-xs font-bold text-[var(--accent)]">
          错题
        </span>
      )}
      {record?.revealed && (
        <span className="rounded-full bg-[var(--amber-soft)] px-2.5 py-0.5 text-xs font-bold text-[var(--amber)]">
          看过答案
        </span>
      )}
      {correct === true && (
        <span className="rounded-full bg-[var(--teal-soft)] px-2.5 py-0.5 text-xs font-bold text-[var(--teal)]">
          答对
        </span>
      )}
    </span>
  );
}

function QuizList({
  subject,
  mode,
  records,
  persist,
  onClear,
  onJump,
}: {
  subject: Subject;
  mode: Mode;
  records: Record<string, Record_>;
  persist: (subjectId: string, mode: Mode, qid: string, patch: Partial<Record_>, immediate?: boolean) => void;
  onClear: () => void;
  onJump: (tab: Tab, chapter: number) => void;
}) {
  const [filter, setFilter] = useState<Filter>("all");
  const [confirmClear, setConfirmClear] = useState(false);
  const questions = mode === "fill" ? subject.fill : subject.exercises;

  if (questions.length === 0) {
    return (
      <div className="rounded-[16px] border border-[var(--border)] bg-[var(--surface)] px-5 py-8 text-center">
        <p className="font-serif-cn text-lg font-black">这门课已考完</p>
        <p className="mt-1 text-sm text-[var(--dim)]">不用再刷题了，入口形式保留与其他科目一致。</p>
      </div>
    );
  }

  const markedCount = questions.filter((q) => {
    const r = records[keyOf(subject.id, mode, q.id)];
    return r?.revealed || r?.wrong;
  }).length;
  const answeredCount = questions.filter(
    (q) => records[keyOf(subject.id, mode, q.id)]?.value.trim(),
  ).length;

  const reviewCount = questions.filter((q) => q.review).length;

  const visible = questions.filter((q) => {
    const r = records[keyOf(subject.id, mode, q.id)];
    if (filter === "review") return Boolean(q.review);
    if (filter === "marked") return Boolean(r?.revealed || r?.wrong);
    if (filter === "unanswered") return !r?.value.trim();
    return true;
  });

  // 全部/复习课重点时按章节分组（章内保持原顺序），章节跳转才能落到本章第一题
  const grouped =
    filter === "all" || filter === "review"
      ? [...visible].sort((a, b) => {
          const ca = chapterOf(subject.id, mode, a) ?? 999;
          const cb = chapterOf(subject.id, mode, b) ?? 999;
          if (ca !== cb) return ca - cb;
          return (
            questions.findIndex((x) => x.id === a.id) -
            questions.findIndex((x) => x.id === b.id)
          );
        })
      : visible;
  const exCounts = chapterCounts(subject, "exercise");

  const filters: { id: Filter; label: string }[] = [
    { id: "all", label: `全部 ${questions.length}` },
    ...(reviewCount > 0
      ? [{ id: "review" as Filter, label: `★ 只看复习课重点 ${reviewCount}` }]
      : []),
    { id: "marked", label: `只看标记题 ${markedCount}` },
    { id: "unanswered", label: `未答 ${questions.length - answeredCount}` },
  ];

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="题目筛选">
        {filters.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFilter(f.id)}
            aria-pressed={filter === f.id}
            className={`rounded-full px-4 py-2 text-sm font-bold ${
              filter === f.id
                ? "bg-[var(--navy)] text-[var(--navy-ink)]"
                : "border border-[var(--border)] bg-[var(--surface)] text-[var(--dim)]"
            }`}
          >
            {f.label}
          </button>
        ))}
        <span className="ml-auto">
          {confirmClear ? (
            <span className="flex items-center gap-2 text-sm">
              <span className="font-bold text-[var(--accent)]">清空本组答案和标记？</span>
              <button
                type="button"
                className="rounded-full bg-[var(--accent)] px-3 py-1.5 font-bold text-[var(--on-accent)]"
                onClick={() => {
                  onClear();
                  setConfirmClear(false);
                }}
              >
                确认清空
              </button>
              <button
                type="button"
                className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 font-bold"
                onClick={() => setConfirmClear(false)}
              >
                取消
              </button>
            </span>
          ) : (
            <button
              type="button"
              className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-sm font-bold text-[var(--dim)]"
              onClick={() => setConfirmClear(true)}
            >
              重做本组
            </button>
          )}
        </span>
      </div>

      <div className="mt-2 h-2 overflow-hidden rounded-full bg-[var(--surface2)]" aria-hidden>
        <div
          className="h-full rounded-full bg-[var(--teal)] transition-all"
          style={{ width: `${questions.length ? (answeredCount / questions.length) * 100 : 0}%` }}
        />
      </div>
      <p className="mt-1.5 text-[13px] text-[var(--dim)]">
        已答 {answeredCount}/{questions.length} · 标记 {markedCount} 题（看过答案或答错会自动标记并保存）
      </p>

      {visible.length === 0 ? (
        <div className="mt-4 rounded-[16px] border border-[var(--border)] bg-[var(--surface)] px-5 py-8 text-center text-[var(--dim)]">
          {filter === "marked"
            ? "还没有标记题。做错或点过「显示答案」的题会自动出现在这里。"
            : filter === "review"
              ? "这一组还没有复习课重点题。"
              : "这一组都答完了。"}
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          {grouped.map((q, pos) => {
            const index = questions.findIndex((x) => x.id === q.id);
            const ch = chapterOf(subject.id, mode, q);
            const prevQ = pos > 0 ? grouped[pos - 1] : undefined;
            const nextQ = pos < grouped.length - 1 ? grouped[pos + 1] : undefined;
            const prevCh = prevQ ? chapterOf(subject.id, mode, prevQ) : undefined;
            const nextCh = nextQ ? chapterOf(subject.id, mode, nextQ) : undefined;
            const showHeader =
              (filter === "all" || filter === "review") && ch !== undefined && ch !== prevCh;
            const groupEnd = filter === "all" && ch !== undefined && ch !== nextCh;
            const chapterTitle = ch !== undefined ? subject.chapters[ch]?.title : undefined;
            const nextChapter =
              ch !== undefined && ch + 1 < subject.chapters.length ? ch + 1 : undefined;
            return (
              <div key={q.id} className="space-y-3">
                {showHeader && chapterTitle && (
                  <h2
                    id={`jump-${mode}-${ch}`}
                    className="font-serif-cn pt-2 text-lg font-black"
                  >
                    {chapterTitle}
                  </h2>
                )}
                {mode === "fill" ? (
                  <FillCard
                    subject={subject}
                    q={q as FillQ}
                    index={index}
                    record={records[keyOf(subject.id, mode, q.id)]}
                    persist={persist}
                  />
                ) : (
                  <ExerciseCard
                    subject={subject}
                    q={q as ExQ}
                    index={index}
                    record={records[keyOf(subject.id, mode, q.id)]}
                    persist={persist}
                  />
                )}
                {groupEnd && mode === "fill" && ch !== undefined && (exCounts.get(ch) ?? 0) > 0 && (
                  <JumpButton
                    label={`填完啦，去做本章习题（${exCounts.get(ch)} 题）`}
                    onClick={() => onJump("exercise", ch)}
                  />
                )}
                {groupEnd && mode === "exercise" && nextChapter !== undefined && (
                  <JumpButton
                    label={`下一章：${subject.chapters[nextChapter]?.title} 知识点`}
                    onClick={() => onJump("knowledge", nextChapter)}
                  />
                )}
                {groupEnd && mode === "exercise" && nextChapter === undefined && (
                  <JumpButton
                    label="最后一章做完了，回到纯知识点复习"
                    onClick={() => onJump("knowledge", 0)}
                  />
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function AnswerPanel({ title, body }: { title: string; body: string }) {
  return (
    <div className="mt-3 rounded-xl bg-[var(--amber-soft)] px-4 py-3 leading-[1.85]">
      <b className="text-[var(--amber)]"><MathText text={title} /></b>
      <p className="mt-0.5"><MathText text={body} /></p>
    </div>
  );
}

function FillCard({
  subject,
  q,
  index,
  record,
  persist,
}: {
  subject: Subject;
  q: FillQ;
  index: number;
  record?: Record_;
  persist: (subjectId: string, mode: Mode, qid: string, patch: Partial<Record_>, immediate?: boolean) => void;
}) {
  const [shown, setShown] = useState(false);
  const value = record?.value ?? "";
  const correct = value.trim() ? fillCorrect(q, value) : null;

  return (
    <article className="rounded-[16px] border border-[var(--border)] bg-[var(--surface)] px-5 py-4">
      <div className="flex items-center justify-between gap-2">
        <span className="flex flex-wrap items-center gap-1.5 text-[13px] font-bold text-[var(--dim)]">
          填空 {index + 1}
          {q.review && <ReviewBadge />}
        </span>
        <Marks record={record} correct={correct} />
      </div>
      <p className="mt-2 leading-[1.85]"><MathText text={q.prompt} /></p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <input
          aria-label={`填空 ${index + 1} 答案`}
          value={value}
          placeholder="填在这里，自动保存"
          autoComplete="off"
          onChange={(e) => persist(subject.id, "fill", q.id, { value: e.target.value })}
          onBlur={(e) => {
            const v = e.target.value;
            persist(
              subject.id,
              "fill",
              q.id,
              { value: v, wrong: v.trim() ? !fillCorrect(q, v) : false },
              true,
            );
          }}
          className="min-w-0 flex-1 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-base outline-none focus:border-[var(--teal)]"
        />
        <button
          type="button"
          aria-label={`${shown ? "隐藏" : "显示"}填空 ${index + 1} 答案`}
          aria-pressed={shown}
          onClick={() => {
            if (!shown) {
              persist(
                subject.id,
                "fill",
                q.id,
                { revealed: true, wrong: value.trim() ? !fillCorrect(q, value) : false },
                true,
              );
            }
            setShown(!shown);
          }}
          className="rounded-xl border border-[var(--amber)] px-4 py-2.5 text-sm font-bold text-[var(--amber)]"
        >
          {shown ? "隐藏答案" : "显示答案"}
        </button>
      </div>
      {correct !== null && !shown && (
        <p className={`mt-2 text-sm font-bold ${correct ? "text-[var(--teal)]" : "text-[var(--accent)]"}`}>
          {correct ? "答对了" : "不对，已标记为错题，点「显示答案」看正确填法"}
        </p>
      )}
      {shown && (
        <>
          <AnswerPanel
            title={`答案：${q.answer}`}
            body={q.hint ?? "看过答案已自动标记，之后可在「只看标记题」里专门复习这道。"}
          />
          {q.review && <ReviewNote note={q.review} />}
        </>
      )}
    </article>
  );
}

function ExerciseCard({
  subject,
  q,
  index,
  record,
  persist,
}: {
  subject: Subject;
  q: ExQ;
  index: number;
  record?: Record_;
  persist: (subjectId: string, mode: Mode, qid: string, patch: Partial<Record_>, immediate?: boolean) => void;
}) {
  const [shown, setShown] = useState(false);
  const value = record?.value ?? "";
  const correct = exCorrect(q, value);
  const typeLabel =
    q.type === "single" ? "单选" : q.type === "multi" ? "多选" : q.type === "judge" ? "判断" : q.type === "fill" ? "填空" : "大题";

  function choose(letter: string) {
    let next: string;
    if (q.type === "multi") {
      const set = new Set(value.split("").filter(Boolean));
      if (set.has(letter)) set.delete(letter);
      else set.add(letter);
      next = [...set].sort().join("");
    } else {
      next = letter;
    }
    const judged = exCorrect(q, next);
    const shouldMarkWrong =
      judged === false && (q.type !== "multi" || next.length >= q.ans.length);
    persist(subject.id, "exercise", q.id, { value: next, wrong: shouldMarkWrong }, true);
  }

  return (
    <article className="rounded-[16px] border border-[var(--border)] bg-[var(--surface)] px-5 py-4">
      <div className="flex items-center justify-between gap-2">
        <span className="flex flex-wrap items-center gap-1.5 text-[13px] font-bold text-[var(--dim)]">
          {q.tag ?? `习题 ${index + 1}`} · {typeLabel}
          {q.review && <ReviewBadge />}
        </span>
        <Marks record={record} correct={correct} />
      </div>
      <p className="mt-2 leading-[1.85]"><MathText text={q.stem} /></p>
      {q.img && (
        <img
          src={q.img}
          alt={q.imgAlt ?? "题目电路图截图"}
          className="mt-3 w-full rounded-xl border border-[var(--border)]"
          loading="lazy"
        />
      )}

      {(q.type === "single" || q.type === "multi") && q.opts && (
        <div className="mt-3 space-y-2">
          {q.opts.map((opt, i) => {
            const letter = String.fromCharCode(65 + i);
            const selected = value.includes(letter);
            const isAnswer = shown && q.ans.includes(letter);
            return (
              <button
                key={letter}
                type="button"
                aria-label={`习题 ${index + 1} 选项 ${letter}`}
                aria-pressed={selected}
                onClick={() => choose(letter)}
                className={`block w-full rounded-xl border px-4 py-3 text-left leading-relaxed ${
                  isAnswer
                    ? "border-[var(--teal)] bg-[var(--teal-soft)] font-bold"
                    : selected
                      ? "border-[var(--navy)] bg-[var(--surface2)] font-bold"
                      : "border-[var(--border)]"
                }`}
              >
                {letter}. <MathText text={opt} />
                {isAnswer && <span className="ml-2 text-[var(--teal)]">✓ 正确答案</span>}
              </button>
            );
          })}
        </div>
      )}

      {q.type === "judge" && (
        <div className="mt-3 flex gap-2">
          {["对", "错"].map((opt) => {
            const selected = value === opt;
            const isAnswer = shown && q.ans === opt;
            return (
              <button
                key={opt}
                type="button"
                aria-label={`习题 ${index + 1} 判断 ${opt}`}
                aria-pressed={selected}
                onClick={() => choose(opt)}
                className={`flex-1 rounded-xl border px-4 py-3 font-bold ${
                  isAnswer
                    ? "border-[var(--teal)] bg-[var(--teal-soft)]"
                    : selected
                      ? "border-[var(--navy)] bg-[var(--surface2)]"
                      : "border-[var(--border)]"
                }`}
              >
                {opt}
                {isAnswer && <span className="ml-2 text-[var(--teal)]">✓</span>}
              </button>
            );
          })}
        </div>
      )}

      {q.type === "fill" && (
        <input
          aria-label={`习题 ${index + 1} 答案`}
          value={value}
          placeholder="填在这里，自动保存"
          autoComplete="off"
          onChange={(e) => persist(subject.id, "exercise", q.id, { value: e.target.value })}
          onBlur={(e) => {
            const v = e.target.value;
            persist(
              subject.id,
              "exercise",
              q.id,
              { value: v, wrong: v.trim() ? exCorrect(q, v) === false : false },
              true,
            );
          }}
          className="mt-3 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-base outline-none focus:border-[var(--teal)]"
        />
      )}

      {q.type === "short" && (
        <textarea
          aria-label={`习题 ${index + 1} 作答`}
          value={value}
          rows={5}
          placeholder="把解题步骤写在这里，自动保存。写完点「显示答案」对照讲解。"
          onChange={(e) => persist(subject.id, "exercise", q.id, { value: e.target.value })}
          onBlur={(e) => persist(subject.id, "exercise", q.id, { value: e.target.value }, true)}
          className="mt-3 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-base leading-relaxed outline-none focus:border-[var(--teal)]"
        />
      )}

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button
          type="button"
          aria-label={`${shown ? "隐藏" : "显示"}习题 ${index + 1} 答案与讲解`}
          aria-pressed={shown}
          onClick={() => {
            if (!shown) {
              persist(
                subject.id,
                "exercise",
                q.id,
                { revealed: true, wrong: correct === false },
                true,
              );
            }
            setShown(!shown);
          }}
          className="rounded-xl border border-[var(--amber)] px-4 py-2.5 text-sm font-bold text-[var(--amber)]"
        >
          {shown ? "隐藏答案" : q.type === "short" ? "显示答案与讲解" : "显示答案"}
        </button>
        {correct !== null && !shown && (
          <span className={`text-sm font-bold ${correct ? "text-[var(--teal)]" : "text-[var(--accent)]"}`}>
            {correct ? "答对了" : "答错了，已标记为错题"}
          </span>
        )}
      </div>

      {shown && (
        <>
          <AnswerPanel
            title={q.type === "short" ? `参考结论：${q.ans}` : `答案：${q.ans} · 讲解`}
            body={q.explain}
          />
          {q.review && <ReviewNote note={q.review} />}
        </>
      )}
    </article>
  );
}
