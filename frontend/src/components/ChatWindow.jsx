import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Send, Maximize2, Minimize2, X, MessageSquare, ExternalLink } from 'lucide-react';
import { useChat } from '../context/ChatContext';

const DEFAULT_AVATAR =
  'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=80&h=80&q=80';

const formatTime = (iso) => {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
};

const ChatWindow = ({ developer, open = true, onClose, index = 0 }) => {
  const { userId, userEmail, getChatKeyFor, getChatByKey, sendMessage, markConversationRead } = useChat();

  const [isMaximized, setIsMaximized] = useState(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);
  const [input, setInput] = useState('');
  const messagesEndRef = useRef(null);

  const key = developer ? getChatKeyFor(developer) : '';
  const chat = key ? getChatByKey(key) : null;
  const msgList = chat?.messages || [];

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth <= 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    if (open && key) {
      markConversationRead(key);
    }
  }, [open, key, msgList.length, markConversationRead]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [msgList.length]);

  if (!open || !developer) return null;

  const handleSend = (e) => {
    e.preventDefault();
    if (!input.trim()) return;
    sendMessage(
      developer.id || developer._id,
      developer.name,
      developer.email,
      developer.avatar,
      input
    );
    setInput('');
  };

  const rightOffset = 20 + index * 340;

  const winStyle = isMaximized
    ? {
        position: 'fixed',
        zIndex: 1100,
        right: isMobile ? '12px' : '24px',
        bottom: isMobile ? '12px' : '20px',
        width: isMobile ? 'calc(100vw - 24px)' : 'min(480px, calc(100vw - 48px))',
        height: isMobile ? 'calc(100vh - 24px)' : 'min(72vh, 620px)'
      }
    : {
        position: 'fixed',
        zIndex: 1050,
        right: isMobile ? '12px' : `${Math.min(rightOffset, window.innerWidth - 340)}px`,
        bottom: isMobile ? '12px' : '20px',
        width: isMobile ? 'calc(100vw - 24px)' : '325px',
        height: isMobile ? 'calc(100vh - 24px)' : '420px'
      };

  return (
    <div
      style={{
        ...winStyle,
        background: 'hsl(var(--card))',
        border: '1px solid hsl(var(--card-border))',
        borderRadius: '14px',
        boxShadow: '0 14px 40px rgba(0,0,0,0.45)',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        color: 'hsl(var(--foreground))'
      }}
    >
      {/* Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '10px 12px',
          borderBottom: '1px solid hsl(var(--card-border))',
          background: 'hsl(var(--primary) / 0.12)',
          flexShrink: 0
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
          <img
            src={developer.avatar || DEFAULT_AVATAR}
            alt={developer.name}
            style={{
              width: '32px',
              height: '32px',
              borderRadius: '50%',
              objectFit: 'cover',
              border: '1px solid hsl(var(--primary))',
              flexShrink: 0
            }}
          />
          <div style={{ minWidth: 0 }}>
            <div
              style={{
                fontSize: '0.88rem',
                fontWeight: 700,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis'
              }}
            >
              {developer.name || 'Developer'}
            </div>
            <div style={{ fontSize: '0.7rem', color: 'hsl(var(--muted))' }}>Direct chat</div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
          <Link
            to={`/chats?chat=${encodeURIComponent(key)}`}
            title="Open in Chats"
            style={{
              color: 'hsl(var(--muted))',
              padding: '4px',
              borderRadius: '4px',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <ExternalLink size={14} />
          </Link>
          <button
            type="button"
            onClick={() => setIsMaximized((prev) => !prev)}
            style={{
              background: 'transparent',
              border: 'none',
              color: 'hsl(var(--muted))',
              cursor: 'pointer',
              padding: '10px',  /* 44px touch target */
              borderRadius: '4px',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
            title={isMaximized ? 'Restore' : 'Expand'}
          >
            {isMaximized ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
          </button>
          <button
            type="button"
            onClick={() => onClose?.()}
            style={{
              background: 'transparent',
              border: 'none',
              color: 'hsl(var(--muted))',
              cursor: 'pointer',
              padding: '10px',  /* 44px touch target */
              borderRadius: '4px',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
            title="Close"
          >
            <X size={15} />
          </button>
        </div>
      </div>

      {/* Messages */}
      <div
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: '12px',
          display: 'flex',
          flexDirection: 'column',
          gap: '10px',
          background: 'hsl(var(--background))'
        }}
      >
        {msgList.length === 0 ? (
          <div
            style={{
              margin: 'auto',
              textAlign: 'center',
              color: 'hsl(var(--muted))',
              fontSize: '0.84rem'
            }}
          >
            <MessageSquare size={24} style={{ opacity: 0.45, marginBottom: '6px' }} />
            <p>Say hello to {developer.name}!</p>
          </div>
        ) : (
          msgList.map((msg, idx) => {
            const isMe =
              Boolean(msg.fromMe) ||
              (userId && String(msg.from?.id) === String(userId)) ||
              (userEmail && String(msg.from?.email || '').toLowerCase() === userEmail.toLowerCase());
            return (
              <div
                key={msg.messageId || idx}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: isMe ? 'flex-end' : 'flex-start',
                  gap: '2px',
                  opacity: msg.temp ? 0.7 : 1
                }}
              >
                <div
                  style={{
                    maxWidth: '78%',
                    padding: '8px 12px',
                    borderRadius: isMe ? '12px 12px 4px 12px' : '12px 12px 12px 4px',
                    background: isMe ? 'hsl(var(--primary))' : 'hsl(var(--card))',
                    border: isMe ? 'none' : '1px solid hsl(var(--card-border))',
                    color: isMe ? '#fff' : 'hsl(var(--foreground))',
                    fontSize: '0.84rem',
                    lineHeight: 1.4,
                    wordBreak: 'break-word',
                    whiteSpace: 'pre-wrap'
                  }}
                >
                  {msg.text}
                </div>
                <span style={{ fontSize: '0.64rem', color: 'hsl(var(--muted))', padding: '0 2px' }}>
                  {formatTime(msg.timestamp)}
                  {msg.temp ? ' · sending' : ''}
                </span>
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Composer */}
      <form
        onSubmit={handleSend}
        style={{
          padding: '10px',
          borderTop: '1px solid hsl(var(--card-border))',
          display: 'flex',
          gap: '8px',
          background: 'hsl(var(--card))',
          flexShrink: 0
        }}
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Type a message..."
          style={{
            flex: 1,
            padding: '8px 12px',
            borderRadius: '8px',
            border: '1px solid hsl(var(--card-border))',
            background: 'hsl(var(--background))',
            color: 'hsl(var(--foreground))',
            fontSize: '0.84rem'
          }}
        />
        <button
          type="submit"
          disabled={!input.trim()}
          className="glow-btn"
          style={{ padding: '8px 12px' }}
          title="Send message"
        >
          <Send size={14} />
        </button>
      </form>
    </div>
  );
};

export default ChatWindow;
