export const SUPPORTED_LANGUAGES = [
  { id: 'javascript', label: 'JavaScript', short: 'JS', color: '#facc15', tabSize: 2, extensions: ['js', 'jsx', 'mjs', 'cjs'] },
  { id: 'typescript', label: 'TypeScript', short: 'TS', color: '#38bdf8', tabSize: 2, extensions: ['ts', 'tsx'] },
  { id: 'python', label: 'Python', short: 'PY', color: '#34d399', tabSize: 4, extensions: ['py'] },
  { id: 'java', label: 'Java', short: 'JV', color: '#fb923c', tabSize: 4, extensions: ['java'] },
  { id: 'cpp', label: 'C++', short: 'C++', color: '#a78bfa', tabSize: 4, extensions: ['cpp', 'cc', 'cxx', 'c', 'h', 'hpp'] },
  { id: 'html', label: 'HTML', short: 'HTM', color: '#f87171', tabSize: 2, extensions: ['html', 'htm'] },
  { id: 'css', label: 'CSS', short: 'CSS', color: '#60a5fa', tabSize: 2, extensions: ['css'] },
  { id: 'json', label: 'JSON', short: '{ }', color: '#fde047', tabSize: 2, extensions: ['json'] }
];

const EXTENSION_MAP = SUPPORTED_LANGUAGES.reduce((acc, lang) => {
  lang.extensions.forEach((ext) => {
    acc[ext] = lang.id;
  });
  return acc;
}, {});

export const detectLanguageFromName = (filename = '') => {
  const parts = String(filename).split('.');
  if (parts.length < 2) return 'plaintext';
  const ext = parts.pop().toLowerCase();
  return EXTENSION_MAP[ext] || 'plaintext';
};

export const getLanguageMeta = (languageId = 'plaintext') => {
  return (
    SUPPORTED_LANGUAGES.find((lang) => lang.id === languageId) || {
      id: 'plaintext',
      label: 'Plain Text',
      short: 'TXT',
      color: '#94a3b8',
      tabSize: 2,
      extensions: []
    }
  );
};

export const getStarterContentForFile = (filename = '') => {
  const lang = detectLanguageFromName(filename);
  switch (lang) {
    case 'javascript':
      return `// ${filename}\nconsole.log('Hello from DevSync!');\n`;
    case 'typescript':
      return `// ${filename}\nexport interface Message {\n  text: string;\n}\n\nexport const message: Message = { text: 'Hello from DevSync!' };\n`;
    case 'python':
      return `# ${filename}\ndef main():\n    print("Hello from DevSync!")\n\n\nif __name__ == "__main__":\n    main()\n`;
    case 'java': {
      const className = filename.replace(/\.java$/i, '').replace(/[^A-Za-z0-9_]/g, '') || 'Main';
      return `// ${filename}\npublic class ${className} {\n    public static void main(String[] args) {\n        System.out.println("Hello from DevSync!");\n    }\n}\n`;
    }
    case 'cpp':
      return `// ${filename}\n#include <iostream>\n\nint main() {\n    std::cout << "Hello from DevSync!" << std::endl;\n    return 0;\n}\n`;
    case 'html':
      return `<!DOCTYPE html>\n<html lang="en">\n  <head>\n    <meta charset="UTF-8" />\n    <title>DevSync Page</title>\n  </head>\n  <body>\n    <h1>Hello from DevSync!</h1>\n  </body>\n</html>\n`;
    case 'css':
      return `/* ${filename} */\nbody {\n  margin: 0;\n  font-family: system-ui, sans-serif;\n}\n`;
    case 'json':
      return `{\n  "name": "devsync-file"\n}\n`;
    default:
      return '';
  }
};

