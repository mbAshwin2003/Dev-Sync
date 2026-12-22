import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Send, Maximize, Minimize, X, MessageSquare, User } from 'lucide-react';
import { useChat } from '../context/ChatContext';

const formatTime = (iso) => {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
};

const ChatWindow = ({ developer, open = true, onClose }) => {
  const {
    userId,
    userName,
    userEmail,
    userAvatar,
    activeChat,
    activeChatId,
    sendMessage,
    setActiveChatId
  } = useChat();

  const [isMaximized, setIsMaximized] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [input, setInput] = useState('');
  const [dragging, setDragging] = useState(false);
  const [pos, setPos] = useState({ x: 20, y: 20 });
  const messagesEndRef = useRef(null);
  const containerRef = useRef(null);
  const developerRef = useRef(developer);

  // Keep developer ref current
  developerRef.current = developer;

  // Open / switch to this developer's chat on mount
  useEffect(() => {
    if (developer) {
      const key = setActiveChatId && setActiveChatId; // noop, handled below
    }
  }, [developer, setActiveChatId]);

  useEffect(() => {
    if (developer && !activeChatId) {
      // initial open handled by parent via openChat
    }
  }, []);

  const key = developer
    ? [String(userId || userEmail), String(developer.id || developer._id || developer.email)].sort().join('::')
    : activeChatId;

  const messages = (activeChat && activeChat.id === key ? activeChat : null) || null;

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSend = (e) => {
    e.preventDefault();
    if (!input.trim()) return;
    if (!developer) return;
    sendMessage(
      developer.id || developer._id,
      developer.name,
      developer.email,
      developer.avatar,
      input
    );
    setInput('');
  };

  const handleMouseDown = (e) => {
    if (isMaximized) return;
    setDragging(true);
    const startX = e.clientX - pos.x;
    const startY = e.clientY - pos.y;
    const move = (ev) => {
      setPos({ x: ev.clientX - startX, y: ev.clientY - startY });
    };
    const up = () => setDragging(false);
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', up);
    return () => {
      window.removeEventListener('mousemove', move);
      window.removeEventListener('mouseup', up);
    };
  };

  const toggleMaximize = () => setIsMaximized((prev) => !prev);

  if (!open) return null;

  const other = developer || (activeChat ? { id: activeChat.otherId, name: activeChat.otherName, email: activeChat.otherEmail, avatar: activeChat.otherAvatar } : null);

  const msgList = messages ? messages.messages : [];

  const baseStyle = {
    position: 'fixed',
    zIndex: 1000,
    left: pos.x,
    top: pos.y,
    background: 'hsl(var(--card))',
    border: '1px solid hsl(var(--card-border))',
    borderRadius: '12px',
    boxShadow: '0 10px 30px rgba(0,0,0,0.45)',
    fontFamily: 'var(--font-sans)',
    color: 'hsl(var(--foreground))',
    display: 'flex',
    flexDirection: 'column'
  };

  const winStyle = isMaximized
    ? {
        ...baseStyle,
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        width: '420px',
        height: '70vh',
        margin: 'auto'
      }
    : {
        ...baseStyle,
        width: '320px',
        height: '400px'
      };

  const headerStyle = {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '10px 14px',
    borderBottom: '1px solid hsl(var(--card-border))',
    borderTopLeftRadius: '11px',
    borderTopRightRadius: '11px',
    background: 'hsl(var(--primary) / 0.1)',
    cursor: dragging || isMaximized ? 'default' : 'move',
    userSelect: 'none'
  };

  const bodyStyle = {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
    minHeight: 0
  };

  const messagesStyle = {
    flex: 1,
    overflowY: 'auto',
    padding: '12px',
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
    background: 'hsl(var(--background))'
  };

  const inputStyle = {
    padding: '10px 14px',
    borderTop: '1px solid hsl(var(--card-border))',
    display: 'flex',
    gap: '8px',
    background: 'hsl(var(--card))'
  };

  return (
    <div ref={containerRef} style={winStyle} onMouseDown={handleMouseDown}>
      <div style={headerStyle}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <img
            src={other?.avatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=80&h=80&q=80'}
            alt={other?.name}
            style={{ width: '32px', height: '32px', borderRadius: '50%', objectFit: 'cover', border: '1px solid hsl(var(--primary))' }}
          />
          <div>
            <div style={{ fontSize: '0.9rem', fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {other?.name || 'User'}
            </div>
            <div style={{ fontSize: '0.7rem', color: 'hsl(var(--muted))' }}>Direct chat</div>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          {!isMaximized && (
            <button
              type="button"
              onClick={toggleMaximize}
              style={{
                background: 'transparent',
                border: 'none',
                color: 'hsl(var(--muted))',
                cursor: 'pointer',
                padding: '4px',
                borderRadius: '4px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
              title="Maximize"
            >
              <Maximize size={14} />
            </button>
          )}
          {isMaximized && (
            <button
              type="button"
              onClick={toggleMaximize}
              style={{
                background: 'transparent',
                border: 'none',
                color: 'hsl(var(--muted))',
                cursor: 'pointer',
                padding: '4px',
                borderRadius: '4px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
              title="Restore"
            >
              <Minimize size={14} />
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setIsMinimized(true);
              onClose?.();
            }}
            style={{
              background: 'transparent',
              border: 'none',
              color: 'hsl(var(--muted))',
              cursor: 'pointer',
              padding: '4px',
              borderRadius: '4px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
            title="Close"
          >
            <X size={14} />
          </button>
        </div>
      </div>

      <div style={bodyStyle}>
        <div style={messagesStyle}>
          {msgList.length === 0 ? (
            <div style={{ padding: '20px', color: 'hsl(var(--muted))', fontSize: '0.85rem', textAlign: 'center', marginTop: '60px' }}>
              <MessageSquare size={24} style={{ marginBottom: '8px', opacity: 0.5 }} />
              <p>No messages yet</p>
              <p style={{ marginTop: '6px', fontSize: '0.75rem', opacity: 0.7 }}>Say hello to {other?.name || 'them'}!</p>
            </div>
          ) : (
            msgList.map((msg, idx) => {
              const me = String(msg.from && msg.from.id) === String(userId) || (msg.from && msg.from.email) === userEmail || Boolean(msg.fromMe);
              return (
                <div
                  key={msg.messageId || idx}
                  style={{
                    display: 'flex',
                    justifyContent: me ? 'flex-end' : 'flex-start',
                    alignItems: 'flex-end',
                    gap: '6px',
                    opacity: msg.temp ? 0.7 : 1
                  }}
                >
                  <div
                    style={{
                      maxWidth: '70%',
                      padding: '8px 12px',
                      borderRadius: me ? '12px 12px 4px 12px' : '12px 12px 12px 4px',
                      background: me ? 'hsl(var(--primary))' : 'hsl(var(--card-border))',
                      color: me ? '#fff' : 'hsl(var(--foreground))',
                      fontSize: '0.85rem',
                      lineHeight: 1.4,
                      wordWrap: 'break-word',
                      whiteSpace: 'pre-wrap'
                    }}
                  >
                    {msg.text}
                  </div>
                  <div style={{ fontSize: '0.65rem', color: 'hsl(var(--muted))', marginTop: '2px' }}>
                    {formatTime(msg.timestamp)}{msg.temp ? ' · sending' : ''}
                  </div>
                </div>
              );
            })
          )}
          <div ref={messagesEndRef} />
        </div>

        <div style={inputStyle}>
          <input
            autoFocus
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && handleSend(e)}
            placeholder="Type a message..."
            style={{
              flex: 1,
              padding: '8px 12px',
              borderRadius: '8px',
              border: '1px solid hsl(var(--card-border))',
              background: 'hsl(var(--background))',
              color: 'hsl(var(--foreground))',
              fontSize: '0.85rem',
              fontFamily: 'var(--font-sans)',
              outline: 'none'
            }}
          />
          <button
            type="button"
            onClick={handleSend}
            disabled={!input.trim()}
            className="glow-btn"
            style={{ padding: '8px 14px', fontSize: '0.8rem' }}
          >
            <Send size={14} />
          </button>
        </div>
      </div>
    </div>
  );
};

export default ChatWindow;
