import React from 'react';
import { ExternalLink } from 'lucide-react';

const ActivityList = ({ activity, limit, onViewAll, formatDateTime }) => {
  const displayActivity = limit ? activity.slice(0, limit) : activity;

  if (displayActivity.length === 0) return null;

  return (
    <div className="gh-activity-list">
      {displayActivity.map((evt) => (
        <div key={evt.deliveryId} className="gh-activity-row">
          <span className={`gh-evt-dot ${evt.eventType}`} />
          <div className="gh-activity-body">
            <p>{evt.summary}</p>
            <span>{formatDateTime(evt.receivedAt)}</span>
          </div>
          {evt.url && (
            <a
              href={evt.url}
              target="_blank"
              rel="noopener noreferrer"
              className="gh-ext-icon"
            >
              <ExternalLink size={13} />
            </a>
          )}
        </div>
      ))}
    </div>
  );
};

export default ActivityList;
