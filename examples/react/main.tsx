import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  OverheadProvider,
  usePublish,
  useSubscription,
} from 'overhead-js/react';

type Events = { notice: { message: string } };

function Actions() {
  const notify = usePublish<Events, 'notice'>('notice');
  return (
    <div className="row">
      <button onClick={() => notify({ message: 'Draft saved' })}>
        Save draft
      </button>
      <button onClick={() => notify({ message: 'Post published' })}>
        Publish post
      </button>
    </div>
  );
}

function Notifications() {
  const [message, setMessage] = useState('');
  useSubscription<Events, 'notice'>('notice', (notice) =>
    setMessage(notice.message),
  );
  return (
    <div className="panel" role="status">
      {message || 'No new notifications'}
      {message && (
        <button className="link" onClick={() => setMessage('')}>
          Dismiss
        </button>
      )}
    </div>
  );
}

function App() {
  const [muted, setMuted] = useState(false);
  const [count, setCount] = useState(0);
  useSubscription<Events, 'notice'>('notice', () => setCount((n) => n + 1));
  return (
    <>
      <Actions />
      <div className="row">
        <span>Events sent · {count}</span>
        <label>
          <input
            type="checkbox"
            checked={muted}
            onChange={(e) => setMuted(e.target.checked)}
          />{' '}
          Mute notifications
        </label>
      </div>
      {muted ? (
        <div className="panel">Notifications muted</div>
      ) : (
        <Notifications />
      )}
    </>
  );
}

createRoot(document.getElementById('root')!).render(
  <OverheadProvider>
    <App />
  </OverheadProvider>,
);
