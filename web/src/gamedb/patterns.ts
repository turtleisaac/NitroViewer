// Pattern rows for explicit grouping units. A row can repeat with `_for`, share fields through a
// `_units` block, bind `_let` constants, and compute member indexes and labels. Expansion turns the
// rows into the plain unit list the viewer reads. Strings are parsed by hand; nothing is evaluated as code.

import { FORMAT_ROLES } from "../util";

/** Most units one list may expand to, and most values one range may hold. */
export const MAX_EXPANDED = 4096;

/** Largest magnitude a literal or a computed integer may reach. */
const LIMIT = 2 ** 31;

/** Grammar words a loop variable or a `_let` name may not use. */
const RESERVED = ["range", "in", "by"];

/** Row keys that steer expansion. The underscore keeps them apart from role names. Every other key is a field. */
const CONTROL_KEYS = ["_for", "_let", "_units", "_labels"];

/** Single-character tokens. */
const PUNCTUATION = "[](),+-*/%:";

const INTEGER = /[0-9]+/y;
const NAME = /[A-Za-z_][A-Za-z0-9_]*/y;
const QUOTED = /'([^']*)'/y;
const WHOLE_NAME = /^[A-Za-z_][A-Za-z0-9_]*$/;

/** Plain units from one list, and one problem for each row that could not expand. */
export interface Expansion {
  units: unknown[];
  issues: string[];
}

/** A pattern problem. `located` is set once the message names its unit and field. */
class PatternError extends Error {
  readonly located: boolean;

  constructor(message: string, located = false) {
    super(message);
    this.located = located;
  }
}

/** One lexical token. Columns are 1-based. The end token sits one past the text. */
interface Token {
  kind: "int" | "name" | "punct" | "quoted" | "end";
  text: string;
  column: number;
}

type Operator = "+" | "-" | "*" | "/" | "%";

type Expr =
  | { kind: "int"; value: number }
  | { kind: "name"; name: string }
  | { kind: "negate"; operand: Expr }
  | { kind: "binary"; op: Operator; left: Expr; right: Expr };

interface RangeNode {
  kind: "range";
  includeStart: boolean;
  start: Expr;
  end: Expr;
  includeEnd: boolean;
  step: Expr | null;
}

interface ListNode {
  kind: "list";
  items: Expr[];
}

type IterableNode = RangeNode | ListNode;

/** One `name in iterable` part of a `_for`. */
interface Clause {
  name: string;
  iterable: IterableNode;
}

/** One `{...}` in a label: a number, a word picked from a list, or a word from a `_let` list. */
type Placeholder =
  | { kind: "number"; value: Expr }
  | { kind: "pick"; value: Expr; words: string[] }
  | { kind: "index"; list: string; index: Expr };

/** A name in scope: an integer (a loop variable or a `_let`), or a `_let` list of words. */
type Binding = { kind: "number"; value: number; loop: boolean } | { kind: "words"; words: string[] };

type Env = ReadonlyMap<string, Binding>;

/** Where expansion is: the names in scope, the fields hoisted from enclosing blocks, and the unit path. */
interface Scope {
  env: Env;
  defaults: Record<string, unknown>;
  path: string;
}

/** A `_for` string and its parsed clauses. */
interface Loop {
  source: string;
  clauses: Clause[];
}

/** Lists expandUnits returned. Their labels are rendered text, not templates. */
const EXPANDED = new WeakSet<readonly unknown[]>();

/**
 * Plain units from a list that may hold pattern rows. A plain list comes back with the same units.
 * A list this function returned comes back as it is, so a rendered label is not read as a template again.
 */
export function expandUnits(units: readonly unknown[]): Expansion {
  // Already expanded: assemble expands, then the grouping checks see the same list.
  const expansion = EXPANDED.has(units) ? { units: [...units], issues: [] } : expandRows(units);

  // Only a whole list counts as expanded. A list with an error stops early.
  if (expansion.issues.length === 0) {
    EXPANDED.add(expansion.units);
  }

  return expansion;
}

