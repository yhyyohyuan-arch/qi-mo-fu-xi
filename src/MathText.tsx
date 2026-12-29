// 公式排版：把数据里已有的纯文本公式记法（x=Acos(ωt+φ0)、A=√(x0²+v0²/ω²)、
// Δx=Dλ/d、E²=p²c²+E0² 等）自动转成 LaTeX 用 KaTeX 渲染，分式、根号、
// 上下标都成型；中文与普通英文/代码保持原文。内容数据本身不改。
import katex from "katex";
import "katex/dist/katex.min.css";
import { memo, type ReactNode} from "react";

const GREEK: Record<string, string> = {
α: "\\alpha ", β: "\\beta ", γ: "\\gamma ", δ: "\\delta ", ε: "\\epsilon ",
ζ: "\\zeta ", η: "\\eta ", θ: "\\theta ", ι: "\\iota ", κ: "\\kappa ",
λ: "\\lambda ", μ: "\\mu ", ν: "\\nu ", ξ: "\\xi ", π: "\\pi ", ρ: "\\rho ",
σ: "\\sigma ", τ: "\\tau ", φ: "\\phi ", ϕ: "\\phi ", χ: "\\chi ", ψ: "\\psi ",
ω: "\\omega ", Δ: "\\Delta ", Σ: "\\sum ", Ω: "\\Omega ", Φ: "\\Phi ",
Θ: "\\Theta ", Λ: "\\Lambda ", Π: "\\Pi ", Ξ: "\\Xi ", Ψ: "\\Psi ",
ħ: "\\hbar ", ℓ: "\\ell ",
};
const FUNCS = ["arcsin", "arccos", "arctan", "sinh", "cosh", "tanh", "cos", "sin", "tan", "log", "exp", "max", "min", "lim", "det", "ln", "lg"];
const SUP: Record<string, string> = {
"⁰": "0", "¹": "1", "²": "2", "³": "3", "⁴": "4", "⁵": "5", "⁶": "6",
"⁷": "7", "⁸": "8", "⁹": "9", "⁻": "-", "⁺": "+", "ᵀ": "T",
};
const SUB_LETTERS = new Set(["i", "j", "k", "p", "f", "o", "u", "b", "c", "e", "n"]);
const NO_SUB_PAIRS = new Set(["mc", "pc", "hc", "nd", "dx", "dt", "dv", "dr", "eV", "kT", "kA", "mR", "rP"]);
const UNITS = ["MeV", "keV", "eV", "mV", "μV", "mA", "μA", "nA", "kΩ", "MΩ", "nm", "pm", "μm", "mm", "cm", "km", "kHz", "MHz", "Hz", "kg", "mol", "rad", "atm", "kPa", "Pa", "dB", "Å", "Ω"];
const OPS: Record<string, string> = {
"+": "+", "−": "-", "-": "-", "=": "=", "<": "<", ">": ">",
"≤": "\\le ", "≥": "\\ge ", "≠": "\\ne ", "≈": "\\approx ",
"∝": "\\propto ", "→": "\\to ", "←": "\\leftarrow ", "↔": "\\leftrightarrow ",
"∈": "\\in ", "⊥": "\\perp ", "±": "\\pm ", ",": ",", ";": ";", ":": ":", "|": "\\mid ",
};

