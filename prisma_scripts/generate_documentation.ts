/// <reference types="node" />
/**
 * Generate one frontend SDK endpoint service per configured NestJS controller.
 * Run from the backend project root:
 * npx --prefix prisma_scripts tsx prisma_scripts/generate_documentation.ts --force
 *
 * Default output: generated_documentation/services/<documentation_path>/*_service.ts.
 * Copy that services folder into the SDK's src folder. Its sibling core and
 * core_document folders must contain the reviewed SDK files, including apiPut.
 * Only endpoint services are written. Shared models, schemas, form helpers,
 * transports, responses and SDK configuration are imported, never generated.
 * documentation_path is relative to the services folder. Import depth is derived
 * from that path. --out changes the services root; group folders remain relative.
 * An explicit invocation generates every nonempty group regardless of the flags.
 *
 * Keep validate_primsa_schema.ts, generate_codegen_configs.ts and the latest
 * generate_controller_service.ts (with buildEndpointInventory) beside this file.
 * Their existing dependencies must be installed. This script never installs any.
 * Uses project-local TypeScript and ESLint >=9. Prettier is not run or loaded.
 * Services retain the approved single-line endpoint blocks and functions.
 * Only prettier/prettier is disabled in the generator's SDK lint override.
 * Other project ESLint rules and the TypeScript gate remain enabled.
 *
 * Gates: schema/native Prisma, generated settings, current controller contracts,
 * imported DTO/model names and types, TypeScript and project ESLint.
 * Checking uses an in-memory SDK with the backend's current shared type sources
 * and the reviewed SDK response/transport declarations. It performs no requests
 * and does not claim to check an external frontend installation or API runtime.
 *
 * Any failed/incomplete gate aborts before writing. --check is read-only.
 * Existing changed outputs require --force. The complete batch is staged;
 * installation failures roll back. Source/output changes during checking abort.
 * Exit 0: generated/current/skipped; 1: invalid/stale; 2: tooling/I/O incomplete.
 */
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import type * as TS from 'typescript';
import {
  validateSource,
  runPrismaGate,
  buildReport,
  renderConsole,
} from './validate_primsa_schema';
import type { Schema, GroupSettings, Model } from './validate_primsa_schema';
import {
  buildCodegenConfigs,
  renderCodegenConfigs,
  loadCodegenGroups,
} from './generate_codegen_configs';
import { buildEndpointInventory } from './generate_controller_service';
import type { Endpoint } from './generate_controller_service';

export type DocumentationOutput = {
  path: string;
  source: string;
  controller: string;
  endpoint_count: number;
};
export class DocumentationValidationError extends Error {}

const DEFAULT_OUT = 'generated_documentation/services';
const RESPONSE_ORDER = ['CUBR', 'FBR', 'DBR', 'SBR', 'CBR', 'AWSPresignedUrl'];
const HELPERS = {
  Post: 'apiPost',
  Put: 'apiPut',
  Delete: 'apiDelete',
} as const;
const snake = (value: string): string =>
  value
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1_$2')
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .toLowerCase();
const unique = <T>(items: T[]): T[] => [...new Set(items)];
const quoted = (value: string): string =>
  "'" +
  value
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/\r/g, '\\r')
    .replace(/\n/g, '\\n') +
  "'";