/** Each row of a list expanded in order, with every pattern error. */
function expandRows(units: readonly unknown[]): Expansion {
  const out: unknown[] = [];
  const issues: string[] = [];

  for (let index = 0; index < units.length; index++) {
    const row = units[index];

    // A non-object is left for the unit checks to report.
    if (!isPlain(row)) {
      out.push(row);
      continue;
    }

    try {
      expandRow(row, { env: new Map(), defaults: {}, path: String(index) }, out);
    } catch (error) {
      issues.push(problemText(error));

      // A list past the cap stops at the row that crossed it.
      if (out.length >= MAX_EXPANDED) {
        break;
      }
    }
  }

  return { units: out, issues };
}

/** Message of a pattern error. Any other error is a bug and is thrown again. */
function problemText(error: unknown): string {
  if (error instanceof PatternError) {
    return error.message;
  }

  throw error;
}

/** True for a JSON object, not an array or null. */
function isPlain(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Run `work`, and prefix an error that does not yet say where it happened. */
function located<T>(where: string, work: () => T): T {
  try {
    return work();
  } catch (error) {
    if (error instanceof PatternError && !error.located) {
      throw new PatternError(`${where}: ${error.message}`, true);
    }

    throw error;
  }
}

/** Every unit one row produces, appended to `out`. */
function expandRow(row: Record<string, unknown>, scope: Scope, out: unknown[]): void {
  // A row names its units with one of label or _labels.
  if (row.label !== undefined && row._labels !== undefined) {
    throw new PatternError(`unit ${scope.path} has both label and _labels`, true);
  }

  const first = out.length;
  const loop = loopOf(row, scope.path);

  // Each combination of loop values expands the body once.
  eachCombination(loop, 0, scope.env, scope.path, (env) => {
    expandBody(row, { ...scope, env }, out);
  });

  applyLabels(row._labels, scope.path, out, first);
}

/** The row's parsed `_for`, or no clauses when it has none. */
function loopOf(row: Record<string, unknown>, path: string): Loop {
  const source = row._for;

  if (source === undefined) {
    return { source: "", clauses: [] };
  }

  if (typeof source !== "string") {
    throw new PatternError(`unit ${path} _for is not text`, true);
  }

  const clauses = located(`unit ${path} _for`, () => new Parser(source).forSpec());

  return { source, clauses };
}

/** Visit every combination of loop values. The leftmost clause is the outermost loop. */
function eachCombination(loop: Loop, depth: number, env: Env, path: string, visit: (env: Env) => void): void {
  if (depth === loop.clauses.length) {
    visit(env);
    return;
  }

  // This clause sees the outer names and the clauses to its left.
  const clause = loop.clauses[depth];
  const values = located(`unit ${path} _for`, () => clauseValues(clause, env, loop.source));

  for (const value of values) {
    const inner = bind(env, clause.name, { kind: "number", value, loop: true });
    eachCombination(loop, depth + 1, inner, path, visit);
  }
}

/** Values of one clause, once its name is known to be free. */
function clauseValues(clause: Clause, env: Env, source: string): number[] {
  checkName(clause.name, env);

  return iterate(clause.iterable, env, source);
}

/** Fail when `name` is not an identifier, is reserved, is a role, or is already in scope. */
function checkName(name: string, env: Env): void {
  if (!WHOLE_NAME.test(name)) {
    throw new PatternError(`"${name}" is not a name`);
  }

  if (RESERVED.includes(name)) {
    throw new PatternError(`"${name}" is a reserved word`);
  }

  if (FORMAT_ROLES.includes(name)) {
    throw new PatternError(`"${name}" is a role name`);
  }

  if (env.has(name)) {
    throw new PatternError(`"${name}" shadows an outer name`);
  }
}

/** A copy of `env` with one more name. */
function bind(env: Env, name: string, binding: Binding): Env {
  const next = new Map(env);
  next.set(name, binding);

  return next;
}

/** One pass of a row: bind its lets, then emit one unit or expand its block. */
function expandBody(row: Record<string, unknown>, scope: Scope, out: unknown[]): void {
  const env = bindLets(row._let, scope.env, scope.path);
  const defaults = { ...scope.defaults, ...ownFields(row) };

  // A row without children is one unit.
  if (row._units === undefined) {
    pushUnit(leafUnit(defaults, env, scope.path), scope.path, out);
    return;
  }

  expandBlock(row._units, { env, defaults, path: scope.path }, out);
}

/** The row's fields. Control keys are left out. */
function ownFields(row: Record<string, unknown>): Record<string, unknown> {
  const fields: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(row)) {
    if (CONTROL_KEYS.includes(key)) {
      continue;
    }

    fields[key] = value;
  }

  return fields;
}