class Parser {
s: string;
i = 0;
constructor(s: string) { this.s = s;}
peek(): string { return this.s[this.i]?? "";}
next(): string { return this.s[this.i++]?? "";}
eof(): boolean { return this.i >= this.s.length;}

parseExpr(stopBar = false): string {
let out = this.parseTerm();
for (;;) {
const c = this.peek();
if (stopBar && c === "|") break;
if (c && c in OPS) {
this.next();
// 逗号/分号后若已结束（矩阵行等）直接收尾
if (this.eof() || ((c === "," || c === ";") && ")]}|".includes(this.peek()))) { out += OPS[c]; break;}
out += (OPS[c]?? c) + this.parseTerm();
} else break;
}
return out;
}

parseTerm(): string {
const factors: string[] = [];
let explicit = "";
for (;;) {
const c = this.peek();
if (!c || (c in OPS && c !== "|") || ")]}".includes(c) || (c === "|" && factors.length > 0)) break;
if (c === "/" || c === "×" || c === "·" || c === "÷") {
this.next();
if (c === "/") {
          const denomParts: string[] = [];
          for (;;) {
            const d = this.peek();
            if (!d || d in OPS || ")]}|/×·÷".includes(d)) break;
            denomParts.push(this.parseFactor());
          }
          const denom = denomParts.join("");
const numer = factors.join("");
factors.length = 0;
factors.push(`\\frac{${numer}}{${denom}}`);
} else {
explicit = c === "×"? "\\times ": c === "÷"? "\\div ": "\\cdot ";
const f = this.parseFactor();
factors.push(explicit + f);
explicit = "";
}
continue;
}
factors.push(this.parseFactor());
}
return factors.join("");
}

// 一个因子：原子 + 可选的上下标/幂
parseFactor(): string {
// 一元负号
if (this.peek() === "−" || this.peek() === "-") {
this.next();
return "-" + this.parseFactor();
}
if (this.peek() === "+") {
this.next();
return "+" + this.parseFactor();
}
let base = this.parseAtom();
for (;;) {
const c = this.peek();
if (c === "^") {
this.next();
base += `^{${this.parsePowerArg()}}`;
} else if (c === "_" && this.s[this.i + 1] !== "_") {
this.next();
base += `_{${this.parsePowerArg()}}`;
} else if (c && c in SUP) {
let sup = "";
while (this.peek() && this.peek() in SUP) sup += SUP[this.next()];
base += sup === "T"? "^{\\top}": `^{${sup}}`;
} else if (c === "°") {
this.next();
base += "^\\circ";
} else if (c === "′") {
this.next();
base += "'";
} else if (c === "″") {
this.next();
base += "''";
} else break;
}
return base;
}

parsePowerArg(): string {
const c = this.peek();
if (c === "(" || c === "{" || c === "[") {
this.next();
const inner = this.parseExpr();
if (this.peek() && ")]}".includes(this.peek())) this.next();
return inner;
}
if (c && c in SUP) {
let sup = "";
while (this.peek() && this.peek() in SUP) sup += SUP[this.next()];
return sup;
}
// 单个原子（数字/字母/希腊字母，可带下标）
return this.parseAtom();
}

parseGroup(open: string, close: string): string {
this.next(); // open
const inner = this.parseExpr();
if (this.peek() === close) this.next();
const l = open === "("? "\\left(": open === "["? "\\left[": "\\left\\{";
const r = close === ")"? "\\right)": close === "]"? "\\right]": "\\right\\}";
return `${l}${inner}${r}`;
}

parseAtom(): string {
const c = this.peek();
if (!c) return "";
if (c === "_") {
while (this.peek() === "_") this.next();
return "\\underline{\\hspace{2.2em}}";
}
// 数字
if (/[0-9]/.test(c)) {
let num = "";
while (/[0-9.]/.test(this.peek())) num += this.next();
// 数字后跟单位
const unit = this.tryUnit();
return unit? `${num}\\,${unit}`: num;
}
if (c === "½") { this.next(); return "\\frac{1}{2}";}
if (c === "¼") { this.next(); return "\\frac{1}{4}";}
if (c === "¾") { this.next(); return "\\frac{3}{4}";}
// 根号
if (c === "√") {
this.next();
const n = this.peek();
if (n === "(" || n === "[") {
const close = n === "("? ")": "]";
this.next();
const inner = this.parseExpr();
if (this.peek() === close) this.next();
return `\\sqrt{${inner}}`;
}
return `\\sqrt{${this.parseAtom()}}`;
}
// 积分
if (c === "∫") {
this.next();
let out = "\\int";
if (/[0-9A-Za-z]/.test(this.peek())) out += `_{${this.parseAtom()}}`;
if (this.peek() === "^") {
this.next();
out += `^{${this.parsePowerArg()}}`;
}
return out;
}
if (c === "(") return this.parseGroup("(", ")");
if (c === "[") return this.parseGroup("[", "]");
if (c === "{") return this.parseGroup("{", "}");
if (c === "|") {
this.next();
const inner = this.parseExpr(true);
if (this.peek() === "|") this.next();
return `\\left|${inner}\\right|`;
}
if (c === "∞") { this.next(); return "\\infty";}
if (c === "∮") { this.next(); return "\\oint "; }
if (c === "∂") { this.next(); return "\\partial " + this.parseAtom(); }
if (c === "∇") { this.next(); return "\\nabla";}
if (c === "…") { this.next(); return "\\cdots";}
if (c === "%") { this.next(); return "\\%";}
if (c === "ŷ") { this.next(); return "\\hat{y}";}
if (c === "ȳ") { this.next(); return "\\bar{y}";}
// 希腊字母
if (c in GREEK) {
this.next();
let base = GREEK[c]?? c;
// 组合帽子 β̂
if (this.peek() === "̂") { this.next(); base = `\\hat{${base}}`;}
if (this.peek() === "̄") { this.next(); base = `\\bar{${base}}`;}
if (c === "Δ" && /[a-z][xyz]/.test(this.s.slice(this.i, this.i + 2)) && !/[a-z]/.test(this.s[this.i + 2] ?? "")) {
        const v1 = this.next(); const v2 = this.next();
        return `${base}${v1}_{${v2}}`;
      }
      // 下标：数字，或 λm / λC
if (/[0-9]/.test(this.peek())) {
let d = "";
while (/[0-9]/.test(this.peek())) d += this.next();
base += `_{${d}}`;
} else if (c === "λ" && (this.peek() === "m" || this.peek() === "C")) {
base += `_{${this.next()}}`;
}
return base;
}
// 拉丁字母
if (/[A-Za-z]/.test(c)) return this.parseLetterAtom();
// 其他符号原样吞掉，避免死循环
this.next();
return c === "−"? "-": c;
}

tryUnit(): string | null {
const rest = this.s.slice(this.i);
for (const u of UNITS) {
if (rest.startsWith(u)) {
const after = rest[u.length]?? "";
if (!/[A-Za-z]/.test(after)) {
this.i += u.length;
if (u === "μm") return "\\mu\\mathrm{m}";
if (u === "Å") return "\\text{Å}";
if (u === "Ω") return "\\Omega";
return `\\mathrm{${u}}`;
}
}
}
return null;
}

parseLetterAtom(): string {
const rest = this.s.slice(this.i);
// 函数名
for (const f of FUNCS) {
if (rest.startsWith(f)) {
const after = rest[f.length]?? "";
if (!/[a-z]/.test(after)) {
this.i += f.length;
return "\\" + f + " ";
}
}
}
// 全大写缩写标签 SSE / ICBO / PN / SI 等
const unit = this.tryUnit();
if (unit) return unit;
if (rest[0] === "d" && /[A-Za-zα-ω]/.test(rest[1] ?? "") && !/[a-z]/.test(rest[2] ?? "")) {
this.next();
return "d" + this.parseAtom();
}
// 模电大写下标 UOM / VCC / UCES / ICmax / AF，及 Aud / Auc / Aui / Aum
const elec = rest.match(/^([UVIKAR])([A-Z]{1,3})(max|min)?(?![A-Za-z])/);
if (elec?.[1] && elec[2] && elec[1] + elec[2] !== "RT" && elec[1] + elec[2] !== "PV") {
this.i += elec[0]?.length ?? 0;
return elec[3] ? `${elec[1]}_{${elec[2]}\\${elec[3]}}` : `${elec[1]}_{${elec[2]}}`;
}
const aud = rest.match(/^A(u[dcim])(?![a-z])/);
if (aud) {
this.i += aud[0].length;
return `A_{${aud[1]}}`;
}
const caps = rest.match(/^[A-Z]{2,}/);
const KNOWN_CAPS = new Set(["SI", "SIS", "SIR", "PN", "NPN", "PNP", "BJT", "FET", "MOS", "CMOS"]);
if (caps && (caps[0].length >= 3 || KNOWN_CAPS.has(caps[0])) && !/[a-z]/.test(rest[caps[0].length] ?? "")) {
this.i += caps[0].length;
return `\\mathrm{${caps[0]}}`;
}
const v = this.next(); // 单个变量字母
let base = v;
if (this.peek() === "̂") { this.next(); base = `\\hat{${v}}`;}
if (this.peek() === "̄") { this.next(); base = `\\bar{${v}}`;}
const n = this.peek();
// 数字下标 x0 / T1 / R1
if (/[0-9]/.test(n)) {
let d = "";
while (/[0-9]/.test(this.peek())) d += this.next();
return `${base}_{${d}}`;
}
if ((v === "C" && (n === "V" || n === "P")) || (v === "U" && n === "a")) {
      return `${base}_{${this.next()}}`;
    }
    if ((n === "+" || n === "−") && /[=,≈)]/.test(this.s[this.i + 1] ?? " ")) {
      const sign = this.next() === "+" ? "+" : "-";
      return `${base}_{${sign}}`;
    }
    // max / min 下标 vmax / amax
if (rest.slice(1).startsWith("max") || rest.slice(1).startsWith("min")) {
const w = rest.slice(1, 4);
this.i += 3;
return `${base}_{\\${w}}`;
}
// Ekmax 一类：下标字母 + max
if (/[a-z]/.test(n) && (rest.slice(2).startsWith("max") || rest.slice(2).startsWith("min"))) {
const sub = this.next();
const w = this.s.slice(this.i, this.i + 3);
this.i += 3;
return `${base}_{${sub}\\${w}}`;
}
// 大写下标 iD / uGS / uZ1 / fL（变量为小写时）
if (/[a-z]/.test(v) && /[A-Z]/.test(n) &&!NO_SUB_PAIRS.has(v + n)) {
let sub = "";
while (/[A-Z]/.test(this.peek())) sub += this.next();
while (/[0-9]/.test(this.peek())) sub += this.next();
return `${base}_{${sub}}`;
}
// 小写下标 xi / Au / Ek / ib（后一字符不是小写字母时）
if (/[a-z]/.test(n) && SUB_LETTERS.has(n) &&!NO_SUB_PAIRS.has(v + n)) {
const after = this.s[this.i + 1]?? "";
if (!/[a-z]/.test(after)) {
const sub = this.next();
let digits = "";
while (/[0-9]/.test(this.peek())) digits += this.next();
return `${base}_{${sub}${digits}}`;
}
}
return base;
}
}