export const createOfflineStarterNodes = (projectId = 'sandbox') => {
  const now = new Date().toISOString();
  const base = [
    { name: 'src', path: 'src', type: 'folder', parentPath: '' },
    { name: 'examples', path: 'examples', type: 'folder', parentPath: '' },
    {
      name: 'index.html',
      path: 'index.html',
      type: 'file',
      parentPath: '',
      language: 'html',
      content: `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>DevSync Workspace</title>
    <link rel="stylesheet" href="styles.css" />
  </head>
  <body>
    <main class="card">
      <h1>Welcome to DevSync Studio</h1>
      <p>Edit this file collaboratively in real time.</p>
      <button id="greet-btn">Run Demo</button>
    </main>
    <script src="src/app.js"></script>
  </body>
</html>
`
    },
    {
      name: 'styles.css',
      path: 'styles.css',
      type: 'file',
      parentPath: '',
      language: 'css',
      content: `:root {
  --surface: #141926;
  --accent: #7c3aed;
  --accent-2: #06b6d4;
  --text: #f8fafc;
}

body {
  margin: 0;
  min-height: 100vh;
  display: grid;
  place-items: center;
  background: radial-gradient(circle at top, #1e293b, var(--surface));
  color: var(--text);
  font-family: system-ui, sans-serif;
}

.card {
  padding: 2rem;
  border-radius: 16px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: rgba(15, 23, 42, 0.72);
  backdrop-filter: blur(12px);
}
`
    },
    {
      name: 'package.json',
      path: 'package.json',
      type: 'file',
      parentPath: '',
      language: 'json',
      content: `{
  "name": "devsync-workspace",
  "version": "1.0.0",
  "private": true,
  "scripts": {
    "dev": "vite",
    "build": "vite build"
  },
  "keywords": ["devsync", "collaboration", "monaco"]
}
`
    },
    {
      name: 'app.js',
      path: 'src/app.js',
      type: 'file',
      parentPath: 'src',
      language: 'javascript',
      content: `// DevSync Collaborative JavaScript Entry
const collaborators = ['Alex', 'Sarah', 'Marcus'];

function broadcastStatus(team) {
  return team.map((member, index) => ({
    id: index + 1,
    name: member,
    status: 'online'
  }));
}

const activeTeam = broadcastStatus(collaborators);
console.log('Active collaborators:', activeTeam);
`
    },
    {
      name: 'types.ts',
      path: 'src/types.ts',
      type: 'file',
      parentPath: 'src',
      language: 'typescript',
      content: `// Shared TypeScript interfaces for your DevSync project
export interface Collaborator {
  id: string;
  name: string;
  role: 'owner' | 'editor' | 'viewer';
  activeFile?: string;
}

export function formatCollaboratorBadge(user: Collaborator): string {
  const fileInfo = user.activeFile ? \` editing \${user.activeFile}\` : ' idle';
  return \`\${user.name} (\${user.role}) —\${fileInfo}\`;
}
`
    },
    {
      name: 'two_sum.py',
      path: 'examples/two_sum.py',
      type: 'file',
      parentPath: 'examples',
      language: 'python',
      content: `# Python starter snippet
def two_sum(nums, target):
    seen = {}
    for index, value in enumerate(nums):
        complement = target - value
        if complement in seen:
            return [seen[complement], index]
        seen[value] = index
    return []


if __name__ == "__main__":
    print(two_sum([2, 7, 11, 15], 9))
`
    },
    {
      name: 'Main.java',
      path: 'examples/Main.java',
      type: 'file',
      parentPath: 'examples',
      language: 'java',
      content: `// Java starter snippet
import java.util.List;

public class Main {
    public static void main(String[] args) {
        List<String> languages = List.of("JavaScript", "TypeScript", "Python", "Java", "C++");
        for (String lang : languages) {
            System.out.println("DevSync supports: " + lang);
        }
    }
}
`
    },
    {
      name: 'fibonacci.cpp',
      path: 'examples/fibonacci.cpp',
      type: 'file',
      parentPath: 'examples',
      language: 'cpp',
      content: `// C++ starter snippet
#include <iostream>
#include <vector>

int main() {
    std::vector<int> fib = {0, 1};
    for (int i = 2; i < 10; ++i) {
        fib.push_back(fib[i - 1] + fib[i - 2]);
    }

    for (int n : fib) {
        std::cout << n << " ";
    }
    std::cout << std::endl;
    return 0;
}
`
    }
  ];

  return base.map((item) => ({
    id: `${projectId}:${item.path}`,
    projectId,
    content: '',
    language: item.type === 'folder' ? 'plaintext' : item.language,
    updatedBy: 'DevSync Template',
    createdAt: now,
    updatedAt: now,
    ...item
  }));
};

