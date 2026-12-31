import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Editor } from './events';
import { History, WordCount } from './plugins';

function Draft() {
  const [text, setText] = useState('The garden opens at sunrise.');
  const save = Editor.usePublish('draft:saved');
  Editor.useSubscription('draft:restore', setText);
  return (
    <>
      <label htmlFor="draft">Draft</label>
      <textarea
        id="draft"
        rows={5}
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      <div className="row">
        <button id="save" disabled={!text.trim()} onClick={() => save(text)}>
          Save revision
        </button>
      </div>
    </>
  );
}

function Workspace() {
  const [enabled, setEnabled] = useState(true);
  return (
    <Editor.Provider>
      <div className="draft-pane">
        <Draft />
      </div>
      <div className="row">
        <label>
          <input
            id="toggle-stats"
            type="checkbox"
            checked={enabled}
            onChange={(event) => setEnabled(event.target.checked)}
          />{' '}
          Word count
        </label>
      </div>
      {enabled && <WordCount />}
      <History />
    </Editor.Provider>
  );
}

createRoot(document.getElementById('root')!).render(<Workspace />);
