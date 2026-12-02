import { readdirSync, readFileSync } from 'node:fs';
import { join, posix, relative, sep } from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { isPersonalDataText } from '../../tools/privacy/personal-data';
import { REPO_ROOT } from '../support/sandbox';

const FIELD_TAGS = new Set(['input', 'select', 'textarea']);
const FIELD_ATTRIBUTES = [
  'type',
  'name',
  'autoComplete',
  'aria-label',
  'placeholder',
  'title',
  'id',
];

interface FormField {
  readonly file: string;
  readonly tag: string;
  /** Static text parts of each listed attribute that is present; `[]` when its value is not literal. */
  readonly attributes: Readonly<Record<string, readonly string[]>>;
  /** JSX text of the nearest enclosing `<label>`. */
  readonly label: readonly string[];
}

interface FormScan {
  readonly fields: FormField[];
  readonly contentEditable: string[];
}

function tagName(node: ts.JsxOpeningLikeElement): string {
  return node.tagName.getText();
}

function literalParts(initializer: ts.JsxAttributeValue | undefined): string[] {
  if (initializer === undefined) return [];
  if (ts.isStringLiteral(initializer)) return [initializer.text];
  if (!ts.isJsxExpression(initializer) || initializer.expression === undefined) return [];
  const expression = initializer.expression;
  if (ts.isStringLiteralLike(expression)) return [expression.text];
  if (ts.isTemplateExpression(expression)) {
    return [
      expression.head.text,
      ...expression.templateSpans.map((span) => span.literal.text),
    ].filter((part) => part !== '');
  }
  return [];
}

function labelText(element: ts.Node): string[] {
  for (let node = element.parent; node !== undefined; node = node.parent) {
    if (ts.isJsxElement(node) && tagName(node.openingElement) === 'label') {
      const texts: string[] = [];
      const collect = (child: ts.Node): void => {
        if (ts.isJsxText(child) && child.text.trim() !== '') texts.push(child.text.trim());
        child.forEachChild(collect);
      };
      node.forEachChild(collect);
      return texts;
    }
  }
  return [];
}

