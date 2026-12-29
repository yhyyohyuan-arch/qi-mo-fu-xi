import type { ExQ, FillQ, Subject } from "./types";

// 章节跳转映射：每道填空/习题归到 subject.chapters 的下标，
// 供「看完本章知识点 → 本章填空 → 本章习题 → 下一章知识点」跳转用。
// 数学建模 117 题混排，按题干+讲解关键词归章；其余按题号/集数映射。

type Mode = "fill" | "exercise";

// id 列表 → 章节下标
const ID_MAP: Record<string, Partial<Record<Mode, Record<string, number>>>> = {
  // puwu / modian / mayuan 的题目自带 chapter 字段，不再走 ID 映射
  renlei: {
    // 章节：0 论文 1 学科与方法 2 经典理论脉络
    fill: { f1: 1, f2: 1, f3: 1, f4: 1, f5: 1, f6: 2, f7: 2, f8: 0 },
    exercise: { e1: 1, e2: 1, e3: 1, e4: 2, e5: 2, e6: 2 },
  },
  shuli: {
    // 章节：0 已知信息 1 复变函数 2 积分变换 3 数学物理方程与特殊函数
    fill: { f1: 1, f2: 1, f3: 1, f4: 2, f5: 3, f6: 3, f7: 3, f8: 3 },
    exercise: { e1: 1, e2: 1, e3: 2, e4: 3, e5: 1, e6: 2 },
  },
  yingyu: {
    // 章节：0 考试已结束 1 30 词表 2 三篇综合写作
    exercise: { e1: 2, e2: 2, e3: 2, e4: 2 },
  },
};

// 蜂考集数 → 模电章节下标（新 11 章：0 半导体 1 三极管 2 放大基础 3 多级差动
// 4 运放运算 5 比较器 6 频率滤波 7 反馈 8 功放 9 电源 10 振荡）
const FENGKAO_EP_CHAPTER: Record<number, number> = {
  1: 0, 2: 1, 3: 2, 5: 4, 6: 4, 7: 5, 8: 6, 9: 7, 10: 8, 11: 9,
};

// 数学建模填空按题号区间归章（章节下标 = 章号，0 是考试地图、10 是考前自查）
function shujianFillChapter(id: string): number | undefined {
  const n = Number(id.replace("f", ""));
  if (!n) return undefined;
  if (n <= 3) return 1;
  if (n <= 5) return 2;
  if (n <= 8) return 3;
  if (n === 9) return 4;
  if (n === 10) return 5;
  if (n <= 16) return 6;
  if (n <= 20) return 7;
  if (n <= 27) return 8;
  return 9;
}

const MATH_RULES: [number, RegExp][] = [
  [9, /回归|ttest|检验|置信|显著|p ?值|R²|方差分析|样本|regress|统计量|判定系数|残差|SSE|SST/],
  [8, /微分方程|ode45|dsolve|Malthus|Logistic|SIR|SIS|SI 模型|传染|人口模型|dy\/d|dx\/d|初值|符号解|数值解/],
  [7, /插值|拟合|polyfit|样条|拉格朗日|噪声/],
  [6, /顶点|邻接|Dijkstra|Floyd|Kruskal|Prim|生成树|最短路|二分图|TSP|旅行|匹配|网络流|完全图|简单图|有向图|无向图|边权|路径|图称为/],
  [5, /非线性|fmincon|fminunc|KKT|梯度|二次规划|极值|局部最优|全局最优/],
  [4, /整数规划|0-1|intlinprog|指派|背包|分支定界|枚举法/],
  [3, /linprog|线性规划|决策变量|目标函数|约束条件|规划问题|optimproblem|optimvar|灵敏度|线性的优化|可行域/],
  [2, /MATLAB|linspace|plot|grid|矩阵|随机|向量|命令|函数是|subplot|mesh|surf|clc|clear/],
  [1, /建模|机理|黑箱|测试分析|模型假设|蒙特卡洛/],
];

function shujianExerciseChapter(q: ExQ): number | undefined {
  if (q.id === "big1") return 3;
  if (q.id === "big2") return 6;
  if (q.id === "big3") return 8;
  if (q.id === "big4") return 9;
  const text = `${q.stem} ${q.explain}`;
  for (const [ch, re] of MATH_RULES) {
    if (re.test(text)) return ch;
  }
  return undefined;
}

export function chapterOf(subjectId: string, mode: Mode, q: FillQ | ExQ): number | undefined {
  if (q.chapter !== undefined) return q.chapter;
  if (subjectId === "shujian") {
    return mode === "fill" ? shujianFillChapter(q.id) : shujianExerciseChapter(q as ExQ);
  }
  if (subjectId === "yingyu" && mode === "fill") return 1;
  if (subjectId === "modian" && mode === "exercise") {
    const tag = (q as ExQ).tag ?? "";
    const m = tag.match(/第\s*(\d+)\s*集/);
    if (m) return FENGKAO_EP_CHAPTER[Number(m[1])];
  }
  return ID_MAP[subjectId]?.[mode]?.[q.id];
}

export function chapterCounts(subject: Subject, mode: Mode): Map<number, number> {
  const counts = new Map<number, number>();
  const qs = mode === "fill" ? subject.fill : subject.exercises;
  for (const q of qs) {
    const ch = chapterOf(subject.id, mode, q);
    if (ch !== undefined) counts.set(ch, (counts.get(ch) ?? 0) + 1);
  }
  return counts;
}
