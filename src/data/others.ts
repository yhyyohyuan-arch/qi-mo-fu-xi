import type { Chapter, ExQ, FillQ } from "./types";
import { FENGKAO_EXERCISES } from "./fengkao";
import { MODIAN_USER_EXERCISES } from "./modianUser";

// 模电/物理已按用户截图整理（见 modianUser.ts / puwuUser.ts），
// 马原已按备考包整理（见 mayuan.ts）；其余科目为通用基础框架（待按课件校准）。

// 普通物理：按用户截图整理，见 puwuUser.ts
export { PUWU_CHAPTERS, PUWU_FILL, PUWU_EXERCISES } from "./puwuUser";

export const RENLEI_CHAPTERS: Chapter[] = [
  {
    title: "论文《假如我是人类学家》",
    points: [
      { body: "已写完，2000 字以上。纸质版附封面、按学号排序，1 月 8 日 16:05–18:05 交到建发 0411 考场，由专业代表汇总。" },
      { body: "电子版以「学号+姓名+专业班级」命名，压缩包发代表。等同专业同学写完一起交，别拖到考前一天；1 月 7 日前把纸质版打印好。" },
    ],
  },
  {
    title: "学科与方法（通用框架）",
    points: [
      { head: "文化人类学研究什么", body: "研究人类文化的异同与变迁：生计、亲属、宗教、语言、政治组织等。核心立场是文化相对主义——在文化自身脉络中理解它，反对用单一标准评判高下。" },
      { head: "田野调查与民族志", body: "民族志是田野调查的成果文本。参与观察要求研究者长期住在当地、参与日常生活；访谈分结构化与非结构化；主位视角是当地人的解释，客位视角是研究者的分析框架。" },
      { head: "关键概念", body: "涵化：不同文化接触后相互借用、改变。文化震撼：进入陌生文化时的不适应。族群认同：以共同祖先/文化记忆维系的群体边界（巴特的族群边界理论强调边界而非文化内容本身）。" },
    ],
  },
  {
    title: "经典理论脉络（通用框架）",
    points: [
      { head: "进化论与传播论", body: "古典进化论（泰勒、摩尔根）认为文化由低到高单线进化；传播论强调文化特质的地理扩散。两者都受到后来的批评：进化论带欧洲中心色彩。" },
      { head: "功能主义", body: "马林诺夫斯基：文化各要素满足人的基本需要；拉德克利夫-布朗：社会结构的功能是维持社会整合。田野调查的规范化与马林诺夫斯基关系密切。" },
      { head: "结构主义与象征人类学", body: "列维-斯特劳斯用二元对立分析神话与亲属结构；格尔茨提出“深描”，文化是意义之网，人类学是解释性学科。" },
    ],
  },
];

export const RENLEI_FILL: FillQ[] = [
  { id: "f1", prompt: "在文化自身脉络中理解文化、反对单一标准评判的立场叫文化____主义。", answer: "相对" },
  { id: "f2", prompt: "田野调查的成果文本叫____志。", answer: "民族" },
  { id: "f3", prompt: "研究者长期住在当地、参与日常生活的研究方法叫____观察。", answer: "参与" },
  { id: "f4", prompt: "当地人自己的解释视角叫____位视角，研究者的分析框架叫客位视角。", answer: "主" },
  { id: "f5", prompt: "不同文化接触后相互借用、改变的现象叫____化。", answer: "涵" },
  { id: "f6", prompt: "格尔茨提出文化是意义之网，人类学的方法叫“____描”。", answer: "深" },
  { id: "f7", prompt: "列维-斯特劳斯结构主义的核心分析工具是____对立。", answer: "二元" },
  { id: "f8", prompt: "论文电子版以「____+姓名+专业班级」命名。", answer: "学号" },
];

