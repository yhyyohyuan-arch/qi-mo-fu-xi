// Shared content types for every subject. All subjects use the same
// three entries: 纯知识点 (chapters), 知识点填空 (fill), 习题搭配讲解 (exercises).

export interface KnowledgePoint {
  head?: string;
  body: string;
  star?: boolean;
  review?: string; // 复习课重点标记：老师在复习课上讲到/划的范围，值为强调说明
}

export interface Chapter {
  title: string;
  points: KnowledgePoint[];
}

export interface FillQ {
  id: string;
  chapter?: number; // chapters 下标，供章节跳转分组
  prompt: string; // contains ____ for the blank
  answer: string;
  accept?: string[]; // extra accepted spellings
  hint?: string;
  review?: string; // 复习课重点标记，值为强调说明
}

export interface ExQ {
  id: string;
  chapter?: number; // chapters 下标，供章节跳转分组
  type: "single" | "multi" | "judge" | "fill" | "short";
  stem: string;
  opts?: string[];
  ans: string; // letter(s) for choice, 对/错 for judge, text for fill, 参考要点 for short
  accept?: string[]; // extra accepted spellings for fill-type exercises
  explain: string;
  tag?: string;
  img?: string; // imported circuit-diagram screenshot crop, when text can't carry it
  imgAlt?: string;
  review?: string; // 复习课重点标记，值为强调说明
}

export interface Subject {
  id: string;
  name: string;
  dateLabel: string;
  weekday: string;
  timePlace: string;
  examStartISO: string; // with +08:00 offset
  done?: boolean;
  materialLabel: string; // 资料已备齐 / 通用框架·待校准 / 已考完
  intro: string;
  notice?: { title: string; lines: string[] }; // 考试注意事项，科目页显眼处展示
  chapters: Chapter[];
  fill: FillQ[];
  exercises: ExQ[];
}
