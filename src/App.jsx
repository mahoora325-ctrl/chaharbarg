import React, { useState, useEffect } from 'react';

const SUITS = ['♠', '♥', '♦', '♣'];
const STORAGE_KEY = 'chaharbarg-state-v1';

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function emptyState() {
  return { stage: 'count', playerCount: null, players: [], rounds: [] };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : emptyState();
  } catch (e) {
    return emptyState();
  }
}

function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) {
    // storage unavailable; app still works for the current session
  }
}

export default function App() {
  const [state, setState] = useState(loadState);

  useEffect(() => {
    saveState(state);
  }, [state]);

  return (
    <div className="app-shell" dir="rtl">
      <style>{baseStyle}</style>
      {state.stage === 'count' && (
        <CountStep
          onSelect={(n) => setState({ ...emptyState(), stage: 'names', playerCount: n })}
        />
      )}
      {state.stage === 'names' && (
        <NamesStep
          count={state.playerCount}
          onBack={() => setState({ ...state, stage: 'count' })}
          onStart={(players) => setState({ ...state, players, stage: 'game', rounds: [] })}
        />
      )}
      {state.stage === 'game' && <GameStep state={state} setState={setState} />}
    </div>
  );
}

/* ---------------- Step 1: player count ---------------- */
function CountStep({ onSelect }) {
  const [custom, setCustom] = useState('');
  return (
    <div className="step-center">
      <div className="brand">
        <span className="brand-suits">♠ ♥ ♦ ♣</span>
        <h1>چهاربرگ یا یازده</h1>
        <p className="subtitle">دفترچه امتیاز</p>
      </div>
      <p className="question">بازی چند نفره است؟</p>
      <div className="count-grid">
        {[2, 3, 4].map((n) => (
          <button key={n} className="count-btn" onClick={() => onSelect(n)}>
            <span className="count-num">{n}</span>
            <span className="count-label">نفر</span>
          </button>
        ))}
      </div>
      <div className="custom-row">
        <span className="custom-label">بیشتر:</span>
        <input
          className="custom-input"
          type="number"
          min="5"
          max="12"
          placeholder="مثلا ۵"
          value={custom}
          onChange={(e) => setCustom(e.target.value)}
        />
        <button
          className="custom-go"
          disabled={!custom || Number(custom) < 5}
          onClick={() => onSelect(Number(custom))}
        >
          تایید
        </button>
      </div>
    </div>
  );
}

/* ---------------- Step 2: names ---------------- */
function NamesStep({ count, onBack, onStart }) {
  const [names, setNames] = useState(Array.from({ length: count }, () => ''));

  const update = (i, v) => {
    const next = [...names];
    next[i] = v;
    setNames(next);
  };

  const canStart = names.every((n) => n.trim().length > 0);

  return (
    <div className="step-center">
      <button className="back-link" onClick={onBack}>‹ بازگشت</button>
      <p className="question">اسم بازیکن‌ها را وارد کنید</p>
      <div className="names-list">
        {names.map((n, i) => (
          <div className="name-row" key={i}>
            <span className="name-suit">{SUITS[i % SUITS.length]}</span>
            <input
              className="name-input"
              placeholder={`بازیکن ${i + 1}`}
              value={n}
              onChange={(e) => update(i, e.target.value)}
            />
          </div>
        ))}
      </div>
      <button
        className="primary-btn"
        disabled={!canStart}
        onClick={() =>
          onStart(names.map((n, i) => ({ id: uid(), name: n.trim(), suit: SUITS[i % SUITS.length] })))
        }
      >
        شروع بازی
      </button>
    </div>
  );
}

