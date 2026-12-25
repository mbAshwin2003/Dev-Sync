import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Bot,
  Send,
  Copy,
  Code,
  FileText,
  Search,
  RotateCcw,
  Plus,
  Sparkles,
  Menu,
  X
} from 'lucide-react';

const AI_QUICK_ACTIONS = [
  { label: 'Explain Code', icon: FileText, hint: 'Ask AI to explain the active file' },
  { label: 'Refactor', icon: RotateCcw, hint: 'Suggest refactoring improvements' },
  { label: 'Find Bugs', icon: Search, hint: 'Scan for bugs and issues' },
  { label: 'Generate Tests', icon: Code, hint: 'Create unit tests for the file' },
  { label: 'Optimize', icon: Sparkles, hint: 'Performance optimization tips' },
  { label: 'Document', icon: FileText, hint: 'Add comments and docs' }
];

const AIAssistantPanel = ({ open, onClose, activeFile, activeContent, user, isMobile = false }) => {
  const [messages, setMessages] = useState([
    {
      id: '1',
      role: 'assistant',
      content: "Hi! I'm your DevSync AI coding assistant. I can help you explain, refactor, debug, and generate code for your active file. Pick a quick action or type your own request below.",
      timestamp: new Date().toISOString()
    }
  ]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [quickActionOpen, setQuickActionOpen] = useState(false);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  const addMessage = (role, content) => {
    const msg = {
      id: Date.now().toString(),
      role,
      content,
      timestamp: new Date().toISOString()
    };
    setMessages((prev) => [...prev, msg]);
    return msg;
  };

  const handleQuickAction = (label, hint) => {
    const contextNote = activeFile ? `The active file is "${activeFile}".` : 'No file is currently active.';
    const fileContext = activeContent ? `\n\nCurrent file content (${activeFile}):\n\`\`\`\n${activeContent.slice(0, 3000)}\n\`\`\`` : '';
    const prompt = `${hint}. ${contextNote}${fileContext}`;
    setInput(prompt);
    setQuickActionOpen(false);
    sendMessage(prompt);
  };

  const sendMessage = useCallback((text = input) => {
    if (!text.trim() || isTyping) return;
    const userMsg = addMessage('user', text);
    setInput('');
    setIsTyping(true);

    // Simulate AI response with context awareness
    setTimeout(() => {
      const response = generateAIResponse(text, activeFile, activeContent, user);
      setIsTyping(false);
      addMessage('assistant', response);
    }, 1200);
  }, [input, isTyping, activeFile, activeContent, user]);

  const handleSend = (e) => {
    e.preventDefault();
    sendMessage(input);
  };

  const handleCopyLast = () => {
    const last = messages[messages.length - 1];
    if (last && last.role === 'assistant') {
      navigator.clipboard.writeText(last.content);
    }
  };

  return (
    <aside className={`ide-ai-panel ${isMobile ? 'ide-ai-panel-mobile' : ''}`}>
      <div className="ide-ai-header">
        <div className="ide-ai-header-left">
          <Bot size={16} className="ide-ai-icon" />
          <div>
            <div className="ide-ai-title">DevSync AI</div>
            <div className="ide-ai-subtitle">Coding Assistant</div>
          </div>
        </div>
        <div className="ide-ai-header-right">
          <button type="button" className="ide-ai-icon-btn" onClick={onClose} aria-label="Close AI panel">
            <X size={14} />
          </button>
        </div>
      </div>

      <div className="ide-ai-quick-actions">
        {AI_QUICK_ACTIONS.map((action) => (
          <button
            key={action.label}
            type="button"
            className="ide-ai-quick-btn"
            onClick={() => handleQuickAction(action.label, action.hint)}
            title={action.hint}
          >
            <action.icon size={12} />
            <span>{action.label}</span>
          </button>
        ))}
      </div>

      <div className="ide-ai-messages" ref={messagesEndRef}>
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`ide-ai-message ide-ai-message-${msg.role}`}
          >
            <div className={`ide-ai-message-avatar ${msg.role}`}>
              {msg.role === 'assistant' ? <Bot size={14} /> : <span className="ide-ai-user-avatar">{user?.name?.[0] || 'U'}</span>}
            </div>
            <div className="ide-ai-message-bubble">
              <div className="ide-ai-message-content">{msg.content}</div>
              {msg.role === 'assistant' && (
                <div className="ide-ai-message-actions">
                  <button type="button" className="ide-ai-copy-btn" onClick={handleCopyLast} title="Copy">
                    <Copy size={12} />
                  </button>
                </div>
              )}
            </div>
          </div>
        ))}
        {isTyping && (
          <div className="ide-ai-message ide-ai-message-assistant">
            <div className="ide-ai-message-avatar assistant"><Bot size={14} /></div>
            <div className="ide-ai-message-bubble">
              <div className="ide-ai-typing">
                <span /><span /><span />
              </div>
            </div>
          </div>
        )}
      </div>

      <form className="ide-ai-composer" onSubmit={handleSend}>
        <div className="ide-ai-input-wrap">
          <input
            type="text"
            className="ide-ai-input"
            placeholder="Ask DevSync AI about your code…"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={isTyping}
          />
          <button
            type="button"
            className="ide-ai-send-btn"
            onClick={handleSend}
            disabled={!input.trim() || isTyping}
            title="Send"
          >
            <Send size={14} />
          </button>
        </div>
        <div className="ide-ai-composer-hint">
          <Menu size={12} />
          <span>Quick actions above • Ctrl+Enter to send</span>
        </div>
      </form>
    </aside>
  );
};