/** Each child of a block, in order, with the block's fields as defaults. */
function expandBlock(children: unknown, scope: Scope, out: unknown[]): void {
  if (!Array.isArray(children)) {
    throw new PatternError(`unit ${scope.path} _units is not a list`, true);
  }

  if (children.length === 0) {
    throw new PatternError(`unit ${scope.path} _units is empty`, true);
  }

  for (let index = 0; index < children.length; index++) {
    const child: unknown = children[index];
    const path = `${scope.path}.${index}`;

    if (!isPlain(child)) {
      throw new PatternError(`unit ${path} is not an object`, true);
    }

    expandRow(child, { ...scope, path }, out);
  }
}

/** `env` plus the row's `_let` names, bound in key order. */
function bindLets(spec: unknown, env: Env, path: string): Env {
  if (spec === undefined) {
    return env;
  }

  if (!isPlain(spec)) {
    throw new PatternError(`unit ${path} _let is not an object`, true);
  }

  // A later entry may use an earlier one.
  let bound = env;

  for (const [name, value] of Object.entries(spec)) {
    const outer = bound;
    const binding = located(`unit ${path} _let ${name}`, () => letBinding(name, value, outer));
    bound = bind(outer, name, binding);
  }

  return bound;
}

/** The binding for one `_let`: a number, an integer expression, or a list of words. */
function letBinding(name: string, value: unknown, env: Env): Binding {
  checkName(name, env);

  if (typeof value === "number") {
    return { kind: "number", value: wholeLiteral(value), loop: false };
  }

  if (typeof value === "string") {
    const expr = new Parser(value).wholeExpr();
    return { kind: "number", value: evaluate(expr, env, value), loop: false };
  }

  if (Array.isArray(value)) {
    return { kind: "words", words: wordList(value) };
  }

  throw new PatternError("is not a number, an expression, or a list of words");
}

/** A JSON number used as a `_let`, when it is a whole number in range. */
function wholeLiteral(value: number): number {
  if (!Number.isInteger(value) || Math.abs(value) > LIMIT) {
    throw new PatternError(`${value} is not a whole number`);
  }

  return value;
}

/** The items of a `_let` word list. */
function wordList(items: unknown[]): string[] {
  if (items.length === 0) {
    throw new PatternError("is an empty list");
  }

  const words: string[] = [];

  for (const item of items) {
    if (typeof item !== "string") {
      throw new PatternError("has an item that is not text");
    }

    words.push(item);
  }

  return words;
}

/** Append one unit, unless the list would pass the cap. */
function pushUnit(unit: Record<string, unknown>, path: string, out: unknown[]): void {
  if (out.length >= MAX_EXPANDED) {
    throw new PatternError(`unit ${path} expands past ${MAX_EXPANDED} units`, true);
  }

  out.push(unit);
}

/** One unit with every field evaluated in `env`. */
function leafUnit(fields: Record<string, unknown>, env: Env, path: string): Record<string, unknown> {
  const unit: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(fields)) {
    unit[key] = located(`unit ${path} ${key}`, () => fieldValue(key, value, env));
  }

  return unit;
}

/** A role is evaluated and a text label is filled in. Other fields pass through. */
function fieldValue(key: string, value: unknown, env: Env): unknown {
  if (key === "label" && typeof value === "string") {
    return renderLabel(value, env);
  }

  if (FORMAT_ROLES.includes(key)) {
    return roleValue(value, env);
  }

  return value;
}

/** Member indexes for one role. A string is a pattern and an array is flattened. Other values pass through. */
function roleValue(value: unknown, env: Env): unknown {
  if (typeof value === "string") {
    return stringValue(value, env);
  }

  if (Array.isArray(value)) {
    return flattened(value, env);
  }

  return value;
}

/** Items of a role list, with each pattern string expanded in place. */
function flattened(items: unknown[], env: Env): unknown[] {
  const out: unknown[] = [];

  for (const item of items) {
    // A number, or anything the unit checks will reject, stays as written.
    if (typeof item !== "string") {
      out.push(item);
      continue;
    }

    const value = stringValue(item, env);

    if (Array.isArray(value)) {
      out.push(...value);
    } else {
      out.push(value);
    }
  }

  return out;
}