/* ---------------- Step 3: game ---------------- */
function GameStep({ state, setState }) {
  const { players, rounds } = state;
  const [editingId, setEditingId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [confirmNewGame, setConfirmNewGame] = useState(false);
  const [draft, setDraft] = useState(() => Object.fromEntries(players.map((p) => [p.id, ''])));

  const totals = Object.fromEntries(
    players.map((p) => [p.id, rounds.reduce((sum, r) => sum + (Number(r.scores[p.id]) || 0), 0)])
  );
  const maxTotal = Math.max(...Object.values(totals));
  const leaders = players.filter((p) => totals[p.id] === maxTotal && maxTotal !== 0).map((p) => p.id);

  const allDraftFilled = players.every((p) => draft[p.id] !== '' && !isNaN(Number(draft[p.id])));

  const addRound = () => {
    if (!allDraftFilled) return;
    const scores = Object.fromEntries(players.map((p) => [p.id, Number(draft[p.id])]));
    setState({ ...state, rounds: [...rounds, { id: uid(), scores }] });
    setDraft(Object.fromEntries(players.map((p) => [p.id, ''])));
  };

  const startEdit = (round) => {
    setEditingId(round.id);
    setDraft(Object.fromEntries(players.map((p) => [p.id, String(round.scores[p.id] ?? 0)])));
  };

  const saveEdit = (roundId) => {
    if (!allDraftFilled) return;
    const scores = Object.fromEntries(players.map((p) => [p.id, Number(draft[p.id])]));
    setState({
      ...state,
      rounds: rounds.map((r) => (r.id === roundId ? { ...r, scores } : r)),
    });
    setEditingId(null);
    setDraft(Object.fromEntries(players.map((p) => [p.id, ''])));
  };

  const cancelEdit = () => {
    setEditingId(null);
    setDraft(Object.fromEntries(players.map((p) => [p.id, ''])));
  };

  const deleteRound = (roundId) => {
    setState({ ...state, rounds: rounds.filter((r) => r.id !== roundId) });
    setConfirmDeleteId(null);
  };

  const newGame = () => {
    setState(emptyState());
  };

  return (
    <div className="game-wrap">
      <header className="game-header">
        <div className="game-title">
          <span className="brand-suits small">♠ ♥ ♦ ♣</span>
          چهاربرگ یا یازده
        </div>
        <div className="round-count">دست {rounds.length}</div>
      </header>

      <div className="totals-row">
        {players.map((p) => (
          <div className={`total-card${leaders.includes(p.id) ? ' leading' : ''}`} key={p.id}>
            {leaders.includes(p.id) && <span className="crown">★</span>}
            <div className="total-suit">{p.suit}</div>
            <div className="total-name">{p.name}</div>
            <div className="total-num">{totals[p.id]}</div>
          </div>
        ))}
      </div>

      <div className="add-round-panel">
        <div className="panel-label">ثبت دست جدید</div>
        <div className="add-inputs">
          {players.map((p) => (
            <div className="add-input-col" key={p.id}>
              <span className="add-input-name">{p.name}</span>
              <input
                type="number"
                inputMode="numeric"
                className="score-input"
                value={draft[p.id]}
                onChange={(e) => setDraft({ ...draft, [p.id]: e.target.value })}
              />
            </div>
          ))}
        </div>
        <button className="primary-btn" disabled={!allDraftFilled} onClick={addRound}>
          + ثبت دست
        </button>
      </div>

      <div className="rounds-list">
        {rounds.length === 0 && <p className="empty-note">هنوز دستی ثبت نشده است</p>}
        {[...rounds].reverse().map((r, idx) => {
          const roundNumber = rounds.length - idx;
          const isEditing = editingId === r.id;
          return (
            <div className="round-row" key={r.id}>
              <div className="round-marker">
                <span className="round-suit">{SUITS[(roundNumber - 1) % SUITS.length]}</span>
                <span className="round-num">{roundNumber}</span>
              </div>
              {!isEditing ? (
                <>
                  <div className="round-scores">
                    {players.map((p) => (
                      <div className="score-cell" key={p.id}>
                        <span className="score-cell-name">{p.name}</span>
                        <span className="score-cell-dots" />
                        <span className="score-cell-val">{r.scores[p.id]}</span>
                      </div>
                    ))}
                  </div>
                  <div className="round-actions">
                    <button className="icon-btn" onClick={() => startEdit(r)} aria-label="ویرایش">✎</button>
                    {confirmDeleteId === r.id ? (
                      <span className="confirm-inline">
                        <button className="confirm-yes" onClick={() => deleteRound(r.id)}>حذف</button>
                        <button className="confirm-no" onClick={() => setConfirmDeleteId(null)}>لغو</button>
                      </span>
                    ) : (
                      <button className="icon-btn danger" onClick={() => setConfirmDeleteId(r.id)} aria-label="حذف">✕</button>
                    )}
                  </div>
                </>
              ) : (
                <div className="edit-panel">
                  <div className="add-inputs">
                    {players.map((p) => (
                      <div className="add-input-col" key={p.id}>
                        <span className="add-input-name">{p.name}</span>
                        <input
                          type="number"
                          inputMode="numeric"
                          className="score-input"
                          value={draft[p.id]}
                          onChange={(e) => setDraft({ ...draft, [p.id]: e.target.value })}
                        />
                      </div>
                    ))}
                  </div>
                  <div className="edit-actions">
                    <button className="save-btn" disabled={!allDraftFilled} onClick={() => saveEdit(r.id)}>ذخیره</button>
                    <button className="cancel-btn" onClick={cancelEdit}>انصراف</button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="new-game-zone">
        {confirmNewGame ? (
          <div className="confirm-inline">
            <span className="confirm-text">همه امتیازها پاک می‌شود؟</span>
            <button className="confirm-yes" onClick={newGame}>بله، شروع کن</button>
            <button className="confirm-no" onClick={() => setConfirmNewGame(false)}>لغو</button>
          </div>
        ) : (
          <button className="new-game-btn" onClick={() => setConfirmNewGame(true)}>بازی جدید</button>
        )}
      </div>
    </div>
  );
}

/* ---------------- styles ---------------- */
const baseStyle = `
@import url('https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;500;600;700;800&display=swap');

* { box-sizing: border-box; }

html, body, #root { height: 100%; margin: 0; }

.app-shell {
  font-family: 'Vazirmatn', sans-serif;
  min-height: 100vh;
  background: radial-gradient(ellipse at top, #1b4a34 0%, #0f2e21 60%, #0a2419 100%);
  color: #f3ecd9;
  padding: 20px 16px 40px;
  display: flex;
  flex-direction: column;
}

/* --- setup steps --- */
.step-center {
  max-width: 420px;
  margin: 0 auto;
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding-top: 30px;
  gap: 18px;
}

.brand { text-align: center; margin-bottom: 6px; }
.brand-suits {
  display: block;
  color: #c9a227;
  font-size: 20px;
  letter-spacing: 6px;
  margin-bottom: 6px;
  opacity: 0.85;
}
.brand-suits.small { display: inline-block; font-size: 13px; letter-spacing: 3px; margin-left: 8px; margin-bottom: 0; }
.brand h1 {
  font-size: 26px;
  font-weight: 800;
  margin: 0;
  color: #f3ecd9;
}
.subtitle {
  color: #b8af9a;
  font-size: 13px;
  margin: 4px 0 0;
}

.question {
  font-size: 16px;
  font-weight: 600;
  color: #f3ecd9;
  margin: 4px 0;
}

.count-grid {
  display: flex;
  gap: 12px;
  width: 100%;
}
.count-btn {
  flex: 1;
  background: #163d2c;
  border: 1px solid rgba(201,162,39,0.35);
  border-radius: 14px;
  padding: 18px 8px;
  color: #f3ecd9;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  font-family: inherit;
  cursor: pointer;
  transition: border-color 0.15s, transform 0.15s;
}
.count-btn:active { transform: scale(0.96); }
.count-btn:hover { border-color: #c9a227; }
.count-num { font-size: 26px; font-weight: 800; color: #c9a227; }
.count-label { font-size: 12px; color: #b8af9a; }

.custom-row {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  background: #163d2c;
  border: 1px solid rgba(201,162,39,0.2);
  border-radius: 12px;
  padding: 10px 12px;
}
.custom-label { font-size: 13px; color: #b8af9a; white-space: nowrap; }
.custom-input {
  flex: 1;
  background: transparent;
  border: none;
  border-bottom: 1px dashed rgba(201,162,39,0.5);
  color: #f3ecd9;
  font-family: inherit;
  font-size: 15px;
  padding: 4px;
  text-align: center;
  min-width: 0;
}
.custom-input:focus { outline: none; border-color: #c9a227; }
.custom-go {
  background: #c9a227;
  color: #123524;
  border: none;
  border-radius: 8px;
  padding: 8px 14px;
  font-family: inherit;
  font-weight: 700;
  font-size: 13px;
  cursor: pointer;
}
.custom-go:disabled { opacity: 0.4; cursor: not-allowed; }

.back-link {
  align-self: flex-start;
  background: none;
  border: none;
  color: #b8af9a;
  font-family: inherit;
  font-size: 13px;
  cursor: pointer;
  padding: 0;
}

.names-list {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.name-row {
  display: flex;
  align-items: center;
  gap: 10px;
  background: #163d2c;
  border: 1px solid rgba(201,162,39,0.2);
  border-radius: 12px;
  padding: 8px 12px;
}
.name-suit { color: #c9a227; font-size: 18px; width: 20px; text-align: center; }
.name-input {
  flex: 1;
  background: transparent;
  border: none;
  color: #f3ecd9;
  font-family: inherit;
  font-size: 15px;
  padding: 6px 2px;
  min-width: 0;
}
.name-input:focus { outline: none; }
.name-input::placeholder { color: #7d7666; }

.primary-btn {
  width: 100%;
  background: #c9a227;
  color: #123524;
  border: none;
  border-radius: 12px;
  padding: 14px;
  font-family: inherit;
  font-weight: 800;
  font-size: 15px;
  cursor: pointer;
  margin-top: 4px;
}
.primary-btn:disabled { opacity: 0.35; cursor: not-allowed; }
.primary-btn:active:not(:disabled) { transform: scale(0.98); }

/* --- game screen --- */
.game-wrap {
  max-width: 460px;
  margin: 0 auto;
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.game-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid rgba(201,162,39,0.25);
  padding-bottom: 10px;
}
.game-title {
  font-size: 16px;
  font-weight: 700;
  display: flex;
  align-items: center;
}
.round-count {
  font-size: 13px;
  color: #c9a227;
  font-weight: 600;
  background: rgba(201,162,39,0.12);
  padding: 4px 10px;
  border-radius: 20px;
}

.totals-row {
  display: flex;
  gap: 10px;
  overflow-x: auto;
  padding-bottom: 4px;
}
.total-card {
  position: relative;
  flex: 1 0 auto;
  min-width: 90px;
  background: linear-gradient(160deg, #1c4a35, #123524);
  border: 1px solid rgba(201,162,39,0.3);
  border-radius: 14px;
  padding: 12px 10px;
  text-align: center;
}
.total-card.leading {
  border-color: #c9a227;
  box-shadow: 0 0 0 1px #c9a227 inset;
}
.crown {
  position: absolute;
  top: -8px;
  right: -6px;
  color: #c9a227;
  font-size: 14px;
}
.total-suit { color: #c9a227; font-size: 14px; opacity: 0.8; }
.total-name {
  font-size: 12px;
  color: #d8d0bd;
  margin: 4px 0 2px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.total-num { font-size: 22px; font-weight: 800; color: #f3ecd9; }

.add-round-panel {
  background: #163d2c;
  border: 1px solid rgba(201,162,39,0.25);
  border-radius: 16px;
  padding: 14px;
}
.panel-label {
  font-size: 13px;
  font-weight: 700;
  color: #c9a227;
  margin-bottom: 10px;
}
.add-inputs {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 12px;
}
.add-input-col {
  flex: 1 1 70px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.add-input-name {
  font-size: 11px;
  color: #b8af9a;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.score-input {
  width: 100%;
  background: #0f2e21;
  border: 1px solid rgba(201,162,39,0.3);
  border-radius: 8px;
  color: #f3ecd9;
  font-family: inherit;
  font-size: 15px;
  padding: 8px;
  text-align: center;
}
.score-input:focus { outline: none; border-color: #c9a227; }

.rounds-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.empty-note {
  text-align: center;
  color: #7d7666;
  font-size: 13px;
  padding: 20px 0;
}
.round-row {
  background: rgba(255,255,255,0.02);
  border: 1px solid rgba(201,162,39,0.12);
  border-radius: 12px;
  padding: 10px 12px;
  display: flex;
  align-items: flex-start;
  gap: 10px;
}
.round-marker {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 28px;
  flex-shrink: 0;
  padding-top: 2px;
}
.round-suit { color: #c9a227; font-size: 14px; }
.round-num { font-size: 11px; color: #7d7666; }

.round-scores {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}
.score-cell {
  display: flex;
  align-items: baseline;
  gap: 4px;
  font-size: 13px;
}
.score-cell-name {
  color: #d8d0bd;
  white-space: nowrap;
}
.score-cell-dots {
  flex: 1;
  border-bottom: 1px dotted rgba(184,175,154,0.4);
  margin: 0 4px;
  min-width: 8px;
}
.score-cell-val {
  color: #f3ecd9;
  font-weight: 700;
  min-width: 24px;
  text-align: left;
}

.round-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}
.icon-btn {
  background: rgba(201,162,39,0.1);
  border: 1px solid rgba(201,162,39,0.25);
  color: #c9a227;
  border-radius: 8px;
  width: 28px;
  height: 28px;
  font-size: 13px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
}
.icon-btn.danger { color: #d47070; border-color: rgba(212,112,112,0.3); background: rgba(212,112,112,0.08); }

.confirm-inline {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.confirm-text { font-size: 12px; color: #b8af9a; }
.confirm-yes {
  background: #9b3a3a;
  color: #f3ecd9;
  border: none;
  border-radius: 8px;
  padding: 6px 10px;
  font-size: 12px;
  font-family: inherit;
  cursor: pointer;
}
.confirm-no {
  background: transparent;
  border: 1px solid rgba(184,175,154,0.4);
  color: #b8af9a;
  border-radius: 8px;
  padding: 6px 10px;
  font-size: 12px;
  font-family: inherit;
  cursor: pointer;
}

.edit-panel {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.edit-actions {
  display: flex;
  gap: 8px;
}
.save-btn {
  background: #c9a227;
  color: #123524;
  border: none;
  border-radius: 8px;
  padding: 8px 14px;
  font-size: 12px;
  font-weight: 700;
  font-family: inherit;
  cursor: pointer;
}
.save-btn:disabled { opacity: 0.4; cursor: not-allowed; }
.cancel-btn {
  background: transparent;
  border: 1px solid rgba(184,175,154,0.4);
  color: #b8af9a;
  border-radius: 8px;
  padding: 8px 14px;
  font-size: 12px;
  font-family: inherit;
  cursor: pointer;
}

.new-game-zone {
  margin-top: 8px;
  display: flex;
  justify-content: center;
  padding-bottom: 10px;
}
.new-game-btn {
  background: transparent;
  border: 1px solid rgba(212,112,112,0.4);
  color: #d47070;
  border-radius: 10px;
  padding: 10px 20px;
  font-family: inherit;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}
`;