export const RENLEI_EXERCISES: ExQ[] = [
  { id: "e1", type: "single", stem: "文化相对主义的含义是？", opts: ["所有文化都一样好，不用研究", "在文化自身脉络中理解它", "文化有高低之分", "只研究原始社会"], ans: "B", explain: "文化相对主义反对民族中心主义，要求把文化现象放回其自身语境中理解，不等于放弃一切价值判断。" },
  { id: "e2", type: "single", stem: "参与观察要求研究者？", opts: ["只做问卷", "长期住在当地并参与日常生活", "在实验室模拟", "只读文献"], ans: "B", explain: "参与观察是田野调查的核心：同吃同住同劳动，在参与中观察、在观察中理解。" },
  { id: "e3", type: "judge", stem: "主位视角指的是研究者的分析框架。", ans: "错", explain: "主位是当地人的解释，客位才是研究者的分析框架，两者常对照使用。" },
  { id: "e4", type: "single", stem: "“深描”这一概念的提出者是？", opts: ["马林诺夫斯基", "列维-斯特劳斯", "格尔茨", "泰勒"], ans: "C", explain: "格尔茨《文化的解释》提出深描，文化是人自己编织的意义之网。" },
  { id: "e5", type: "judge", stem: "巴特的族群边界理论认为，族群认同的关键在文化内容本身。", ans: "错", explain: "巴特强调的是族群边界的维持与互动，文化内容可以在边界内流动变化。" },
  { id: "e6", type: "fill", stem: "功能主义代表人物马林诺夫斯基认为文化各要素满足人的____需要。", ans: "基本", explain: "马林诺夫斯基的需要功能论：文化是满足生物、心理与社会需要的工具性整体。" },
];

export const SHULI_CHAPTERS: Chapter[] = [
  {
    title: "已知信息",
    points: [
      { body: "1 月 13 日周三 08:30–10:30，禹洲 0209。和模拟电子线路同一天考，上午场——两科必须提前并行复习。1 月 6 日周三晚还有一节课，大概率划重点，务必去听或找同学要笔记。" },
      { body: "下面是数学物理方法常见板块的通用框架，课件/作业题发我后按题型整理公式与解法清单替换。" },
    ],
  },
  {
    title: "复变函数（通用框架）",
    points: [
      { head: "解析与柯西-黎曼条件", body: "f(z)=u+iv 解析的充要条件（u、v 可微时）：∂u/∂x=∂v/∂y，∂u/∂y=−∂v/∂x。解析函数在区域内任意阶可导。" },
      { head: "柯西积分定理与公式", body: "解析函数沿闭合回路积分 = 0。柯西积分公式 f(z0)=(1/2πi)∮f(z)/(z−z0)dz，把内部点的值与边界积分联系起来。" },
      { head: "留数定理", body: "∮f(z)dz=2πi·Σ留数。一级极点留数 = lim(z−z0)f(z)；用留数算实积分时注意上半平面极点与 Jordan 引理条件。" },
    ],
  },
  {
    title: "积分变换（通用框架）",
    points: [
      { head: "傅里叶变换", body: "时域微分 ↔ 频域乘 iω，把微分方程化为代数方程。卷积定理：时域卷积 ↔ 频域乘积。" },
      { head: "拉普拉斯变换", body: "L{f'}=sF(s)−f(0)，天然带入初值，适合解初值问题；逆变换常用留数或查表。" },
    ],
  },
  {
    title: "数学物理方程与特殊函数（通用框架）",
    points: [
      { head: "三类方程", body: "波动方程 u_tt=a²u_xx（双曲型）、热传导方程 u_t=a²u_xx（抛物型）、拉普拉斯方程 ∇²u=0（椭圆型）。" },
      { head: "分离变量法", body: "设 u=X(x)T(t)，化为本征值问题；边界条件决定本征值与本征函数，最后用傅里叶级数定系数。" },
      { head: "特殊函数", body: "柱坐标分离变量得贝塞尔方程，解为贝塞尔函数 Jn(x)；球坐标得勒让德方程，解为勒让德多项式 Pn(x)，正交性是展开系数的关键。" },
    ],
  },
];