/** A pattern string: one index for an expression, a list for a range or a list. */
function stringValue(source: string, env: Env): number | number[] {
  const node = new Parser(source).value();

  if (node.kind === "range" || node.kind === "list") {
    const values = iterate(node, env, source);

    for (const value of values) {
      requireIndex(value, source, env);
    }

    return values;
  }

  const value = evaluate(node, env, source);
  requireIndex(value, source, env);

  return value;
}

/** Fail when a computed member index is below zero. */
function requireIndex(value: number, source: string, env: Env): void {
  if (value >= 0) {
    return;
  }

  const note = loopNote(env);

  if (note === "") {
    throw new PatternError(`"${source}" is ${value}`);
  }

  throw new PatternError(`"${source}" is ${value} when ${note}`);
}

/** Loop variables and their current values, like `n = 189, t = 2`. */
function loopNote(env: Env): string {
  const parts: string[] = [];

  for (const [name, binding] of env) {
    if (binding.kind === "number" && binding.loop) {
      parts.push(`${name} = ${binding.value}`);
    }
  }

  return parts.join(", ");
}

/** Give each unit this row produced one name from `_labels`. */
function applyLabels(names: unknown, path: string, out: unknown[], first: number): void {
  if (names === undefined) {
    return;
  }

  const where = `unit ${path} _labels`;

  if (!isTextList(names)) {
    throw new PatternError(`${where} is not a list of text`, true);
  }

  // One name per produced unit, in order.
  const count = out.length - first;

  if (names.length !== count) {
    throw new PatternError(`${where} has ${names.length} names for ${count} units`, true);
  }

  for (let offset = 0; offset < count; offset++) {
    const unit = out[first + offset] as Record<string, unknown>;

    if (unit.label !== undefined) {
      throw new PatternError(`${where}: expanded unit ${first + offset} already has a label`, true);
    }

    unit.label = names[offset];
  }
}

/** True for an array whose items are all strings. */
function isTextList(value: unknown): value is string[] {
  if (!Array.isArray(value)) {
    return false;
  }

  return value.every((item) => typeof item === "string");
}

/** Value of an integer expression. */
function evaluate(expr: Expr, env: Env, source: string): number {
  if (expr.kind === "int") {
    return expr.value;
  }

  if (expr.kind === "name") {
    return boundAs(expr.name, "number", env, source).value;
  }

  if (expr.kind === "negate") {
    return checked(0 - evaluate(expr.operand, env, source), source);
  }

  const left = evaluate(expr.left, env, source);
  const right = evaluate(expr.right, env, source);

  return checked(apply(expr.op, left, right, source), source);
}

/** One arithmetic step. `/` floors and `%` is never negative. */
function apply(op: Operator, left: number, right: number, source: string): number {
  if (op === "+") {
    return left + right;
  }

  if (op === "-") {
    return left - right;
  }

  if (op === "*") {
    return left * right;
  }

  if (right === 0) {
    throw new PatternError(`division by zero in "${source}"`);
  }

  if (op === "/") {
    return Math.floor(left / right);
  }

  const size = Math.abs(right);

  return ((left % size) + size) % size;
}

/** The value, when it is within 2^31. */
function checked(value: number, source: string): number {
  if (Math.abs(value) > LIMIT) {
    throw new PatternError(`result is past 2^31 in "${source}"`);
  }

  // Adding zero turns a -0 from floor division into 0.
  return value + 0;
}

/** How an error names each kind of binding. */
const KIND_TEXT: Record<Binding["kind"], string> = {
  number: "a number",
  words: "a list of words",
};

/** The binding for `name`, which must be in scope and of this kind. */
function boundAs<K extends Binding["kind"]>(
  name: string,
  kind: K,
  env: Env,
  source: string,
): Extract<Binding, { kind: K }> {
  const binding = env.get(name);

  if (binding === undefined) {
    throw new PatternError(`unknown variable "${name}" in "${source}"`);
  }

  if (binding.kind !== kind) {
    throw new PatternError(`"${name}" is ${KIND_TEXT[binding.kind]}, not ${KIND_TEXT[kind]}, in "${source}"`);
  }

  return binding as Extract<Binding, { kind: K }>;
}

