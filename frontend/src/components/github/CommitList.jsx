import { ExternalLink } from 'lucide-react';

const CommitList = ({ commits, limit, formatDateTime, showShaLink = true, showLogin = false }) => {
  const displayCommits = limit ? commits.slice(0, limit) : commits;

  if (displayCommits.length === 0) return null;

  return (
    <div className="gh-commit-list">
      {displayCommits.map((c) => (
        <div key={c.sha} className="gh-commit-row">
          <img
            src={c.authorAvatar || 'https://github.githubassets.com/images/modules/logos_page/GitHub-Mark.png'}
            alt={c.authorName}
            className="gh-avatar-sm"
          />
          <div className="gh-commit-body">
            <a
              href={c.htmlUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="gh-commit-msg"
            >
              {c.message.split('\n')[0]}
            </a>
            <span className="gh-meta">
              {showLogin ? <strong>{c.authorLogin || c.authorName}</strong> : c.authorName}
              {c.isTeamMember && <span className="gh-team-tag">Team</span>}
              · {formatDateTime(c.date)}
            </span>
          </div>
          <a
            href={c.htmlUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="gh-sha"
          >
            {c.shortSha}
            {showShaLink && <ExternalLink size={11} />}
          </a>
        </div>
      ))}
    </div>
  );
};

export default CommitList;
