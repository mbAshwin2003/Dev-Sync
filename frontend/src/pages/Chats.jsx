import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  MessageSquare,
  Send,
  Search,
  Users,
  Wifi,
  WifiOff,
  RefreshCw
} from 'lucide-react';
import { useChat } from '../context/ChatContext';
import './Chats.css';

const DEFAULT_AVATAR =
  'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=80&h=80&q=80';

const formatMessageTime = (iso) => {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
};

const formatListTime = (iso) => {
  if (!iso) return '';
  try {
    const date = new Date(iso);
    const now = new Date();
    const isToday = date.toDateString() === now.toDateString();
    if (isToday) return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
  } catch {
    return '';
  }
};

const Chats = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    userId,
    userEmail,
    chats,
    activeChatId,
    setActiveChatId,
    sendMessage,
    markConversationRead,
    refreshChats,
    socketConnected
  } = useChat();

  const [filterText, setFilterText] = useState('');
  const [draft, setDraft] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [showSidebar, setShowSidebar] = useState(true);
  const [isMobile, setIsMobile] = useState(() => window.matchMedia('(max-width: 767px)').matches);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(max-width: 767px)');
    const updateViewport = () => setIsMobile(mediaQuery.matches);
    updateViewport();
    mediaQuery.addEventListener('change', updateViewport);
    return () => mediaQuery.removeEventListener('change', updateViewport);
  }, []);

  const chatsStyles = `
    .chats-mobile-header {
      display: none;
      align-items: center;
      justify-content: space-between;
      padding: 12px 16px;
      background: hsl(var(--card));
      border-bottom: 1px solid hsl(var(--card-border));
      position: relative;
      top: var(--navbar-height, 64px);
      z-index: 200;
    }
    .chats-mobile-back {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      background: none;
      border: none;
      color: hsl(var(--foreground));
      font-weight: 600;
      font-size: 0.95rem;
      cursor: pointer;
      min-height: 44px;
      min-width: 44px;
      padding: 0 8px;
    }
    .chats-bubble-wrap-mobile {
      max-width: 85% !important;
    }
    .chats-composer-mobile {
      padding: 12px 16px !important;
      gap: 10px !important;
    }

    @media (min-width: 768px) {
      .chats-mobile-header { display: none !important; }
      .chats-bubble-wrap-mobile { max-width: min(68%, 540px) !important; }
    }
  `;

  // Sync selected conversation from URL query param (?chat=<id>) or default to first conversation
  useEffect(() => {
    const paramId = searchParams.get('chat');
    if (paramId && chats.some((c) => c.id === paramId)) {
      if (activeChatId !== paramId) {
        setActiveChatId(paramId);
        markConversationRead(paramId);
      }
      return;
    }
    if (!activeChatId && chats.length > 0) {
      setActiveChatId(chats[0].id);
      markConversationRead(chats[0].id);
    }
  }, [searchParams, chats, activeChatId, setActiveChatId, markConversationRead]);

  const filteredChats = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    if (!q) return chats;
    return chats.filter(
      (c) =>
        (c.otherName || '').toLowerCase().includes(q) ||
        (c.otherEmail || '').toLowerCase().includes(q)
    );
  }, [chats, filterText]);

  const selectedChat = useMemo(
    () => chats.find((c) => c.id === activeChatId) || null,
    [chats, activeChatId]
  );

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [selectedChat?.id, selectedChat?.messages?.length]);

  const handleSelectChat = (chat) => {
    setActiveChatId(chat.id);
    markConversationRead(chat.id);
    setSearchParams({ chat: chat.id }, { replace: true });
  };

  const handleSend = (e) => {
    e.preventDefault();
    if (!selectedChat || !draft.trim()) return;
    sendMessage(
      selectedChat.otherId,
      selectedChat.otherName,
      selectedChat.otherEmail,
      selectedChat.otherAvatar,
      draft
    );
    setDraft('');
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshChats();
    } finally {
      setRefreshing(false);
    }
  };

  const renderSidebar = () => (
    <aside className="chats-sidebar">
      <div className="chats-sidebar-header">
        <div className="chats-title-row">
          <h2>
            <MessageSquare size={18} />
            Chats
          </h2>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span
              className={`chats-sync-pill ${socketConnected ? 'online' : ''}`}
              title={socketConnected ? 'Real-time chat connected' : 'Local/tab sync mode'}
            >
              {socketConnected ? <Wifi size={12} /> : <WifiOff size={12} />}
            </span>
            <button
              type="button"
              className="chats-icon-btn"
              onClick={handleRefresh}
              title="Refresh conversations"
            >
              <RefreshCw size={14} className={refreshing ? 'ide-spin' : ''} />
            </button>
          </div>
        </div>

        <div className="chats-search-wrap">
          <Search size={14} className="chats-search-icon" />
          <input
            type="text"
            placeholder="Search conversations..."
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
          />
        </div>
      </div>

      <div className="chats-list">
        {filteredChats.length === 0 ? (
          <div className="chats-list-empty">
            <Users size={28} style={{ opacity: 0.45 }} />
            <p>{chats.length === 0 ? 'No conversations yet.' : 'No matching chats.'}</p>
            {chats.length === 0 && (
              <Link to="/partners" className="glow-btn" style={{ padding: '7px 14px', fontSize: '0.8rem' }}>
                Find Partners
              </Link>
            )}
          </div>
        ) : (
          filteredChats.map((chat) => {
            const lastMsg = chat.messages?.[chat.messages.length - 1];
            const isActive = chat.id === activeChatId;
            return (
              <button
                key={chat.id}
                type="button"
                className={`chats-list-item ${isActive ? 'active' : ''}`}
                onClick={() => {
                  handleSelectChat(chat);
                  setShowSidebar(false);
                }}
              >
                <img
                  src={chat.otherAvatar || DEFAULT_AVATAR}
                  alt={chat.otherName}
                  className="chats-avatar"
                />
                <div className="chats-item-body">
                  <div className="chats-item-top">
                    <span className="chats-item-name">{chat.otherName}</span>
                    <span className="chats-item-time">{formatListTime(lastMsg?.timestamp || chat.updatedAt)}</span>
                  </div>
                  <div className="chats-item-bottom">
                    <span className="chats-item-preview">
                      {lastMsg ? lastMsg.text : 'Started a conversation'}
                    </span>
                    {chat.unreadCount > 0 && (
                      <span className="chats-unread-badge">
                        {chat.unreadCount > 9 ? '9+' : chat.unreadCount}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>
    </aside>
  );

  const renderMain = () => (
    <section className="chats-main">
      {!selectedChat ? (
        <div className="chats-empty-state">
          <div className="chats-empty-icon">
            <MessageSquare size={34} />
          </div>
          <h2>Your DevSync Chat Space</h2>
          <p>
            Select a profile on the left to continue chatting, or head to Find Partners and click{' '}
            <strong>Connect</strong> to start a new conversation.
          </p>
          <Link to="/partners" className="glow-btn">
            <Users size={16} />
            Browse Developers
          </Link>
        </div>
      ) : (
        <>
          <header className="chats-header">
            <div className="chats-header-user">
              <img
                src={selectedChat.otherAvatar || DEFAULT_AVATAR}
                alt={selectedChat.otherName}
                className="chats-avatar"
              />
              <div>
                <h3>{selectedChat.otherName}</h3>
                <span className="chats-header-sub">
                  {selectedChat.otherEmail || 'DevSync collaborator'}
                </span>
              </div>
            </div>
            <Link to="/partners" className="theme-btn" style={{ padding: '7px 12px', fontSize: '0.8rem', textDecoration: 'none', gap: '6px' }}>
              <Users size={14} />
              Partners
            </Link>
          </header>

          <div className="chats-messages">
            {selectedChat.messages.length === 0 ? (
              <div className="chats-thread-empty">
                <MessageSquare size={28} style={{ opacity: 0.4 }} />
                <p>No messages with {selectedChat.otherName} yet.</p>
                <span>Send a message below to kick off your collaboration!</span>
              </div>
            ) : (
              selectedChat.messages.map((msg, idx) => {
                const isMe =
                  Boolean(msg.fromMe) ||
                  (userId && String(msg.from?.id) === String(userId)) ||
                  (userEmail && String(msg.from?.email || '').toLowerCase() === userEmail.toLowerCase());
                return (
                  <div
                    key={msg.messageId || idx}
                    className={`chats-bubble-row ${isMe ? 'me' : 'them'}`}
                  >
                    {!isMe && (
                      <img
                        src={selectedChat.otherAvatar || DEFAULT_AVATAR}
                        alt={selectedChat.otherName}
                        className="chats-bubble-avatar"
                      />
                    )}
                    <div className="chats-bubble-wrap chats-bubble-wrap-mobile">
                      <div className={`chats-bubble ${isMe ? 'me' : 'them'} ${msg.temp ? 'temp' : ''}`}>
                        {msg.text}
                      </div>
                      <span className="chats-bubble-time">
                        {formatMessageTime(msg.timestamp)}
                        {msg.temp ? ' · sending...' : ''}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
            <div ref={messagesEndRef} />
          </div>

          <form className="chats-composer chats-composer-mobile" onSubmit={handleSend}>
            <input
              type="text"
              placeholder={`Message ${selectedChat.otherName}...`}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
            />
            <button type="submit" className="glow-btn" disabled={!draft.trim()}>
              <Send size={15} />
              Send
            </button>
          </form>
        </>
      )}
    </section>
  );

  return (
    <>
      <style>{chatsStyles}</style>
      <div className="chats-shell">
        {/* Mobile header with back button */}
        <header className="chats-mobile-header">
          {!selectedChat && (
            <button type="button" className="chats-mobile-back" onClick={() => setShowSidebar(true)}>
              <MessageSquare size={18} /> Chats
            </button>
          )}
          {selectedChat && (
            <button type="button" className="chats-mobile-back" onClick={() => setShowSidebar(true)}>
              <MessageSquare size={18} /> Chats
            </button>
          )}
          {selectedChat && (
            <span style={{ fontWeight: 600, fontSize: '0.95rem', color: 'hsl(var(--foreground))' }}>{selectedChat.otherName}</span>
          )}
        </header>

        {/* Mobile: show either sidebar OR main conversation */}
        {isMobile ? (
          showSidebar ? renderSidebar() : renderMain()
        ) : (
          <>
            {renderSidebar()}
            {renderMain()}
          </>
        )}
      </div>
    </>
  );
};

export default Chats;