/** Values of a range or a list. */
function iterate(node: IterableNode, env: Env, source: string): number[] {
  if (node.kind === "list") {
    return node.items.map((item) => evaluate(item, env, source));
  }

  return rangeValues(node, env, source);
}

/** Values in an interval, walking from the start bound by the step. */
function rangeValues(node: RangeNode, env: Env, source: string): number[] {
  const start = evaluate(node.start, env, source);
  const end = evaluate(node.end, env, source);
  const step = stepOf(node, env, source);

  // An open start skips the start value itself.
  const values: number[] = [];
  let value = node.includeStart ? start : start + step;

  while (beforeEnd(value, end, step, node.includeEnd)) {
    if (values.length === MAX_EXPANDED) {
      throw new PatternError(`range has more than ${MAX_EXPANDED} values in "${source}"`);
    }

    values.push(value);
    value += step;
  }

  if (values.length === 0) {
    throw new PatternError(`empty range in "${source}"`);
  }

  return values;
}

/** The `by` step, or 1. Zero is an error. */
function stepOf(node: RangeNode, env: Env, source: string): number {
  if (node.step === null) {
    return 1;
  }

  const step = evaluate(node.step, env, source);

  if (step === 0) {
    throw new PatternError(`step is 0 in "${source}"`);
  }

  return step;
}

/** True while `value` has not passed the end bound in the step's direction. */
function beforeEnd(value: number, end: number, step: number, includeEnd: boolean): boolean {
  if (value === end) {
    return includeEnd;
  }

  if (step > 0) {
    return value < end;
  }

  return value > end;
}

/** A label with every `{...}` filled in. `{{` and `}}` are literal braces. */
function renderLabel(template: string, env: Env): string {
  let text = "";
  let at = 0;

  while (at < template.length) {
    const piece = labelPiece(template, at, env);
    text += piece.text;
    at = piece.next;
  }

  return text;
}

/** The text one step of a label adds, and where the next step starts. */
function labelPiece(template: string, at: number, env: Env): { text: string; next: number } {
  const pair = template.slice(at, at + 2);

  if (pair === "{{" || pair === "}}") {
    return { text: pair[0], next: at + 2 };
  }

  const char = template[at];

  if (char === "}") {
    throw new PatternError(`unmatched "}" at column ${at + 1} in "${template}"`);
  }

  if (char !== "{") {
    return { text: char, next: at + 1 };
  }

  return placeholderPiece(template, at, env);
}

/** The text of the `{...}` that starts at `at`. */
function placeholderPiece(template: string, at: number, env: Env): { text: string; next: number } {
  const close = template.indexOf("}", at);

  if (close < 0) {
    throw new PatternError(`unclosed "{" at column ${at + 1} in "${template}"`);
  }

  const text = placeholderText(template.slice(at + 1, close), env);

  return { text, next: close + 1 };
}

/** One placeholder's text: a number, or a word chosen by a number. */
function placeholderText(source: string, env: Env): string {
  const node = new Parser(source).placeholder();

  if (node.kind === "number") {
    return String(evaluate(node.value, env, source));
  }

  if (node.kind === "index") {
    const words = boundAs(node.list, "words", env, source).words;
    return wordAt(words, evaluate(node.index, env, source), source);
  }

  return wordAt(node.words, evaluate(node.value, env, source), source);
}

/** The word at a 0-based index. */
function wordAt(words: string[], index: number, source: string): string {
  if (index < 0 || index >= words.length) {
    throw new PatternError(`index ${index} is outside the ${words.length} words in "${source}"`);
  }

  return words[index];
}

/** Tokens of one pattern string, ending with an end token. */
function tokenize(source: string): Token[] {
  const tokens: Token[] = [];
  let at = 0;

  while (at < source.length) {
    // Whitespace only separates tokens.
    if (/\s/.test(source[at])) {
      at += 1;
      continue;
    }

    const read = readToken(source, at);
    tokens.push(read.token);
    at = read.next;
  }

  tokens.push({ kind: "end", text: "", column: source.length + 1 });

  return tokens;
}

