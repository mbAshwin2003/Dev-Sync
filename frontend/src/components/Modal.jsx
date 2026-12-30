import React from 'react';
import { X } from 'lucide-react';

const Modal = ({ isOpen, onClose, title, children, className = '' }) => {
  if (!isOpen) return null;

  return (
    <div className="gh-modal-backdrop" onClick={onClose}>
      <div className={`gh-modal ${className}`} onClick={(e) => e.stopPropagation()}>
        <div className="gh-modal-head">
          <h3>{title}</h3>
          <button type="button" className="gh-ext-icon" onClick={onClose}>
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
};

export default Modal;