// Smart brace-based formatter for Java and C++
const formatBraceLanguage = (source, indentSize = 4) => {
  const indentUnit = ' '.repeat(indentSize);
  const lines = source.replace(/\r\n/g, '\n').split('\n');
  let depth = 0;
  let inBlockComment = false;

  const formatted = lines.map((rawLine) => {
    const trimmed = rawLine.trim();
    if (!trimmed) return '';

    if (inBlockComment) {
      if (trimmed.includes('*/')) inBlockComment = false;
      return `${indentUnit.repeat(depth)} ${trimmed}`.trimEnd();
    }

    if (trimmed.startsWith('/*') && !trimmed.includes('*/')) {
      inBlockComment = true;
      return `${indentUnit.repeat(depth)}${trimmed}`;
    }

    if (trimmed.startsWith('#') || trimmed.startsWith('//')) {
      return `${indentUnit.repeat(depth)}${trimmed}`;
    }

    const startsWithClosing = /^[}\])]/.test(trimmed);
    const isCaseLabel = /^(case\s+.+:|default:|public:|private:|protected:)$/.test(trimmed);
    const currentDepth = startsWithClosing
      ? Math.max(depth - 1, 0)
      : isCaseLabel
        ? Math.max(depth - 1, 0)
        : depth;

    const resultLine = `${indentUnit.repeat(currentDepth)}${trimmed}`;

    // Strip string literals and line comments before counting braces
    const stripped = trimmed
      .replace(/\/\/.*$/, '')
      .replace(/"(?:\\.|[^"\\])*"/g, '')
      .replace(/'(?:\\.|[^'\\])*'/g, '');

    const opens = (stripped.match(/\{/g) || []).length;
    const closes = (stripped.match(/\}/g) || []).length;
    depth = Math.max(depth + opens - closes, 0);

    return resultLine;
  });

  return `${formatted.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd()}\n`;
};