export function toLatex(chunk: string): string | null {
try {
const p = new Parser(chunk);
const latex = p.parseExpr();
if (!p.eof() ||!latex) return null;
return latex;
} catch {
return null;
}
}

const MATH_INDICATOR = /[=√≤≥≠≈∝∫Σ^²³⁴⁵⁶⁷⁸⁹½¼¾ᵀ⁻±×∂∇∞∈⊥→α-ωΑ-ΩφλμσβγθνωπΔħ]/;
const KNOWN_PURE = new Set([
"xi", "xj", "yi", "yj", "cj", "kj", "Au", "Ri", "Ro", "Ek", "Ep",
"ib", "ic", "ie", "ub", "ue", "uc", "uo", "ui", "ri", "ro", "Rf",
"λm", "λC", "s.t.",
]);

function isMathToken(tok: string): boolean {
if (!tok) return false;
if (KNOWN_PURE.has(tok)) return tok!== "s.t.";
if (/['"“”]/.test(tok)) return false; // 代码/引号
// 纯英文单词（函数名除外）保持原文
if (/^[A-Za-z]+$/.test(tok)) {
return FUNCS.includes(tok) || /^[a-z][A-Z]$/.test(tok);
}
// 长英文词函数调用是代码，如 linprog(...)、zeros(n,1)、lb=zeros(n,1)
for (const m of tok.matchAll(/([A-Za-z]+)\(/g)) {
const w = m[1] ?? "";
if (w.length >= 4 && !FUNCS.some((f) => w.endsWith(f))) return false;
}
if (MATH_INDICATOR.test(tok)) return true;
// 分式记法 dx/dt、A/4、m/s、1/T
if (/^[A-Za-z0-9α-ω]{1,3}\/[A-Za-z0-9α-ω]{1,3}$/.test(tok)) return true;
// 变量带数字下标 x0、φ0、T1
if (/^[A-Za-zα-ωΑ-Ω][0-9]+$/.test(tok)) return true;
// 括号表达式 (2,6)、(x−d) 等含运算符的已由 indicator 覆盖
return false;
}

interface Segment { math: boolean; text: string}

export function segmentize(text: string): Segment[] {
// 先按中文与中文标点切分，公式记法只在非中文片段里识别
const parts = text.split(/([\u3400-\u9fff\uf900-\ufaff，。；：、？！「」『』《》〈〉“”‘’（）—…①②③④⑤★])/);
const segs: Segment[] = [];
const push = (math: boolean, t: string) => {
if (!t) return;
const last = segs[segs.length - 1];
if (last && last.math === math) last.text += t;
else segs.push({ math, text: t});
};
for (const part of parts) {
if (!part) continue;
if (/^[\u3400-\u9fff\uf900-\ufaff，。；：、？！「」『』《》〈〉“”‘’（）—…①②③④⑤★]$/.test(part)) {
push(false, part);
continue;
}
// 非中文片段按空格切 token，相邻数学 token 合并成一个公式
const tokens = part.split(/(\s+)/);
let pendingMath = "";
const flush = () => {
if (pendingMath) push(true, pendingMath.trim());
pendingMath = "";
};
for (const tok of tokens) {
if (!tok) continue;
if (/^\s+$/.test(tok)) {
if (pendingMath) pendingMath += " ";
else push(false, tok);
continue;
}
// token 尾部的英文标点., 不进公式（如句末的.）
const m = tok.match(/^(.*?)([.,])?$/);
const core = m?.[1]?? tok;
const tail = m?.[2]?? "";
if (isMathToken(core)) {
pendingMath += core;
if (tail) { flush(); push(false, tail);}
} else {
flush();
push(false, tok);
}
}
flush();
}
return segs;
}

const htmlCache = new Map<string, { html: string; block: boolean} | null>();

function renderMath(chunk: string): { html: string; block: boolean} | null {
const cached = htmlCache.get(chunk);
if (cached!== undefined) return cached;
let result: { html: string; block: boolean} | null = null;
const latex = toLatex(chunk);
if (latex) {
const block = chunk.length > 30;
try {
const html = katex.renderToString(
block || /\\frac|\\sqrt|\\int|\\sum/.test(latex)? `\\displaystyle ${latex}`: latex,
{ throwOnError: true, displayMode: block, strict: false},
);
result = { html, block};
} catch {
result = null;
}
}
htmlCache.set(chunk, result);
return result;
}

export const MathText = memo(function MathText({ text}: { text: string}) {
if (!MATH_INDICATOR.test(text) && !/[A-Za-z][0-9]/.test(text) && !/[A-Za-z0-9]\/[A-Za-z0-9]/.test(text)) return <>{text}</>;
const segs = segmentize(text);
const nodes: ReactNode[] = segs.map((seg, i) => {
if (!seg.math) return <span key={i}>{seg.text}</span>;
const rendered = renderMath(seg.text);
if (!rendered) return <span key={i}>{seg.text}</span>;
if (rendered.block) {
return (
<span
key={i}
className="my-1 block max-w-full overflow-x-auto py-1 text-[0.94em]"
dangerouslySetInnerHTML={{ __html: rendered.html}}
/>
);
}
return (
<span
key={i}
className="mx-[0.08em] inline-block max-w-full overflow-x-auto align-[-0.12em]"
dangerouslySetInnerHTML={{ __html: rendered.html}}
/>
);
});
return <>{nodes}</>;
});