const templateText = (value: string): string =>
  value.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${');
const fail = (message: string): never => {
  throw new DocumentationValidationError(message);
};

function documentationDirectory(value: string): string {
  if (
    !value ||
    value.includes('\\') ||
    value.includes('\0') ||
    path.posix.isAbsolute(value) ||
    /^[A-Za-z]:/.test(value) ||
    value.split('/').some((part) => !part || part === '.' || part === '..')
  )
    fail(`documentation_path must be a relative services folder: ${value}.`);
  return value;
}

function localModule<T>(root: string, name: string): T {
  for (const base of [root, path.join(root, 'prisma_scripts')]) {
    const requireLocal = createRequire(path.join(base, 'package.json'));
    let entry: string;
    try {
      entry = requireLocal.resolve(name);
    } catch {
      continue;
    }
    return requireLocal(entry) as T;
  }
  throw new Error(
    `Cannot load project-local ${name}. Install it in the project or prisma_scripts first.`,
  );
}

function parse(ts: typeof TS, file: string, source: string): TS.SourceFile {
  const parsed = ts.createSourceFile(
    file,
    source,
    ts.ScriptTarget.Latest,
    true,
  );
  const errors =
    (parsed as TS.SourceFile & { parseDiagnostics?: readonly TS.Diagnostic[] })
      .parseDiagnostics ?? [];
  if (errors.length)
    fail(
      `${file}: ${errors.map((error) => ts.flattenDiagnosticMessageText(error.messageText, '\n')).join('\n')}`,
    );
  return parsed;
}

function decorators(ts: typeof TS, node: TS.Node): TS.CallExpression[] {
  return (
    ts.canHaveDecorators(node) ? (ts.getDecorators(node) ?? []) : []
  ).flatMap((item) =>
    ts.isCallExpression(item.expression) ? [item.expression] : [],
  );
}

function decorator(
  ts: typeof TS,
  node: TS.Node,
  name: string,
): TS.CallExpression | undefined {
  return decorators(ts, node).find(
    (item) => ts.isIdentifier(item.expression) && item.expression.text === name,
  );
}

function stringArgument(
  ts: typeof TS,
  item: TS.CallExpression,
  file: string,
): string {
  const argument = item.arguments[0];
  if (
    !argument ||
    (!ts.isStringLiteral(argument) &&
      !ts.isNoSubstitutionTemplateLiteral(argument))
  )
    return fail(
      `${file}: controller routes and parameter names must be string literals.`,
    );
  return argument.text;
}

/** Read actual controller routes and reject drift from the backend generator. */
export function verifyDocumentationController(
  ts: typeof TS,
  source: string,
  file: string,
  className: string,
  expected: Endpoint[],
): string {
  const parsed = parse(ts, file, source);
  const candidates = parsed.statements
    .filter(ts.isClassDeclaration)
    .filter((item) => Boolean(decorator(ts, item, 'Controller')));
  if (candidates.length !== 1 || candidates[0].name?.text !== className)
    fail(`${file}: expected one @Controller class named ${className}.`);
  const controller = candidates[0];
  const controllerRoute = decorator(ts, controller, 'Controller');
  if (!controllerRoute) return fail(`${file}: missing @Controller route.`);
  const prefix = stringArgument(ts, controllerRoute, file);
  if (
    !prefix ||
    prefix.startsWith('/') ||
    prefix.endsWith('/') ||
    /[\r\n?#]/.test(prefix)
  )
    fail(`${file}: controller prefix must be a nonempty relative URL path.`);
  const methods = controller.members
    .filter(ts.isMethodDeclaration)
    .filter((item) =>
      decorators(ts, item).some(
        (call) =>
          ts.isIdentifier(call.expression) &&
          /^(Get|Post|Put|Patch|Delete|All|Options|Head)$/.test(
            call.expression.text,
          ),
      ),
    );
  if (methods.length !== expected.length)
    fail(
      `${file}: endpoint count changed. Regenerate controllers/services first.`,
    );
  for (let index = 0; index < expected.length; index++) {
    const endpoint = expected[index];
    const method = methods[index];
    const methodDecorators = decorators(ts, method).filter(
      (call) =>
        ts.isIdentifier(call.expression) &&
        /^(Get|Post|Put|Patch|Delete|All|Options|Head)$/.test(
          call.expression.text,
        ),
    );
    if (
      method.name.getText(parsed) !== endpoint.name ||
      methodDecorators.length !== 1 ||
      methodDecorators[0].expression.getText(parsed) !== endpoint.method ||
      stringArgument(ts, methodDecorators[0], file) !== endpoint.route
    )
      fail(
        `${file}: ${endpoint.name} route/order/method is stale. Regenerate controllers/services first.`,
      );
    if (!decorator(ts, method, `ApiZod${endpoint.response}Response`))
      fail(
        `${file}: ${endpoint.name} response metadata does not match the endpoint inventory.`,
      );
    const expectedNames = [
      ...endpoint.params,
      ...(endpoint.dto ? ['dto'] : []),
    ];
    if (method.parameters.length !== expectedNames.length)
      fail(`${file}: ${endpoint.name} parameters changed.`);
    for (
      let parameterIndex = 0;
      parameterIndex < expectedNames.length;
      parameterIndex++
    ) {
      const parameter = method.parameters[parameterIndex];
      const name = expectedNames[parameterIndex];
      if (
        parameter.name.getText(parsed) !== name ||
        parameter.questionToken ||
        parameter.initializer
      )
        fail(
          `${file}: ${endpoint.name} has an unsupported parameter declaration.`,
        );
      if (parameterIndex < endpoint.params.length) {
        const routeParameter = decorator(ts, parameter, 'Param');
        if (
          !routeParameter ||
          stringArgument(ts, routeParameter, file) !== name ||
          parameter.type?.getText(parsed) !== 'string'
        )
          fail(`${file}: ${endpoint.name}.${name} path parameter changed.`);
      } else {
        const body = decorator(ts, parameter, 'Body');
        const pipe = body?.arguments[0];
        if (
          !body ||
          !pipe ||
          !ts.isNewExpression(pipe) ||
          pipe.expression.getText(parsed) !== 'GlobalZodValidationPipe' ||
          pipe.arguments?.[0]?.getText(parsed) !== endpoint.schema ||
          parameter.type?.getText(parsed) !== endpoint.dto
        )
          fail(`${file}: ${endpoint.name} DTO/body schema changed.`);
      }
    }
    const uuidParameters = new Set<string>();
    const visit = (node: TS.Node): void => {
      if (
        ts.isCallExpression(node) &&
        ts.isIdentifier(node.expression) &&
        node.expression.text === 'validate_uuid'
      ) {
        const value = node.arguments[0];
        if (value && ts.isIdentifier(value)) uuidParameters.add(value.text);
      }
      ts.forEachChild(node, visit);
    };
    if (method.body) visit(method.body);
    if (endpoint.params.some((name) => !uuidParameters.has(name)))
      fail(
        `${file}: ${endpoint.name} no longer validates every UUID path parameter.`,
      );
    const returns = method.body?.statements.filter(ts.isReturnStatement) ?? [];
    const returned = returns[returns.length - 1]?.expression;
    if (
      !returned ||
      !ts.isCallExpression(returned) ||
      returned.expression.getText(parsed) !==
        `this.service.${endpoint.service}` ||
      JSON.stringify(returned.arguments.map((item) => item.getText(parsed))) !==
        JSON.stringify(endpoint.args)
    )
      fail(`${file}: ${endpoint.name} service delegation changed.`);
  }
  return prefix;
}

function cacheFields(model: Model): string[] {
  const value = model.cache.find((item) => item.name === 'cache')?.value;
  if (
    !value ||
    typeof value !== 'object' ||
    Array.isArray(value) ||
    !Array.isArray(value.simple_fields) ||
    !value.simple_fields.length ||
    value.simple_fields.some((item) => typeof item !== 'string')
  )
    return fail(
      `${model.name}: cache_simple requires nonempty annotated simple_fields.`,
    );
  return value.simple_fields as string[];
}

function responseType(endpoint: Endpoint, models: Map<string, Model>): string {
  let response: string = endpoint.response;
  if (endpoint.response === 'FBR') {
    const model = models.get(endpoint.model);
    if (!model) return fail(`Missing model: ${endpoint.model}.`);
    const row = endpoint.route.endsWith('/cache_simple')
      ? `Pick<${model.name}, ${cacheFields(model).map(quoted).join(' | ')}>`
      : model.name;
    response = `FBR<${row}[]>`;
  } else if (endpoint.response === 'CBR') {
    if (endpoint.dto !== 'FilePresignedUrlDTO')
      return fail(`Unsupported custom response: ${endpoint.name}.`);
    response = 'CBR<AWSPresignedUrl>';
  }
  if (endpoint.params.length) response += ' | SBR';
  return response;
}

/** Render the approved service layout directly, without a formatter. */
export function renderDocumentationService(
  schema: Schema,
  prefix: string,
  endpoints: Endpoint[],
  documentationPath: string = '',
): string {
  if (!endpoints.length) return fail('Cannot render an empty controller.');
  if (documentationPath) documentationDirectory(documentationPath);
  const modulePath = (target: string): string => {
    const relative = path.posix.relative(
      path.posix.join('services', documentationPath),
      target,
    );
    return relative.startsWith('.') ? relative : './' + relative;
  };
  const models = new Map(schema.models.map((model) => [model.name, model]));
  const names = new Set<string>();
  const routes = new Set<string>();
  for (const endpoint of endpoints) {
    if (
      !/^[A-Za-z_$][\w$]*$/.test(endpoint.name) ||
      names.has(endpoint.name) ||
      routes.has(endpoint.method + ':' + endpoint.route)
    )
      fail(`Duplicate or invalid endpoint: ${endpoint.name}.`);
    names.add(endpoint.name);
    routes.add(endpoint.method + ':' + endpoint.route);
    const parameters = [...endpoint.route.matchAll(/:([A-Za-z_]\w*)/g)].map(
      (match) => match[1],
    );
    if (JSON.stringify(parameters) !== JSON.stringify(endpoint.params))
      fail(`${endpoint.name}: route parameters disagree with inventory.`);
    if (
      endpoint.params.some(
        (name) =>
          !/^[A-Za-z_]\w*$/.test(name) || ['data', 'dto'].includes(name),
      )
    )
      fail(`${endpoint.name}: unsupported parameter name.`);
    if (Boolean(endpoint.schema) !== Boolean(endpoint.dto))
      fail(`${endpoint.name}: inconsistent body declaration.`);
  }
  const helperImports = unique(
    endpoints.map((endpoint) => HELPERS[endpoint.method]),
  );
  const responseImports = RESPONSE_ORDER.filter((name) =>
    name === 'SBR'
      ? endpoints.some((endpoint) => endpoint.params.length)
      : name === 'AWSPresignedUrl'
        ? endpoints.some((endpoint) => endpoint.response === 'CBR')
        : endpoints.some((endpoint) => endpoint.response === name),
  );
  const baseDTOs = unique(
    endpoints.flatMap((endpoint) =>
      endpoint.dto && !endpoint.dto.startsWith('Schema.') ? [endpoint.dto] : [],
    ),
  );
  const modelImports = unique(
    endpoints
      .filter((endpoint) => endpoint.response === 'FBR')
      .map((endpoint) => endpoint.model),
  );
  const DTOs = unique(
    endpoints.flatMap((endpoint) =>
      endpoint.dto?.startsWith('Schema.') ? [endpoint.dto.slice(7)] : [],
    ),
  );
  const lines = [
    '// Imports',
    `import { ${helperImports.join(', ')} } from ${quoted(modulePath('core/apiCall'))};`,
  ];
  const imports = (items: string[], source: string): void => {
    if (!items.length) return;
    const inline = `import type { ${items.join(', ')} } from ${quoted(source)};`;
    if (inline.length <= 80) lines.push(inline);
    else
      lines.push(
        'import type {',
        ...items.map((item) => `  ${item},`),
        `} from ${quoted(source)};`,
      );
  };
  imports(responseImports, modulePath('core/BaseResponse'));
  imports(baseDTOs, modulePath('core/zod_utils/zod_base_schema'));
  imports(modelImports, modulePath('core_document/Models'));
  imports(DTOs, modulePath('core_document/ZodSchemas'));
  lines.push('', `const URL = ${quoted(prefix)};`, '', 'const ENDPOINTS = {');
  let current = '';
  for (const endpoint of endpoints) {
    if (current !== endpoint.model) {
      if (current) lines.push('');
      current = endpoint.model;
      lines.push(`  // ${current} APIs`);
    }
    const segments = endpoint.route
      .split(/(:[A-Za-z_]\w*)/g)
      .map((segment) =>
        segment.startsWith(':')
          ? '${encodeURIComponent(' + segment.slice(1) + ')}'
          : templateText(segment),
      );
    const url = '`' + '${URL}/' + segments.join('') + '`';
    const argumentsText = endpoint.params
      .map((name) => `${name}: string`)
      .join(', ');
    lines.push(
      `  ${endpoint.name}: ${endpoint.params.length ? `(${argumentsText}): string => ` : ''}${url},`,
    );
  }
  lines.push('};', '');
  current = '';
  for (const endpoint of endpoints) {
    if (current !== endpoint.model) {
      current = endpoint.model;
      lines.push(`// ${current} APIs`, '');
    }
    const dto = endpoint.dto?.replace(/^Schema\./, '');
    const argumentsText = [
      ...endpoint.params.map((name) => `${name}: string`),
      ...(dto ? [`data: ${dto}`] : []),
    ].join(', ');
    const response = responseType(endpoint, models);
    const url = `ENDPOINTS.${endpoint.name}${endpoint.params.length ? `(${endpoint.params.join(', ')})` : ''}`;
    lines.push(
      `export const ${endpoint.name} = async (${argumentsText}): Promise<${response}> => {`,
      `  return ${HELPERS[endpoint.method]}<${response}${dto ? `, ${dto}` : ''}>(${url}${dto ? ', data' : ''});`,
      '};',
      '',
    );
  }
  return lines.join('\n').trimEnd() + '\n';
}

// Validation-only declarations match the reviewed core/BaseResponse.ts and apiCall.ts.
// These strings never become output files.
const SDK_RESPONSES = `
export interface CUBR<T = unknown> { status: boolean; message: string; error: string; data: T; id: string; }
export interface PAGE_DATA { total_count: number; page_count: number; next_page: boolean; page_index: number; }
export interface FBR<T = unknown[]> { status: boolean; message: string; page_data: PAGE_DATA; data: T; error: string; summary_data?: unknown; }
export interface DBR { status: boolean; message: string; error: string; }
export interface SBR { status: boolean; message: string; }
export interface CBR<T = unknown> { status: boolean; message: string; error: string; data: T; }
export interface AWSPresignedUrl { presigned_url: string; file_url: string; file_key: string; }
`;
const SDK_TRANSPORT = `
export declare function apiPost<T, D>(url: string, data: D): Promise<T>;
export declare function apiPut<T, D>(url: string, data: D): Promise<T>;
export declare function apiDelete<T>(url: string): Promise<T>;
`;

function portableImports(
  ts: typeof TS,
  file: string,
  source: string,
  mappings: Record<string, string>,
): string {
  const parsed = parse(ts, file, source);
  const edits = parsed.statements
    .filter(ts.isImportDeclaration)
    .flatMap((item) => {
      if (!ts.isStringLiteral(item.moduleSpecifier)) return [];
      const replacement = mappings[item.moduleSpecifier.text];
      return replacement
        ? [
            {
              from: item.moduleSpecifier.getStart(parsed),
              to: item.moduleSpecifier.end,
              text: quoted(replacement),
            },
          ]
        : [];
    });
  for (const edit of edits.sort((a, b) => b.from - a.from))
    source = source.slice(0, edit.from) + edit.text + source.slice(edit.to);
  return source;
}

type ReadText = (file: string) => Promise<string>;
type LintInstance = {
  isPathIgnored(file: string): Promise<boolean>;
  calculateConfigForFile(
    file: string,
  ): Promise<{ rules?: Record<string, unknown> } | undefined>;
  lintText(
    source: string,
    options: { filePath: string; warnIgnored: boolean },
  ): Promise<
    {
      messages: {
        severity: number;
        line?: number;
        column?: number;
        message: string;
        ruleId?: string | null;
      }[];
    }[]
  >;
};

/** Check candidate services against real shared DTOs/models without writing an SDK. */
async function sourceGates(
  root: string,
  outputs: DocumentationOutput[],
  ts: typeof TS,
  tsconfig: string,
  eslintConfig: string | undefined,
  read: ReadText,
  servicesRoot: string,
): Promise<void> {
  const configSource = await read(tsconfig);
  const config = ts.parseConfigFileTextToJson(tsconfig, configSource);
  if (config.error)
    fail(ts.flattenDiagnosticMessageText(config.error.messageText, '\n'));
  const parsedConfig = ts.parseJsonConfigFileContent(
    config.config,
    ts.sys,
    path.dirname(tsconfig),
    undefined,
    tsconfig,
  );
  const configErrors = parsedConfig.errors.filter(
    (error) => error.code !== 18003,
  );
  if (configErrors.length)
    fail(
      configErrors
        .map((error) =>
          ts.flattenDiagnosticMessageText(error.messageText, '\n'),
        )
        .join('\n'),
    );
  // Mirror the final folder depth under src/services for imports and lint config.
  const virtualRoot = path.join(root, 'src');
  const serviceFile = (output: DocumentationOutput): string =>
    path.join(
      virtualRoot,
      'services',
      path.relative(servicesRoot, output.path),
    );
  const eslint = localModule<{
    ESLint: {
      new (options: Record<string, unknown>): LintInstance;
      version: string;
    };
  }>(root, 'eslint');
  if (Number(eslint.ESLint.version.split('.')[0]) < 9)
    throw new Error(
      'ESLint >=9 and a project flat configuration are required.',
    );
  if (eslintConfig) await read(eslintConfig);
  const lintOptions = {
    cwd: root,
    ...(eslintConfig ? { overrideConfigFile: eslintConfig } : {}),
  };
  const virtual = new Map<string, string>();
  const origins = new Map<string, string>();
  for (const output of outputs) {
    const file = serviceFile(output);
    virtual.set(file, output.source);
    origins.set(file, output.path);
  }
  const shared = [
    ['core_document/Models.ts', 'src/core_document/Models.ts'],
    ['core_document/EnumsDB.ts', 'src/core_document/EnumsDB.ts'],
    ['core_document/EnumsBase.ts', 'src/core_document/EnumsBase.ts'],
    ['core_document/ZodSchemas.ts', 'src/core_document/ZodSchemas.ts'],
    [
      'core/zod_utils/zod_schema_utils.ts',
      'src/core_global_utils/zod_utils/zod_schema_utils.ts',
    ],
    [
      'core/zod_utils/zod_data_utils.ts',
      'src/core_global_utils/zod_utils/zod_data_utils.ts',
    ],
    [
      'core/zod_utils/zod_base_schema.ts',
      'src/core_global_utils/zod_utils/zod_base_schema.ts',
    ],
  ];
  for (const [target, original] of shared) {
    const file = path.join(virtualRoot, target);
    const originalFile = path.join(root, original);
    const modulePath = (destination: string): string => {
      let relative = path
        .relative(path.dirname(file), path.join(virtualRoot, destination))
        .replace(/\\/g, '/');
      if (!relative.startsWith('.')) relative = './' + relative;
      return relative;
    };
    const mappings: Record<string, string> = {
      'src/core_document/EnumsDB': modulePath('core_document/EnumsDB'),
      'src/core_document/EnumsBase': modulePath('core_document/EnumsBase'),
      'src/core_global_utils/EnumsBase': modulePath('core_document/EnumsBase'),
      'src/core_global_utils/zod_utils/zod_base_schema': modulePath(
        'core/zod_utils/zod_base_schema',
      ),
      'src/core_global_utils/zod_utils/zod_schema_utils': modulePath(
        'core/zod_utils/zod_schema_utils',
      ),
      'src/core/zod_utils/zod_base_schema': modulePath(
        'core/zod_utils/zod_base_schema',
      ),
      'src/core/zod_utils/zod_schema_utils': modulePath(
        'core/zod_utils/zod_schema_utils',
      ),
    };
    virtual.set(
      file,
      portableImports(ts, originalFile, await read(originalFile), mappings),
    );
    origins.set(file, originalFile);
  }
  virtual.set(path.join(virtualRoot, 'core/BaseResponse.ts'), SDK_RESPONSES);
  virtual.set(path.join(virtualRoot, 'core/apiCall.ts'), SDK_TRANSPORT);
  const options: TS.CompilerOptions = {
    ...parsedConfig.options,
    strict: true,
    noEmit: true,
    incremental: false,
    composite: false,
    rootDir: undefined,
  };
  const host = ts.createCompilerHost(options);
  const originalRead = host.readFile.bind(host);
  const originalExists = host.fileExists.bind(host);
  const originalDirectory = host.directoryExists?.bind(host);
  host.readFile = (file) =>
    virtual.get(path.resolve(file)) ?? originalRead(file);
  host.fileExists = (file) =>
    virtual.has(path.resolve(file)) || originalExists(file);
  host.directoryExists = (directory) =>
    [...virtual.keys()].some((file) =>
      file.startsWith(path.resolve(directory) + path.sep),
    ) || Boolean(originalDirectory?.(directory));
  host.getSourceFile = (file, languageVersion) => {
    const source = host.readFile(file);
    return source === undefined
      ? undefined
      : ts.createSourceFile(file, source, languageVersion, true);
  };
  const program = ts.createProgram([...virtual.keys()], options, host);
  const diagnostics = ts.getPreEmitDiagnostics(program);
  if (diagnostics.length) {
    const messages = diagnostics.map((error) => {
      const position =
        error.file && error.start !== undefined
          ? error.file.getLineAndCharacterOfPosition(error.start)
          : undefined;
      const name = error.file
        ? path.relative(
            root,
            origins.get(path.resolve(error.file.fileName)) ??
              error.file.fileName,
          )
        : 'TypeScript';
      return `${name}${position ? `:${position.line + 1}:${position.character + 1}` : ''} ${ts.flattenDiagnosticMessageText(error.messageText, '\n')}`;
    });
    fail('SDK TypeScript gate failed:\n' + messages.join('\n'));
  }
  const lint = new eslint.ESLint({
    ...lintOptions,
    overrideConfig: [
      {
        files: ['**/*.ts'],
        // SDK files are copied to the documentation repo in the locked layout.
        rules: { 'prettier/prettier': 'off' },
        languageOptions: {
          parserOptions: {
            programs: [program],
            project: false,
            projectService: false,
          },
        },
      },
    ],
  });
  const issues: string[] = [];
  for (const output of outputs) {
    const file = serviceFile(output);
    if (
      (await lint.isPathIgnored(file)) ||
      !(await lint.calculateConfigForFile(file))
    )
      throw new Error(
        `ESLint does not cover ${path.relative(root, file)}. Configure its TypeScript rules before generating.`,
      );
    for (const result of await lint.lintText(output.source, {
      filePath: file,
      warnIgnored: true,
    })) {
      for (const message of result.messages) {
        const text = `${path.relative(root, file)}:${message.line ?? 0}:${message.column ?? 0} ${message.message} (${message.ruleId ?? 'parser'})`;
        if (message.severity === 2) issues.push(text);
        else console.warn(text);
      }
    }
  }
  if (issues.length) fail('SDK ESLint gate failed:\n' + issues.join('\n'));
}

async function readExisting(file: string): Promise<string | undefined> {
  try {
    return await fs.readFile(file, 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
    throw error;
  }
}

async function checkOutputPaths(
  root: string,
  outputs: DocumentationOutput[],
): Promise<void> {
  const seen = new Set<string>();
  for (const output of outputs) {
    const relative = path.relative(root, output.path);
    if (
      !relative ||
      relative.startsWith('..' + path.sep) ||
      path.isAbsolute(relative)
    )
      fail('Output must remain inside the project.');
    if (seen.has(output.path.toLowerCase()))
      fail(`Duplicate output: ${output.path}.`);
    seen.add(output.path.toLowerCase());
    for (
      let current = output.path;
      current !== root;
      current = path.dirname(current)
    ) {
      try {
        const info = await fs.lstat(current);
        if (info.isSymbolicLink())
          fail(`Symlink output path is forbidden: ${current}.`);
        if (current === output.path ? !info.isFile() : !info.isDirectory())
          fail(`Invalid output path: ${current}.`);
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
      }
    }
  }
}

/** Stages the complete batch and restores previous files if installation fails. */
export async function installDocumentationBatch(
  outputs: DocumentationOutput[],
  snapshots: Map<string, string | undefined>,
  force: boolean,
): Promise<void> {
  const staged: {
    output: DocumentationOutput;
    temp: string;
    backup: string;
    installed: boolean;
    backed: boolean;
  }[] = [];
  try {
    for (const output of outputs) {
      await fs.mkdir(path.dirname(output.path), { recursive: true });
      const suffix = randomUUID();
      const entry = {
        output,
        temp: output.path + '.' + suffix + '.tmp',
        backup: output.path + '.' + suffix + '.bak',
        installed: false,
        backed: false,
      };
      staged.push(entry);
      await fs.writeFile(entry.temp, output.source, {
        encoding: 'utf8',
        flag: 'wx',
      });
    }
    for (const item of staged)
      if (
        (await readExisting(item.output.path)) !==
        snapshots.get(item.output.path)
      )
        fail(
          `Output changed during validation: ${item.output.path}. Run again.`,
        );
    for (const item of staged) {
      if (snapshots.get(item.output.path) !== undefined) {
        if (!force) fail('Existing output requires --force.');
        await fs.rename(item.output.path, item.backup);
        item.backed = true;
      }
      await fs.link(item.temp, item.output.path);
      item.installed = true;
    }
  } catch (error) {
    const failures: string[] = [];
    for (const item of staged.slice().reverse()) {
      try {
        if (item.installed) await fs.unlink(item.output.path);
        if (item.backed) await fs.rename(item.backup, item.output.path);
      } catch (rollbackError) {
        failures.push(`${item.output.path}: ${String(rollbackError)}`);
      }
    }
    if (failures.length)
      throw new Error(
        `Installation failed: ${String(error)}. Recovery backups retained:\n${failures.join('\n')}`,
      );
    throw error;
  } finally {
    for (const item of staged)
      await fs.unlink(item.temp).catch((error) => {
        if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
      });
  }
  for (const item of staged) if (item.backed) await fs.unlink(item.backup);
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  if (args.includes('--help') || args.includes('-h')) {
    console.log(
      'Usage: npx --prefix prisma_scripts tsx prisma_scripts/generate_documentation.ts [--force | --check] [--out generated_documentation/services] [--schema prisma/schema.prisma] [--groups prisma_scripts/codegen_groups.config.ts] [--tsconfig tsconfig.json] [--eslint-config eslint.config.mjs]',
    );
    return;
  }
  const options = new Map<string, string | boolean>();
  for (let index = 0; index < args.length; index++) {
    const key = args[index];
    if (
      ![
        '--force',
        '--check',
        '--out',
        '--schema',
        '--groups',
        '--tsconfig',
        '--eslint-config',
      ].includes(key) ||
      options.has(key)
    )
      throw new Error(`Unknown or repeated option ${key}.`);
    if (key === '--force' || key === '--check') options.set(key, true);
    else {
      const value = args[++index];
      if (!value || value.startsWith('--'))
        throw new Error(`Missing value for ${key}.`);
      options.set(key, value);
    }
  }
  if (options.has('--force') && options.has('--check'))
    throw new Error('--force and --check cannot be combined.');
  const root = process.cwd();
  const schemaPath = path.resolve(
    String(options.get('--schema') ?? 'prisma/schema.prisma'),
  );
  const groupsPath = path.resolve(
    String(
      options.get('--groups') ?? 'prisma_scripts/codegen_groups.config.ts',
    ),
  );
  const out = path.resolve(String(options.get('--out') ?? DEFAULT_OUT));
  const sources = new Map<string, string>();
  const read: ReadText = async (file) => {
    const source = await fs.readFile(file, 'utf8');
    sources.set(file, source);
    return source;
  };
  const source = await read(schemaPath);
  await read(groupsPath);
  const groups = await loadCodegenGroups(groupsPath);
  const { schema, diagnostics } = validateSource(source, groups);
  const prisma = await runPrismaGate(source, schema, schemaPath);
  const report = buildReport(schema, diagnostics, schemaPath, prisma, true);
  console.log(renderConsole(report));
  if (report.status !== 'passed') {
    process.exitCode = report.status === 'failed' ? 1 : 2;
    return;
  }
  const settings = groups as GroupSettings;
  const configs = buildCodegenConfigs(schema, settings).codegenConfigs;
  const configFile = path.join(root, 'prisma_scripts/codegen_configs.ts');
  if ((await read(configFile)) !== renderCodegenConfigs(schema, settings))
    fail(
      'prisma_scripts/codegen_configs.ts is stale. Run generate_codegen_configs --force first.',
    );
  const ts = localModule<typeof TS>(root, 'typescript');
  const inventory = buildEndpointInventory(schema, settings, ts);
  const outputs: DocumentationOutput[] = [];
  for (const [key, group] of Object.entries(configs)) {
    const endpoints = inventory[key];
    if (!endpoints?.length) {
      console.log(`Skipped empty group: ${key}`);
      continue;
    }
    const basename = snake(group.file_name);
    const controller = path.resolve(
      root,
      group.code_path,
      basename + '.controller.ts',
    );
    const prefix = verifyDocumentationController(
      ts,
      await read(controller),
      controller,
      group.file_name + 'Controller',
      endpoints,
    );
    outputs.push({
      path: path.join(
        out,
        documentationDirectory(group.documentation_path),
        basename + '_service.ts',
      ),
      source: renderDocumentationService(
        schema,
        prefix,
        endpoints,
        group.documentation_path,
      ),
      controller,
      endpoint_count: endpoints.length,
    });
  }
  if (!outputs.length) {
    console.log('No controller groups to document.');
    return;
  }
  await checkOutputPaths(root, outputs);
  const snapshots = new Map(
    await Promise.all(
      outputs.map(
        async (output) =>
          [output.path, await readExisting(output.path)] as const,
      ),
    ),
  );
  await sourceGates(
    root,
    outputs,
    ts,
    path.resolve(String(options.get('--tsconfig') ?? 'tsconfig.json')),
    options.has('--eslint-config')
      ? path.resolve(String(options.get('--eslint-config')))
      : undefined,
    read,
    out,
  );
  for (const [file, snapshot] of sources)
    if ((await fs.readFile(file, 'utf8')) !== snapshot)
      fail(`Source changed during validation: ${file}. Run again.`);
  const changed = outputs.filter(
    (output) => snapshots.get(output.path) !== output.source,
  );
  console.log(
    `All documentation gates passed: ${outputs.length} controllers, ${outputs.reduce((total, output) => total + output.endpoint_count, 0)} endpoints.`,
  );
  if (options.has('--check')) {
    for (const output of changed)
      console.error(`Missing or stale: ${path.relative(root, output.path)}`);
    process.exitCode = changed.length ? 1 : 0;
    return;
  }
  if (!changed.length) {
    console.log('All SDK services are unchanged.');
    return;
  }
  if (
    !options.has('--force') &&
    changed.some((output) => snapshots.get(output.path) !== undefined)
  ) {
    console.log('Skipped the entire batch: existing output requires --force.');
    return;
  }
  await installDocumentationBatch(changed, snapshots, options.has('--force'));
  for (const output of changed)
    console.log(
      `Generated ${output.endpoint_count} endpoints: ${path.relative(root, output.path)}`,
    );
}

if (
  process.argv[1] &&
  ['generate_documentation.ts', 'generate_documentation.js'].includes(
    path.basename(process.argv[1]),
  )
) {
  main().catch((error: unknown) => {
    const failed = error instanceof DocumentationValidationError;
    console.error(
      `${failed ? 'GENERATION FAILED' : 'GENERATION INCOMPLETE'}: ${error instanceof Error ? error.message : String(error)}`,
    );
    process.exitCode = failed ? 1 : 2;
  });
}
