// Local-only data layer: each person's answers live in their own browser,
// isolated by profile name. No server, no shared database, so roommates
// never see or overwrite each other's progress.
// Profile: ?user=<name> in URL wins, else saved name, else ask once.
export type Answer = {
  subjectId: string; mode: "fill" | "exercise"; questionId: string;
  value: string; revealed: boolean; wrong: boolean; updatedAt: string;
};
function profile(): string {
  const fromUrl = new URLSearchParams(location.search).get("user")?.trim();
  if (fromUrl) { localStorage.setItem("qimo-profile", fromUrl); return fromUrl; }
  let name = localStorage.getItem("qimo-profile")?.trim();
  if (!name) {
    name = (prompt("输入你的名字（隔离各自答题进度，只存在这台设备）") || "default").trim() || "default";
    localStorage.setItem("qimo-profile", name);
  }
  return name;
}
const KEY = () => `qimo-fuxi-answers:${profile()}`;
function load(): Answer[] {
  try { const raw = localStorage.getItem(KEY()); return raw ? JSON.parse(raw) as Answer[] : []; }
  catch { return []; }
}
function store(rows: Answer[]) { localStorage.setItem(KEY(), JSON.stringify(rows)); }
export const api = {
  async getAnswers(_args: Record<string, never>): Promise<{ answers: Answer[] }> {
    return { answers: load() };
  },
  async saveAnswer(args: { subjectId: string; mode: "fill"|"exercise"; questionId: string; value: string; revealed?: boolean; wrong?: boolean }) {
    const rows = load();
    const i = rows.findIndex(r => r.subjectId===args.subjectId && r.mode===args.mode && r.questionId===args.questionId);
    const prev = i>=0 ? rows[i] : undefined;
    const revealed = !!args.revealed || !!prev?.revealed;
    const wrong = !!args.wrong || !!prev?.wrong;
    const now = new Date().toISOString();
    if (args.value.trim()==="" && !revealed && !wrong) { if (i>=0) rows.splice(i,1); }
    else { const row: Answer = {...args, revealed, wrong, updatedAt: now}; if (i>=0) rows[i]=row; else rows.push(row); }
    store(rows);
    return { ok: true, updatedAt: now };
  },
  async clearAnswers(args: { subjectId: string; mode: "fill"|"exercise" }) {
    const rows = load(); const kept = rows.filter(r => !(r.subjectId===args.subjectId && r.mode===args.mode));
    store(kept); return { ok: true, cleared: rows.length-kept.length };
  },
  async resetSubject(args: { subjectId: string }) {
    const rows = load(); const kept = rows.filter(r => r.subjectId!==args.subjectId);
    store(kept); return { ok: true, cleared: rows.length-kept.length };
  },
};