const generateAIResponse = (prompt, activeFile, activeContent, user) => {
  const lower = prompt.toLowerCase();
  const fileName = activeFile ? activeFile.split('/').pop() : 'your file';

  if (lower.includes('explain')) {
    return `## Explanation of ${fileName}

I've reviewed the active file. Here's what it does:

${activeContent ? 'The file contains logic that appears to handle ' + (activeContent.includes('function') ? 'function definitions and exports' : 'data structures and configuration') : 'No content available to analyze.'}

### Key observations:
- **File:** ${fileName}
- **Language:** ${activeFile ? activeFile.split('.').pop() : 'unknown'}
- **Status:** ${activeContent && activeContent.length > 100 ? 'Substantial implementation' : 'Lightweight or starter content'}

Would you like me to dive deeper into any specific section?`;
  }

  if (lower.includes('refactor')) {
    return `## Refactoring Suggestions for ${fileName}

Here are some refactoring opportunities I identified:

1. **Extract repeated logic** into reusable helper functions
2. **Add TypeScript types** for better IDE support (if using JS)
3. **Break down large functions** into smaller, focused units
4. **Add error handling** around async operations
5. **Use constants** for magic numbers and strings

Want me to generate a refactored version of the code?`;
  }

  if (lower.includes('bug') || lower.includes('error')) {
    return `## Bug Scan for ${fileName}

I scanned the active file for common issues:

- ✅ No obvious syntax errors detected
- ⚠️ Consider adding null checks for optional values
- ⚠️ Ensure async operations have try/catch blocks
- ⚠️ Validate user inputs before processing

The code looks reasonably clean. Would you like me to look at a specific function?`;
  }

  if (lower.includes('test')) {
    return `## Test Generation for ${fileName}

Here's a suggested test structure:

\`\`\`javascript
// Tests for ${fileName}
describe('${fileName}', () => {
  it('should handle the primary use case', () => {
    // Arrange
    // Act
    // Assert
  });

  it('should handle edge cases', () => {
    // Test boundary conditions
  });

  it('should handle errors gracefully', () => {
    // Test failure scenarios
  });
});
\`\`\`

Would you like me to expand this with actual test cases based on your code?`;
  }

  if (lower.includes('optimize') || lower.includes('performance')) {
    return `## Optimization Tips for ${fileName}

Performance considerations:

- **Memoize** expensive computations
- **Debounce** rapid user inputs (like search)
- **Lazy-load** heavy modules
- **Minimize re-renders** with proper key props and React.memo
- **Use efficient data structures** for lookups (Map/Set vs arrays)

Want specific optimizations applied to your code?`;
  }

  if (lower.includes('document') || lower.includes('comment')) {
    return `## Documentation for ${fileName}

Suggested documentation structure:

\`\`\`
/**
 * ${fileName}
 *
 * Description: What this module does
 * Author: ${user?.name || 'Developer'}
 * Last updated: ${new Date().toLocaleDateString()}
 *
 * @module ${fileName}
 */
\`\`\`

I can add inline JSDoc-style comments to your functions. Want me to proceed?`;
  }

  return `I received your request about "${prompt}".

I can help you with:
- **Explaining** code in your active file
- **Refactoring** for cleaner structure
- **Finding bugs** and suggesting fixes
- **Generating tests** for your functions
- **Optimizing** performance
- **Documenting** with comments and JSDoc

Just ask — for example: "Explain this function" or "Refactor this to be more readable".`;
};

export default AIAssistantPanel;