/** The token that starts at `at`, and where the next one starts. */
function readToken(source: string, at: number): { token: Token; next: number } {
  const column = at + 1;
  const integer = matchAt(INTEGER, source, at);

  if (integer !== null) {
    return integerToken(source, integer, at);
  }

  const name = matchAt(NAME, source, at);

  if (name !== null) {
    return { token: { kind: "name", text: name[0], column }, next: at + name[0].length };
  }

  const quoted = matchAt(QUOTED, source, at);

  if (quoted !== null) {
    return { token: { kind: "quoted", text: quoted[1], column }, next: at + quoted[0].length };
  }

  const char = source[at];

  if (PUNCTUATION.includes(char)) {
    return { token: { kind: "punct", text: char, column }, next: at + 1 };
  }

  throw new PatternError(`unexpected "${char}" at column ${column} in "${source}"`);
}

/** A sticky match at `at`, or null. */
function matchAt(pattern: RegExp, source: string, at: number): RegExpExecArray | null {
  pattern.lastIndex = at;

  return pattern.exec(source);
}

/** An integer literal. A decimal point or a value past 2^31 is an error. */
function integerToken(source: string, match: RegExpExecArray, at: number): { token: Token; next: number } {
  const text = match[0];
  const next = at + text.length;
  const column = at + 1;

  if (source[next] === ".") {
    throw new PatternError(`not a whole number at column ${column} in "${source}"`);
  }

  if (Number(text) > LIMIT) {
    throw new PatternError(`${text} is past 2^31 at column ${column} in "${source}"`);
  }

  return { token: { kind: "int", text, column }, next };
}

/** Recursive-descent parser over one pattern string. */
class Parser {
  private readonly source: string;
  private readonly tokens: Token[];
  private at = 0;

  /** Tokenize `source`. A bad character fails here. */
  constructor(source: string) {
    this.source = source;
    this.tokens = tokenize(source);
  }

  /** for_spec := clause ("," clause)* */
  forSpec(): Clause[] {
    const clauses = this.commaList(() => this.clause());
    this.finish();

    return clauses;
  }

  /** value := range | list | expr, for a role string. */
  value(): IterableNode | Expr {
    let node: IterableNode | Expr;

    if (this.sees("range") || this.sees("[")) {
      node = this.iterable();
    } else {
      node = this.sum();
    }

    this.finish();

    return node;
  }

  /** A string that is exactly one integer expression. */
  wholeExpr(): Expr {
    const expr = this.sum();
    this.finish();

    return expr;
  }

  /** placeholder := IDENT "[" expr "]" | expr [":" words] */
  placeholder(): Placeholder {
    let node: Placeholder;

    if (this.indexesList()) {
      node = this.listIndex();
    } else {
      node = this.pick();
    }

    this.finish();

    return node;
  }

  /** clause := IDENT "in" iterable */
  private clause(): Clause {
    const name = this.name();
    this.expect("in");

    return { name, iterable: this.iterable() };
  }

  /** iterable := range | list */
  private iterable(): IterableNode {
    if (this.sees("range")) {
      return this.range();
    }

    if (this.sees("[")) {
      return this.list();
    }

    return this.fail("expected a range or a list");
  }

  /** range := "range" ("[" | "(") expr "," expr ("]" | ")") ["by" expr] */
  private range(): RangeNode {
    this.expect("range");
    const includeStart = this.bracket("[", "(");
    const start = this.sum();
    this.expect(",");
    const end = this.sum();
    const includeEnd = this.bracket("]", ")");
    const step = this.step();

    return { kind: "range", includeStart, start, end, includeEnd, step };
  }

  /** True for the inclusive bracket, false for the exclusive one. */
  private bracket(inclusive: string, exclusive: string): boolean {
    if (this.sees(inclusive)) {
      this.take();
      return true;
    }

    if (this.sees(exclusive)) {
      this.take();
      return false;
    }

    return this.fail(`expected "${inclusive}" or "${exclusive}"`);
  }

  /** The `by` step, or null when there is none. */
  private step(): Expr | null {
    if (!this.sees("by")) {
      return null;
    }

    this.take();

    return this.sum();
  }