/** Every input, select and textarea in one TSX source, plus the tags of contentEditable elements. */
function scanForm(file: string, source: string): FormScan {
  const sourceFile = ts.createSourceFile(
    file,
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const scan: FormScan = { fields: [], contentEditable: [] };
  const visit = (node: ts.Node): void => {
    if (ts.isJsxSelfClosingElement(node) || ts.isJsxOpeningElement(node)) {
      const attributes = new Map<string, ts.JsxAttribute>();
      for (const property of node.attributes.properties) {
        if (ts.isJsxAttribute(property)) attributes.set(property.name.getText(), property);
      }
      const tag = tagName(node);
      if (attributes.has('contentEditable')) scan.contentEditable.push(`${file} ${tag}`);
      if (FIELD_TAGS.has(tag)) {
        const element = ts.isJsxOpeningElement(node) ? node.parent : node;
        scan.fields.push({
          file,
          tag,
          attributes: Object.fromEntries(
            FIELD_ATTRIBUTES.filter((name) => attributes.has(name)).map((name) => [
              name,
              literalParts(attributes.get(name)?.initializer),
            ]),
          ),
          label: labelText(element),
        });
      }
    }
    node.forEachChild(visit);
  };
  visit(sourceFile);
  return scan;
}

/** One finding per collected literal that names personal data. */
function personalFieldFindings(fields: readonly FormField[]): string[] {
  return fields.flatMap((field) => [
    ...Object.entries(field.attributes).flatMap(([name, parts]) =>
      parts
        .filter((part) => isPersonalDataText(part))
        .map((part) => `${field.file} <${field.tag}> ${name}: ${part}`),
    ),
    ...field.label
      .filter((text) => isPersonalDataText(text))
      .map((text) => `${field.file} <${field.tag}> label: ${text}`),
  ]);
}

function uiSources(): string[] {
  const dir = join(REPO_ROOT, 'src/ui');
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter(
      (entry) => entry.isFile() && /\.tsx$/.test(entry.name) && !/\.test\.tsx$/.test(entry.name),
    )
    .map((entry) =>
      relative(REPO_ROOT, join(entry.parentPath, entry.name)).split(sep).join(posix.sep),
    )
    .sort();
}

/** The stored root types (TASK-13.5 A-4). */
const STORED_ROOTS: readonly [string, string][] = [
  ['src/table/hand-record.ts', 'HandRecord'],
  ['src/table/session-record.ts', 'SessionRecord'],
  ['src/table/session-report.ts', 'SessionReport'],
  ['src/table/settings.ts', 'Settings'],
  ['src/table/last-config.ts', 'LastConfig'],
  ['src/stats/trend-summary.ts', 'TrendSummaryChunk'],
];

const STOP_FLAGS =
  ts.TypeFlags.StringLike |
  ts.TypeFlags.NumberLike |
  ts.TypeFlags.BooleanLike |
  ts.TypeFlags.BigIntLike |
  ts.TypeFlags.EnumLike |
  ts.TypeFlags.ESSymbolLike |
  ts.TypeFlags.Null |
  ts.TypeFlags.Undefined |
  ts.TypeFlags.Void |
  ts.TypeFlags.Never |
  ts.TypeFlags.Any |
  ts.TypeFlags.Unknown;

/** Every property path of the stored root types, as `Root.prop[].child`. */
function storedPropertyPaths(): string[] {
  const config = ts.readConfigFile(join(REPO_ROOT, 'tsconfig.json'), (path) =>
    ts.sys.readFile(path),
  );
  const options = ts.parseJsonConfigFileContent(config.config, ts.sys, REPO_ROOT).options;
  const program = ts.createProgram(
    STORED_ROOTS.map(([file]) => join(REPO_ROOT, file)),
    options,
  );
  const checker = program.getTypeChecker();
  const paths = new Set<string>();

  const walk = (type: ts.Type, path: string, ancestors: ReadonlySet<ts.Type>): void => {
    if (type.flags & STOP_FLAGS || ancestors.has(type)) return;
    const inside = new Set(ancestors).add(type);
    if (type.isUnion()) {
      for (const member of type.types) walk(member, path, inside);
      return;
    }
    if (checker.isArrayType(type) || checker.isTupleType(type)) {
      for (const item of checker.getTypeArguments(type as ts.TypeReference)) {
        walk(item, `${path}[]`, inside);
      }
      return;
    }
    for (const info of checker.getIndexInfosOfType(type)) walk(info.type, `${path}[key]`, inside);
    for (const property of checker.getPropertiesOfType(type)) {
      const propertyPath = `${path}.${property.name}`;
      paths.add(propertyPath);
      walk(checker.getTypeOfSymbol(property), propertyPath, inside);
    }
  };

  for (const [file, name] of STORED_ROOTS) {
    const sourceFile = program.getSourceFile(join(REPO_ROOT, file));
    const moduleSymbol = sourceFile && checker.getSymbolAtLocation(sourceFile);
    const symbol =
      moduleSymbol && checker.getExportsOfModule(moduleSymbol).find((s) => s.name === name);
    if (symbol === undefined) throw new Error(`${file} does not export ${name}`);
    walk(checker.getDeclaredTypeOfSymbol(symbol), name, new Set());
  }
  return [...paths].sort();
}

/** App-generated values with name-like paths (TASK-13.5 A-6), never the user's own details. */
const ALLOWED_NAME_PATHS = [
  // Seat display name: 'You' for the user (src/table/session.ts:188) or a generated bot name (:80).
  'HandRecord.seats[].name',
  // The configured SessionSeat.name: 'You' (src/table/session.ts:188) or a bot name (:80, :189). Found by the
  // builder's dry run (A-6).
  'SessionRecord.config.seats[].name',
  // A number: the position in the bot-name pool (src/table/session-record.ts:76-77).
  'SessionRecord.nextBotName',
  'SessionRecord.seats[].name',
];

// TASK-13.5 AC3: the app neither asks for nor stores a name, email, account, location or contact detail.
describe('no personal data', () => {
  it('no form field in the UI asks for personal details', () => {
    const scans = uiSources().map((file) =>
      scanForm(file, readFileSync(join(REPO_ROOT, file), 'utf8')),
    );
    const fields = scans.flatMap((scan) => scan.fields);

    for (const file of [
      'src/ui/settings/SettingsScreen.tsx',
      'src/ui/config/GameConfigScreen.tsx',
      'src/ui/stats/StatisticsScreen.tsx',
      'src/ui/table/Table.tsx',
    ]) {
      expect(
        fields.some((field) => field.file === file),
        file,
      ).toBe(true);
    }
    expect(fields.length).toBeGreaterThanOrEqual(16);
    expect(fields.filter((field) => field.tag === 'textarea')).toEqual([]);
    expect(scans.flatMap((scan) => scan.contentEditable)).toEqual([]);

    const freeText = fields.filter(
      (field) =>
        field.tag === 'input' &&
        !['radio', 'checkbox'].includes(field.attributes.type?.join('') ?? ''),
    );
    expect(freeText).toEqual([]);
    const autoComplete = fields.filter(
      (field) =>
        field.attributes.autoComplete !== undefined &&
        field.attributes.autoComplete.join('') !== 'off',
    );
    expect(autoComplete).toEqual([]);
    expect(personalFieldFindings(fields)).toEqual([]);

    // The scan can fail.
    const probe = scanForm(
      'probe.tsx',
      'export const P = () => <label>Email<input type="email" name="email" /></label>;',
    );
    expect(personalFieldFindings(probe.fields)).toEqual([
      'probe.tsx <input> type: email',
      'probe.tsx <input> name: email',
      'probe.tsx <input> label: Email',
    ]);
  });

  it('no stored record type holds personal details', () => {
    const paths = storedPropertyPaths();
    for (const expected of [
      'HandRecord.handNumber',
      'SessionRecord.sessionId',
      'SessionReport.hints.hinted',
      'Settings.botBanter',
      'LastConfig.styles',
    ]) {
      expect(paths, expected).toContain(expected);
    }
    expect(paths.some((path) => path.startsWith('TrendSummaryChunk.'))).toBe(true);

    const personal = paths.filter((path) =>
      isPersonalDataText(path.slice(path.lastIndexOf('.') + 1)),
    );
    expect(personal).toEqual(ALLOWED_NAME_PATHS);
  });
});
