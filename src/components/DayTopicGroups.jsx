import React, { useMemo, useState } from 'react';
import { ChevronRightIcon, CheckCircleIcon } from './Icons';

/**
 * Groups a day's questions by exact TUF (topic -> subtopic) preserving original sequence order.
 * If questions lack topic metadata (e.g. A-Z before syllabus import), falls back cleanly to flat rows.
 */
export default function DayTopicGroups({
  dayDate,
  questions = [],
  completedSet = new Set(),
  forceExpandAll = false,
  renderQuestion,
}) {
  const [openGroups, setOpenGroups] = useState({});

  const hasTopics = useMemo(
    () => questions.some(q => Boolean(q.topic || q.subtopic)),
    [questions]
  );

  const topicBlocks = useMemo(() => {
    if (!hasTopics) return [];
    const blocks = [];
    for (const q of questions) {
      const topicLabel = q.topic || 'General';
      const subLabel = q.subtopic || topicLabel;
      let tBlock = blocks.find(b => b.topic === topicLabel);
      if (!tBlock) {
        tBlock = { topic: topicLabel, subtopics: [] };
        blocks.push(tBlock);
      }
      let sBlock = tBlock.subtopics.find(s => s.subtopic === subLabel);
      if (!sBlock) {
        sBlock = { key: `${dayDate}:${topicLabel}::${subLabel}`, subtopic: subLabel, questions: [] };
        tBlock.subtopics.push(sBlock);
      }
      sBlock.questions.push(q);
    }
    return blocks;
  }, [hasTopics, questions, dayDate]);

  if (!hasTopics) {
    return <>{questions.map(renderQuestion)}</>;
  }

  function toggleGroup(key) {
    setOpenGroups(prev => ({ ...prev, [key]: !prev[key] }));
  }

  return (
    <div className="topic-groups-wrap">
      {topicBlocks.map(tBlock => (
        <div key={`${dayDate}:${tBlock.topic}`} className="topic-section">
          <div className="topic-section-label">{tBlock.topic}</div>
          <div className="subtopic-card-list">
            {tBlock.subtopics.map(sub => {
              const isOpen = forceExpandAll || Boolean(openGroups[sub.key]);
              const doneCount = sub.questions.filter(q => completedSet.has(q.taskId)).length;
              const allDone = sub.questions.length > 0 && doneCount === sub.questions.length;

              return (
                <div key={sub.key} className={`subtopic-card ${isOpen ? 'open' : ''} ${allDone ? 'done' : ''}`}>
                  <button
                    type="button"
                    className="subtopic-card-head"
                    onClick={() => toggleGroup(sub.key)}
                    aria-expanded={isOpen}
                  >
                    <span className="subtopic-title">{sub.subtopic}</span>
                    <span className="subtopic-meta">
                      {allDone && <CheckCircleIcon size={14} />}
                      <span className={allDone ? 'pct-done' : 'subtopic-count'}>
                        {doneCount}/{sub.questions.length}
                      </span>
                      <span className={`subtopic-chevron ${isOpen ? 'open' : ''}`}>
                        <ChevronRightIcon size={15} />
                      </span>
                    </span>
                  </button>
                  {isOpen && (
                    <div className="subtopic-body">
                      {sub.questions.map(renderQuestion)}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