  /** list := "[" expr ("," expr)* "]" */
  private list(): ListNode {
    this.expect("[");
    const items = this.commaList(() => this.sum());
    this.expect("]");

    return { kind: "list", items };
  }

  /** True when the placeholder is `name[...]`. */
  private indexesList(): boolean {
    const first = this.tokens[this.at];
    const second = this.tokens[this.at + 1];

    if (first.kind !== "name" || second === undefined) {
      return false;
    }

    return second.kind === "punct" && second.text === "[";
  }

  /** IDENT "[" expr "]", a word from a `_let` list. */
  private listIndex(): Placeholder {
    const list = this.name();
    this.expect("[");
    const index = this.sum();
    this.expect("]");

    return { kind: "index", list, index };
  }

  /** expr [":" words] */
  private pick(): Placeholder {
    const value = this.sum();

    if (!this.sees(":")) {
      return { kind: "number", value };
    }

    this.take();

    return { kind: "pick", value, words: this.words() };
  }

  /** words := "[" word ("," word)* "]" */
  private words(): string[] {
    this.expect("[");
    const words = this.commaList(() => this.word());
    this.expect("]");

    return words;
  }

  /** A bare word or a 'quoted' one. */
  private word(): string {
    return this.tokenText(["name", "quoted"], "a word");
  }

  /** expr := term (("+" | "-") term)* */
  private sum(): Expr {
    return this.chain(["+", "-"], () => this.product());
  }

  /** term := unary (("*" | "/" | "%") unary)* */
  private product(): Expr {
    return this.chain(["*", "/", "%"], () => this.unary());
  }

  /** A left-associative run of `operand` joined by any of `ops`. */
  private chain(ops: readonly string[], operand: () => Expr): Expr {
    let left = operand();

    while (ops.some((op) => this.sees(op))) {
      const op = this.take().text as Operator;
      const right = operand();
      left = { kind: "binary", op, left, right };
    }

    return left;
  }

  /** unary := "-" unary | primary */
  private unary(): Expr {
    if (!this.sees("-")) {
      return this.primary();
    }

    this.take();

    return { kind: "negate", operand: this.unary() };
  }

  /** primary := INT | IDENT | "(" expr ")" */
  private primary(): Expr {
    const token = this.peek();

    if (token.kind === "int") {
      this.take();
      return { kind: "int", value: Number(token.text) };
    }

    if (token.kind === "name") {
      this.take();
      return { kind: "name", name: token.text };
    }

    if (!this.sees("(")) {
      return this.fail("expected a number or a name");
    }

    this.take();
    const inner = this.sum();
    this.expect(")");

    return inner;
  }

  /** item ("," item)* */
  private commaList<T>(item: () => T): T[] {
    const items = [item()];

    while (this.sees(",")) {
      this.take();
      items.push(item());
    }

    return items;
  }

  /** A name token's text. */
  private name(): string {
    return this.tokenText(["name"], "a name");
  }

  /** Text of the current token when it is one of `kinds`, or a failure naming `what` was expected. */
  private tokenText(kinds: readonly Token["kind"][], what: string): string {
    const token = this.peek();

    if (!kinds.includes(token.kind)) {
      return this.fail(`expected ${what}`);
    }

    this.take();

    return token.text;
  }

  /** Consume `text`, or fail saying it was expected. */
  private expect(text: string): void {
    if (!this.sees(text)) {
      this.fail(`expected "${text}"`);
    }

    this.take();
  }

  /** True when the current token is this punctuation or bare word. */
  private sees(text: string): boolean {
    const token = this.peek();

    if (token.kind !== "punct" && token.kind !== "name") {
      return false;
    }

    return token.text === text;
  }

  /** The current token. */
  private peek(): Token {
    return this.tokens[this.at];
  }

  /** Consume and return the current token. The end token is never passed. */
  private take(): Token {
    const token = this.tokens[this.at];

    if (token.kind !== "end") {
      this.at += 1;
    }

    return token;
  }

  /** Fail unless every token was used. */
  private finish(): void {
    const token = this.peek();

    if (token.kind !== "end") {
      this.fail(`unexpected "${token.text}"`);
    }
  }

  /** A syntax error at the current token. */
  private fail(message: string): never {
    const column = this.peek().column;

    throw new PatternError(`${message} at column ${column} in "${this.source}"`);
  }
}
