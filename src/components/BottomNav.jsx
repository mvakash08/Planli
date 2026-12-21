import React from 'react';
import { HomeIcon, CalendarIcon, BuildingIcon, UserIcon } from './Icons';

const NAV_ITEMS = [
  { id: 'home', label: 'Home', Icon: HomeIcon },
  { id: 'plan', label: 'Plan', Icon: CalendarIcon },
  { id: 'companies', label: 'Companies', Icon: BuildingIcon },
  { id: 'profile', label: 'Profile', Icon: UserIcon },
];

export default function BottomNav({ activeTab, onSelect, revisionCount, activePlanName }) {
  return (
    <nav className="app-nav" aria-label="Primary navigation">
      <div className="nav-brand-desktop">
        <div className="brand-mark brand-mark-sm">P</div>
        <div>
          <b>Planli</b>
          <small>STUDY SPACE</small>
        </div>
      </div>

      <div className="nav-items-wrap">
        {NAV_ITEMS.map(({ id, label, Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              className={`app-nav-item ${active ? 'active' : ''}`}
              onClick={() => onSelect(id)}
              aria-current={active ? 'page' : undefined}
            >
              <span className="nav-icon-wrap">
                <Icon size={20} />
                {id === 'plan' && revisionCount > 0 && (
                  <span className="nav-dot-badge" title={`${revisionCount} starred for revision`} />
                )}
              </span>
              <span className="app-nav-label">{label}</span>
            </button>
          );
        })}
      </div>

      {activePlanName && (
        <div className="nav-desktop-foot">
          <span className="nav-foot-label">ACTIVE PLAN</span>
          <b title={activePlanName}>{activePlanName}</b>
        </div>
      )}
    </nav>
  );
}