export const SHULI_FILL: FillQ[] = [
  { id: "f1", prompt: "柯西-黎曼条件：∂u/∂x=∂v/∂____。", answer: "y" },
  { id: "f2", prompt: "解析函数沿闭合回路的积分等于____。", answer: "0" },
  { id: "f3", prompt: "留数定理 ∮f(z)dz=____·Σ留数。", answer: "2πi", accept: ["2πi", "2pi i"] },
  { id: "f4", prompt: "拉普拉斯变换 L{f'}=sF(s)−____。", answer: "f(0)" },
  { id: "f5", prompt: "热传导方程 u_t=a²u_xx 属于____型方程。", answer: "抛物" },
  { id: "f6", prompt: "波动方程属于____型方程。", answer: "双曲" },
  { id: "f7", prompt: "柱坐标系分离变量得到____方程。", answer: "贝塞尔" },
  { id: "f8", prompt: "球坐标系分离变量得到____多项式。", answer: "勒让德" },
];

export const SHULI_EXERCISES: ExQ[] = [
  { id: "e1", type: "single", stem: "f(z)=z² 在复平面上？", opts: ["处处不解析", "处处解析", "仅实轴解析", "仅原点解析"], ans: "B", explain: "多项式函数处处解析，满足柯西-黎曼条件。" },
  { id: "e2", type: "single", stem: "∮dz/(z−1) 沿包围 z=1 的正向闭合回路等于？", opts: ["0", "πi", "2πi", "1"], ans: "C", explain: "柯西积分公式：∮f(z)/(z−z0)dz=2πi·f(z0)，此处 f=1。" },
  { id: "e3", type: "judge", stem: "拉普拉斯变换解微分方程时能自动带入初始条件。", ans: "对", explain: "L{f'}=sF(s)−f(0)，初值直接进入像函数方程，这是它解初值问题的优势。" },
  { id: "e4", type: "single", stem: "分离变量法中，本征值由什么决定？", opts: ["初始条件", "边界条件", "方程系数", "任意常数"], ans: "B", explain: "边界条件筛出离散的本征值与本征函数，初始条件用来定展开系数。" },
  { id: "e5", type: "fill", stem: "一级极点 z0 处留数 = lim ____·f(z)（填因子）。", ans: "(z-z0)", accept: ["(z−z0)"], explain: "一级极点留数公式 Res=lim(z→z0)(z−z0)f(z)。" },
  { id: "e6", type: "judge", stem: "傅里叶变换把时域微分变成频域乘 iω。", ans: "对", explain: "微分性质是积分变换解微分方程的核心：微分方程 → 代数方程。" },
];

// 模拟电子线路：知识点/填空见 modianUser.ts；习题 = 用户截图题 + 已有蜂考片尾 27 题（已去重）
export { MODIAN_CHAPTERS, MODIAN_FILL } from "./modianUser";
export const MODIAN_EXERCISES: ExQ[] = [...MODIAN_USER_EXERCISES, ...FENGKAO_EXERCISES];

