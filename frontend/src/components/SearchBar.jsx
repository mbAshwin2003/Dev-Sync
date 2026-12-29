import React from 'react';
import { Search, SlidersHorizontal } from 'lucide-react';

const SearchBar = ({ searchQuery, setSearchQuery, skillsFilter, setSkillsFilter, placeholder }) => {
  return (
    <div
      className="glass-panel"
      style={{
        padding: '18px 20px',
        marginBottom: '28px',
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: '16px'
      }}
    >
      <div style={{ position: 'relative', flex: '1 1 280px', minWidth: 0 }}>
        <Search
          size={18}
          style={{
            position: 'absolute',
            left: '14px',
            top: '50%',
            transform: 'translateY(-50%)',
            color: 'hsl(var(--muted))',
            pointerEvents: 'none'
          }}
        />
        <input
          type="text"
          placeholder={placeholder || 'Search by title, bio, keyword...'}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          style={{ width: '100%', paddingLeft: '44px' }}
        />
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '10px',
          flex: '1 1 320px',
          minWidth: 0
        }}
      >
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            color: 'hsl(var(--muted))',
            fontSize: '0.88rem',
            whiteSpace: 'nowrap'
          }}
        >
          <SlidersHorizontal size={14} />
          <span>Filter by skills:</span>
        </div>
        <input
          type="text"
          placeholder="e.g. React, Node.js, Python"
          value={skillsFilter}
          onChange={(e) => setSkillsFilter(e.target.value)}
          style={{ flex: '1 1 180px', minWidth: '160px', padding: '10px 14px', fontSize: '0.9rem' }}
        />
      </div>
    </div>
  );
};

export default SearchBar;
