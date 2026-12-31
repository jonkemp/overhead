import { useState } from 'react';
import { Editor } from './events';

export function WordCount() {
  const [count, setCount] = useState<number>();
  Editor.useSubscription('draft:saved', (text) =>
    setCount(text.trim().split(/\s+/).length),
  );
  return (
    <div id="stats" aria-live="polite" className="panel">
      {count === undefined
        ? 'Save a revision to count words.'
        : `Last save · ${count} ${count === 1 ? 'word' : 'words'}`}
    </div>
  );
}

export function History() {
  const [revisions, setRevisions] = useState<string[]>([]);
  const restore = Editor.usePublish('draft:restore');
  Editor.useSubscription('draft:saved', (text) =>
    setRevisions((previous) => [text, ...previous]),
  );
  return (
    <section id="history" aria-live="polite" className="panel">
      <div className="tag">Revision history</div>
      {!revisions.length && 'No revisions yet.'}
      {revisions.map((text, index) => (
        <button
          className="link"
          key={revisions.length - index}
          onClick={() => restore(text)}
        >
          Restore #{revisions.length - index} · {text.slice(0, 40)}
          {text.length > 40 ? '…' : ''}
        </button>
      ))}
    </section>
  );
}