export const YINGYU_CHAPTERS: Chapter[] = [
  {
    title: "考试已结束",
    points: [
      { body: "12 月 26 日周六 16:20–18:20，文学 0501，已考完，成绩待公布，自评应该能过。资料留档，形式与其他科目一致。" },
    ],
  },
  {
    title: "30 词表（Unit 1–6 填空题）",
    points: [
      { head: "Unit 1", body: "accessible 容易获取的；disposal 处理处置；exemplifies 是典范；Prior 先前的；render 使变得" },
      { head: "Unit 2", body: "comprehensiveness 全面；deplete 耗尽；distinct 不同的；equivalent 相等的；facilitate 促进" },
      { head: "Unit 3", body: "compulsory 强制的；facilitate 促进；inevitably 不可避免地；profound 深远的；rigorous 严格的" },
      { head: "Unit 4", body: "prevalence 流行盛行；heterogeneous 成员各异的；maternal 母亲的；prestige 威望；augment 加强增加" },
      { head: "Unit 5", body: "ambiguous 含糊不清的；fabrication 捏造；intervene 干预；methodology 方法论；reiterate 重申" },
      { head: "Unit 6", body: "convergence 汇聚；diminish 逐渐减轻；dominate 控制支配；exclusively 专门地；unprecedented 前所未有的" },
    ],
  },
  {
    title: "三篇综合写作中文大意",
    points: [
      { head: "骨架句型", body: "Both sources present ___ as ___ rather than ___. / ___ (年份) suggests/argues that ___. / In contrast / Similarly, ___ (年份) points out that ___. / Hence / Therefore, ___ should be taken into account." },
      { head: "1. 生态保护", body: "经济快速发展中生态保护很重要。2018 年呼吁像保护眼睛、珍惜生命一样珍惜生态环境，长期努力修复生态系统；2022 年提出绿水青山就是金山银山，整体保护多样生态系统。关键词：repeatedly emphasized, cherish, restore ecosystems, lucid waters and lush mountains are invaluable assets, holistic approach, sustainable development。" },
      { head: "2. Walker vs Smith 媒体暴力", body: "Walker（2001）认为暴力电脑游戏可能增加年轻人攻击行为；Smith（2003）指出暴力遍布所有媒体、孩子能区分虚构与现实，很多游戏是非暴力社交导向。直接归因于电脑游戏过于简单。关键词：differing perspectives, may increase aggressive behavior, correlation, distinguish between fiction and reality, overly simplistic。" },
      { head: "3. Chan vs Smith 网站可靠性", body: "Chan（2001）三标准：作者身份、网站地位、文件可信度；Smith（2003）认为太耗时不实用且没给替代方案，所以 Chan 标准仍要用，检查程度与可用时间平衡。关键词：practical strategies, reliability, three criteria, authorship, status, credibility, too time-consuming, impractical, alternative。" },
    ],
  },
];

export const YINGYU_FILL: FillQ[] = [
  { id: "f1", prompt: "“容易获取的”英文是____。", answer: "accessible" },
  { id: "f2", prompt: "“耗尽”英文是____。", answer: "deplete" },
  { id: "f3", prompt: "“强制的”英文是____。", answer: "compulsory" },
  { id: "f4", prompt: "“不可避免地”英文是____。", answer: "inevitably" },
  { id: "f5", prompt: "“流行盛行”英文是____。", answer: "prevalence" },
  { id: "f6", prompt: "“威望”英文是____。", answer: "prestige" },
  { id: "f7", prompt: "“含糊不清的”英文是____。", answer: "ambiguous" },
  { id: "f8", prompt: "“方法论”英文是____。", answer: "methodology" },
  { id: "f9", prompt: "“汇聚”英文是____。", answer: "convergence" },
  { id: "f10", prompt: "“前所未有的”英文是____。", answer: "unprecedented" },
  { id: "f11", prompt: "“促进”英文是____。", answer: "facilitate" },
  { id: "f12", prompt: "“严格的”英文是____。", answer: "rigorous" },
];

export const YINGYU_EXERCISES: ExQ[] = [
  { id: "e1", type: "single", stem: "Chan（2001）判断网站可靠性的三标准是？", opts: ["速度、流量、广告", "作者身份、网站地位、文件可信度", "年份、长度、图片", "域名、服务器、备案"], ans: "B", explain: "authorship, status, credibility——三篇写作第三篇的核心。" },
  { id: "e2", type: "single", stem: "Smith（2003）对媒体暴力的看法是？", opts: ["游戏是暴力主因", "孩子分不清虚构与现实", "暴力遍布所有媒体，直接归因游戏过于简单", "应全面禁止游戏"], ans: "C", explain: "Smith 指出暴力存在于所有媒体、孩子能区分虚构与现实，overly simplistic。" },
  { id: "e3", type: "judge", stem: "综合写作骨架中，In contrast 用于引出与前一来源相反的观点。", ans: "对", explain: "Similarly 引相似观点，In contrast 引对立观点，Hence/Therefore 收尾。" },
  { id: "e4", type: "fill", stem: "“绿水青山就是金山银山”英文关键词：lucid waters and lush mountains are ____ assets。", ans: "invaluable", explain: "invaluable assets 是官方译法关键词，写作默写高频。" },
];