// Smart indentation formatter for Python
const formatPython = (source, indentSize = 4) => {
  const indentUnit = ' '.repeat(indentSize);
  const lines = source.replace(/\r\n/g, '\n').split('\n');
  let depth = 0;

  const formatted = lines.map((rawLine) => {
    const trimmed = rawLine.trim();
    if (!trimmed) return '';

    const normalized = trimmed.replace(/\t/g, indentUnit);
    if (/^(elif\b|else:|except\b|finally:)/.test(normalized)) {
      depth = Math.max(depth - 1, 0);
    } else if (/^(return\b|break\b|continue\b|pass\b|raise\b)/.test(normalized)) {
      const line = `${indentUnit.repeat(depth)}${normalized}`;
      depth = Math.max(depth - 1, 0);
      return line;
    }

    const currentLine = `${indentUnit.repeat(depth)}${normalized}`;
    const codeOnly = normalized.replace(/#.*$/, '').trimEnd();
    if (codeOnly.endsWith(':')) {
      depth += 1;
    }
    return currentLine;
  });

  return `${formatted.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd()}\n`;
};

let customFeaturesRegistered = false;

export const registerDevSyncMonacoFeatures = (monaco) => {
  if (!monaco || customFeaturesRegistered) return;
  customFeaturesRegistered = true;

  // Custom themes tailored to DevSync dark/light palettes
  monaco.editor.defineTheme('devsync-dark', {
    base: 'vs-dark',
    inherit: true,
    rules: [
      { token: 'comment', foreground: '64748b', fontStyle: 'italic' },
      { token: 'keyword', foreground: 'a78bfa', fontStyle: 'bold' },
      { token: 'string', foreground: '34d399' },
      { token: 'number', foreground: 'fbbf24' },
      { token: 'type', foreground: '38bdf8' },
      { token: 'function', foreground: '60a5fa' }
    ],
    colors: {
      'editor.background': '#0f1420',
      'editor.foreground': '#f1f5f9',
      'editorLineNumber.foreground': '#475569',
      'editorLineNumber.activeForeground': '#c4b5fd',
      'editor.lineHighlightBackground': '#1e293b66',
      'editor.selectionBackground': '#7c3aed44',
      'editor.inactiveSelectionBackground': '#7c3aed22',
      'editorCursor.foreground': '#22d3ee',
      'editorWidget.background': '#131926',
      'editorWidget.border': '#252f44',
      'editorSuggestWidget.background': '#131926',
      'editorSuggestWidget.border': '#252f44',
      'editorSuggestWidget.selectedBackground': '#7c3aed44',
      'editorIndentGuide.background1': '#1e293b',
      'editorIndentGuide.activeBackground1': '#4c1d95',
      'scrollbarSlider.background': '#33415588',
      'scrollbarSlider.hoverBackground': '#475569aa'
    }
  });

  monaco.editor.defineTheme('devsync-light', {
    base: 'vs',
    inherit: true,
    rules: [
      { token: 'comment', foreground: '64748b', fontStyle: 'italic' },
      { token: 'keyword', foreground: '6d28d9', fontStyle: 'bold' },
      { token: 'string', foreground: '059669' },
      { token: 'number', foreground: 'd97706' },
      { token: 'type', foreground: '0284c7' }
    ],
    colors: {
      'editor.background': '#f8fafc',
      'editor.foreground': '#0f172a',
      'editorLineNumber.foreground': '#94a3b8',
      'editorLineNumber.activeForeground': '#6d28d9',
      'editor.lineHighlightBackground': '#e2e8f055',
      'editor.selectionBackground': '#7c3aed28',
      'editorCursor.foreground': '#0891b2',
      'editorWidget.background': '#ffffff',
      'editorWidget.border': '#cbd5e1',
      'editorSuggestWidget.background': '#ffffff',
      'editorSuggestWidget.border': '#cbd5e1',
      'editorSuggestWidget.selectedBackground': '#7c3aed1f',
      'editorIndentGuide.background1': '#e2e8f0',
      'editorIndentGuide.activeBackground1': '#a78bfa'
    }
  });

  // Improve TypeScript & JavaScript IntelliSense defaults
  if (monaco.languages.typescript) {
    const tsDefaults = monaco.languages.typescript.typescriptDefaults;
    const jsDefaults = monaco.languages.typescript.javascriptDefaults;

    tsDefaults.setCompilerOptions({
      target: monaco.languages.typescript.ScriptTarget.ES2022,
      allowNonTsExtensions: true,
      moduleResolution: monaco.languages.typescript.ModuleResolutionKind.NodeJs,
      module: monaco.languages.typescript.ModuleKind.ESNext,
      jsx: monaco.languages.typescript.JsxEmit.ReactJSX,
      noEmit: true,
      esModuleInterop: true,
      strict: false
    });

    jsDefaults.setCompilerOptions({
      target: monaco.languages.typescript.ScriptTarget.ES2022,
      allowNonTsExtensions: true,
      allowJs: true,
      checkJs: false,
      jsx: monaco.languages.typescript.JsxEmit.ReactJSX
    });

    tsDefaults.setDiagnosticsOptions({ noSemanticValidation: false, noSyntaxValidation: false });
    jsDefaults.setDiagnosticsOptions({ noSemanticValidation: true, noSyntaxValidation: false });
  }

  // Register JSON validation defaults
  if (monaco.languages.json?.jsonDefaults) {
    monaco.languages.json.jsonDefaults.setDiagnosticsOptions({
      validate: true,
      allowComments: false,
      enableSchemaRequest: false
    });
  }

  // Rich autocomplete + snippets for Python, Java, C++
  const completionSets = {
    python: {
      keywords: [
        'def', 'class', 'return', 'import', 'from', 'as', 'if', 'elif', 'else',
        'for', 'while', 'break', 'continue', 'pass', 'try', 'except', 'finally',
        'with', 'yield', 'lambda', 'async', 'await', 'None', 'True', 'False',
        'print', 'len', 'range', 'enumerate', 'zip', 'map', 'filter', 'dict', 'list', 'set', 'tuple'
      ],
      snippets: [
        { label: 'def', insertText: 'def ${1:function_name}(${2:args}):\n    ${3:pass}', detail: 'Function definition' },
        { label: 'class', insertText: 'class ${1:ClassName}:\n    def __init__(self, ${2:args}):\n        ${3:pass}', detail: 'Class definition' },
        { label: 'ifmain', insertText: 'if __name__ == "__main__":\n    ${1:main()}', detail: 'Main guard' },
        { label: 'forrange', insertText: 'for ${1:i} in range(${2:n}):\n    ${3:pass}', detail: 'For range loop' },
        { label: 'tryexcept', insertText: 'try:\n    ${1:pass}\nexcept ${2:Exception} as e:\n    ${3:print(e)}', detail: 'Try/except block' }
      ]
    },
    java: {
      keywords: [
        'public', 'private', 'protected', 'static', 'final', 'class', 'interface',
        'extends', 'implements', 'void', 'int', 'double', 'boolean', 'char', 'String',
        'return', 'new', 'this', 'super', 'if', 'else', 'switch', 'case', 'for', 'while',
        'try', 'catch', 'finally', 'throw', 'throws', 'import', 'package',
        'List', 'ArrayList', 'Map', 'HashMap', 'Set', 'HashSet', 'System'
      ],
      snippets: [
        { label: 'main', insertText: 'public static void main(String[] args) {\n    ${1:System.out.println("Hello");}\n}', detail: 'Main method' },
        { label: 'sout', insertText: 'System.out.println(${1:value});', detail: 'Print line' },
        { label: 'class', insertText: 'public class ${1:ClassName} {\n    ${2}\n}', detail: 'Public class' },
        { label: 'fori', insertText: 'for (int ${1:i} = 0; ${1:i} < ${2:n}; ${1:i}++) {\n    ${3}\n}', detail: 'For loop' },
        { label: 'trycatch', insertText: 'try {\n    ${1}\n} catch (${2:Exception} e) {\n    e.printStackTrace();\n}', detail: 'Try/catch block' }
      ]
    },
    cpp: {
      keywords: [
        'include', 'using', 'namespace', 'std', 'int', 'long', 'double', 'float',
        'char', 'bool', 'void', 'auto', 'const', 'constexpr', 'struct', 'class',
        'public', 'private', 'protected', 'virtual', 'override', 'template', 'typename',
        'return', 'if', 'else', 'for', 'while', 'switch', 'case', 'break', 'continue',
        'vector', 'string', 'map', 'unordered_map', 'set', 'cout', 'cin', 'endl', 'nullptr'
      ],
      snippets: [
        { label: 'main', insertText: 'int main() {\n    ${1:std::cout << "Hello" << std::endl;}\n    return 0;\n}', detail: 'Main function' },
        { label: 'include', insertText: '#include <${1:iostream}>', detail: 'Include header' },
        { label: 'cout', insertText: 'std::cout << ${1:value} << std::endl;', detail: 'Print to stdout' },
        { label: 'fori', insertText: 'for (int ${1:i} = 0; ${1:i} < ${2:n}; ++${1:i}) {\n    ${3}\n}', detail: 'For loop' },
        { label: 'class', insertText: 'class ${1:ClassName} {\npublic:\n    ${2}\n};', detail: 'Class declaration' }
      ]
    }
  };

  Object.entries(completionSets).forEach(([language, { keywords, snippets }]) => {
    monaco.languages.registerCompletionItemProvider(language, {
      provideCompletionItems: (model, position) => {
        const word = model.getWordUntilPosition(position);
        const range = {
          startLineNumber: position.lineNumber,
          endLineNumber: position.lineNumber,
          startColumn: word.startColumn,
          endColumn: word.endColumn
        };

        const keywordItems = keywords.map((kw) => ({
          label: kw,
          kind: monaco.languages.CompletionItemKind.Keyword,
          insertText: kw,
          range
        }));

        const snippetItems = snippets.map((snip) => ({
          label: snip.label,
          kind: monaco.languages.CompletionItemKind.Snippet,
          insertText: snip.insertText,
          insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
          detail: snip.detail,
          range
        }));

        return { suggestions: [...snippetItems, ...keywordItems] };
      }
    });
  });

  // Register smart document formatting providers for Python, Java, C++
  monaco.languages.registerDocumentFormattingEditProvider('python', {
    provideDocumentFormattingEdits: (model, options) => {
      const formatted = formatPython(model.getValue(), options.tabSize || 4);
      return [{ range: model.getFullModelRange(), text: formatted }];
    }
  });

  ['java', 'cpp'].forEach((lang) => {
    monaco.languages.registerDocumentFormattingEditProvider(lang, {
      provideDocumentFormattingEdits: (model, options) => {
        const formatted = formatBraceLanguage(model.getValue(), options.tabSize || 4);
        return [{ range: model.getFullModelRange(), text: formatted }];
      }
    });
  });
};
