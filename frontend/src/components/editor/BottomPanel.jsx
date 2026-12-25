import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Terminal,
  Play,
  AlertCircle,
  CheckCircle2,
  FileText,
  ChevronUp,
  ChevronDown,
  Copy,
  X,
  RotateCcw,
  StopCircle,
  RefreshCw
} from 'lucide-react';

const PANEL_TABS = [
  { id: 'terminal', label: 'Terminal', icon: Terminal },
  { id: 'output', label: 'Output', icon: FileText },
  { id: 'problems', label: 'Problems', icon: AlertCircle },
  { id: 'tests', label: 'Test Results', icon: CheckCircle2 }
];

const BottomPanel = ({ open, onClose, activeFile, onTogglePanel, isMobile = false }) => {
  const [activeTab, setActiveTab] = useState('terminal');
  const [terminalLines, setTerminalLines] = useState([
    { id: '1', text: 'DevSync Terminal — ready', type: 'system', ts: Date.now() },
    { id: '2', text: '$ ', type: 'prompt', ts: Date.now() }
  ]);
  const [terminalInput, setTerminalInput] = useState('');
  const [outputLines, setOutputLines] = useState([
    { id: '1', text: '[Output] Build system initialized', type: 'info', ts: Date.now() }
  ]);
  const [problems, setProblems] = useState([
    { id: '1', file: 'src/app.js', line: 12, col: 5, message: 'Unused variable: collaborators', severity: 'warning' },
    { id: '2', file: 'styles.css', line: 3, col: 1, message: 'Unknown property: backdrop-filter', severity: 'info' }
  ]);
  const [testResults, setTestResults] = useState([
    { id: '1', name: 'two_sum should find indices', status: 'passed', file: 'examples/two_sum.py' },
    { id: '2', name: 'app.js should broadcast status', status: 'passed', file: 'src/app.js' },
    { id: '3', name: 'styles.css should compile', status: 'passed', file: 'styles.css' }
  ]);
  const [isRunning, setIsRunning] = useState(false);
  const terminalEndRef = useRef(null);
  const outputEndRef = useRef(null);

  const addTerminalLine = (text, type = 'output') => {
    const id = Date.now().toString() + Math.random().toString(36).slice(2, 5);
    setTerminalLines((prev) => [...prev, { id, text, type, ts: Date.now() }]);
  };

  const addOutputLine = (text, type = 'info') => {
    const id = Date.now().toString() + Math.random().toString(36).slice(2, 5);
    setOutputLines((prev) => [...prev, { id, text, type, ts: Date.now() }]);
  };

  const runCommand = (cmd) => {
    const clean = cmd.trim();
    if (!clean) return;
    addTerminalLine(`$ ${clean}`, 'input');

    // Simulate command execution
    setTimeout(() => {
      if (clean === 'clear') {
        setTerminalLines([
          { id: '1', text: 'DevSync Terminal — cleared', type: 'system', ts: Date.now() },
          { id: '2', text: '$ ', type: 'prompt', ts: Date.now() }
        ]);
      } else if (clean.startsWith('cd ')) {
        addTerminalLine(`Changed directory to ${clean.slice(3)}`, 'system');
      } else if (clean === 'npm install' || clean === 'npm i') {
        addTerminalLine('added 1 package, and audited 2 packages in 0.5s', 'output');
        addTerminalLine('found 0 vulnerabilities', 'output');
      } else if (clean === 'npm start' || clean === 'npm run dev') {
        setIsRunning(true);
        addTerminalLine('> devsync@1.0.0 dev', 'output');
        addTerminalLine('> vite', 'output');
        addTerminalLine('  Vite v5.0.0  ready in 320 ms', 'output');
        addTerminalLine('  Local: http://localhost:5173/', 'output');
        addTerminalLine('  Network: use --host to expose', 'output');
        addOutputLine('Build started', 'info');
        setTimeout(() => {
          addOutputLine('Build completed in 1.2s', 'success');
          addTerminalLine('Server ready — press Ctrl+C to stop', 'system');
          setIsRunning(false);
        }, 800);
      } else if (clean === 'ctrl+c' || clean === 'C-c') {
        setIsRunning(false);
        addTerminalLine('^C', 'output');
        addTerminalLine('Server stopped', 'system');
      } else if (clean === 'ls') {
        addTerminalLine('examples/  src/  index.html  styles.css  package.json', 'output');
      } else if (clean === 'npm test' || clean === 'npm t') {
        addTerminalLine('> devsync@1.0.0 test', 'output');
        addTerminalLine('> vitest run', 'output');
        setTimeout(() => {
          setTestResults([
            { id: '1', name: 'two_sum should find indices', status: 'passed', file: 'examples/two_sum.py' },
            { id: '2', name: 'app.js should broadcast status', status: 'passed', file: 'src/app.js' },
            { id: '3', name: 'styles.css should compile', status: 'passed', file: 'styles.css' }
          ]);
          addTerminalLine('Test Suites: 3 passed, 3 total', 'output');
          addTerminalLine('Tests:       3 passed, 3 total', 'output');
          addTerminalLine('Time:        1.1s', 'output');
        }, 700);
      } else if (clean === 'help') {
        addTerminalLine('Available commands: ls, cd, clear, npm install, npm start, npm test, help, exit', 'system');
      } else {
        addTerminalLine(`Command not found: ${clean}. Type 'help' for available commands.`, 'error');
      }
      addTerminalLine('$ ', 'prompt');
    }, 400);
  };

  const handleTerminalKeyDown = (e) => {
    if (e.key === 'Enter') {
      runCommand(terminalInput);
      setTerminalInput('');
    }
  };

  const handleRunProject = () => {
    runCommand('npm start');
    addOutputLine('Build starting...', 'info');
  };

  const handleStopProject = () => {
    runCommand('ctrl+c');
    addOutputLine('Build stopped by user', 'warn');
  };

  const handleClearTerminal = () => {
    setTerminalLines([
      { id: '1', text: 'DevSync Terminal — cleared', type: 'system', ts: Date.now() },
      { id: '2', text: '$ ', type: 'prompt', ts: Date.now() }
    ]);
  };

  const copyLastOutput = () => {
    const last = outputLines[outputLines.length - 1];
    if (last) navigator.clipboard.writeText(last.text);
  };

  const passedCount = testResults.filter((t) => t.status === 'passed').length;
  const failedCount = testResults.filter((t) => t.status === 'failed').length;

  if (!open) return null;

  return (
    <section className={`ide-bottom-panel ${isMobile ? 'ide-bottom-panel-mobile' : ''}`}>
      <div className="ide-panel-header">
        <div className="ide-panel-drag-handle" title="Drag to resize" />
        <div className="ide-panel-tabs">
          {PANEL_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`ide-panel-tab ${activeTab === tab.id ? 'active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
              title={tab.label}
            >
              <tab.icon size={13} />
              <span>{tab.label}</span>
            </button>
          ))}
        </div>
        <div className="ide-panel-actions">
          {activeTab === 'terminal' && (
            <>
              <button type="button" className="ide-panel-icon-btn" onClick={handleClearTerminal} title="Clear Terminal">
                <RotateCcw size={13} />
              </button>
              {isRunning ? (
                <button type="button" className="ide-panel-icon-btn ide-panel-btn-danger" onClick={handleStopProject} title="Stop Server">
                  <StopCircle size={13} />
                </button>
              ) : (
                <button type="button" className="ide-panel-icon-btn ide-panel-btn-run" onClick={handleRunProject} title="Run Project">
                  <Play size={13} />
                </button>
              )}
            </>
          )}
          {activeTab === 'output' && (
            <button type="button" className="ide-panel-icon-btn" onClick={copyLastOutput} title="Copy Last Output">
              <Copy size={13} />
            </button>
          )}
          <button type="button" className="ide-panel-icon-btn ide-panel-btn-collapse" onClick={onTogglePanel} title="Collapse Panel">
            <ChevronUp size={13} />
          </button>
          <button type="button" className="ide-panel-icon-btn ide-panel-btn-close" onClick={onClose} title="Close Panel">
            <X size={13} />
          </button>
        </div>
      </div>

      <div className="ide-panel-content">
        {/* Terminal */}
        {activeTab === 'terminal' && (
          <div className="ide-panel-terminal">
            <div className="ide-terminal-scroll" ref={terminalEndRef}>
              {terminalLines.map((line) => (
                <div
                  key={line.id}
                  className={`ide-terminal-line ide-terminal-${line.type}`}
                >
                  {line.type === 'prompt' && <span className="ide-terminal-prompt">&gt;</span>}
                  <span className="ide-terminal-text">{line.text}</span>
                </div>
              ))}
              <div className="ide-terminal-input-row">
                <span className="ide-terminal-prompt">$</span>
                <input
                  type="text"
                  className="ide-terminal-input"
                  value={terminalInput}
                  onChange={(e) => setTerminalInput(e.target.value)}
                  onKeyDown={handleTerminalKeyDown}
                  placeholder="Type a command…"
                  autoComplete="off"
                  disabled={isRunning && terminalInput !== 'ctrl+c'}
                />
              </div>
            </div>
          </div>
        )}

        {/* Output */}
        {activeTab === 'output' && (
          <div className="ide-panel-scroll" ref={outputEndRef}>
            {outputLines.map((line) => (
              <div
                key={line.id}
                className={`ide-output-line ide-output-${line.type}`}
              >
                <span className="ide-output-time">{new Date(line.ts).toLocaleTimeString([], { hour12: false })}</span>
                <span className="ide-output-text">{line.text}</span>
              </div>
            ))}
          </div>
        )}

        {/* Problems */}
        {activeTab === 'problems' && (
          <div className="ide-panel-scroll">
            {problems.length === 0 ? (
              <div className="ide-panel-empty">
                <CheckCircle2 size={32} />
                <p>No problems found</p>
              </div>
            ) : (
              <div className="ide-problems-list">
                {problems.map((p) => (
                  <div key={p.id} className={`ide-problem-item ide-problem-${p.severity}`}>
                    <div className="ide-problem-severity">{p.severity === 'error' ? 'Error' : p.severity === 'warning' ? 'Warning' : 'Info'}</div>
                    <div className="ide-problem-file">{p.file}</div>
                    <div className="ide-problem-loc">Ln {p.line}, Col {p.col}</div>
                    <div className="ide-problem-message">{p.message}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Test Results */}
        {activeTab === 'tests' && (
          <div className="ide-panel-scroll">
            <div className="ide-tests-summary">
              <div className="ide-tests-stat">
                <span className="ide-tests-stat-value">{testResults.length}</span>
                <span className="ide-tests-stat-label">Total</span>
              </div>
              <div className="ide-tests-stat ide-tests-stat-pass">
                <span className="ide-tests-stat-value">{passedCount}</span>
                <span className="ide-tests-stat-label">Passed</span>
              </div>
              <div className="ide-tests-stat ide-tests-stat-fail">
                <span className="ide-tests-stat-value">{failedCount}</span>
                <span className="ide-tests-stat-label">Failed</span>
              </div>
            </div>
            <div className="ide-tests-list">
              {testResults.map((t) => (
                <div key={t.id} className={`ide-test-item ide-test-${t.status}`}>
                  <span className="ide-test-status">{t.status === 'passed' ? '✓' : '✗'}</span>
                  <div className="ide-test-name">{t.name}</div>
                  <div className="ide-test-file">{t.file}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};

export default BottomPanel;
