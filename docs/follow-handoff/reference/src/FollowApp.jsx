// Follow — iş takip ekranı. Tasarımın birebir React karşılığı (referans uygulama).
// Görünüm: modernist.css (tasarım sistemi) + follow.css (ekran stilleri).
// Hesaplamalar: logic.js. Örnek veri: data.js.
import React, { useMemo, useState } from 'react';
import {
  USERS, PROJECTS, STATUS, PRIO, PRIO_CLASS, PRIO_BAR, AYLAR, WEEKDAYS, SEED, ACTIVITY, WEEKLY_DONE, ME,
} from './data.js';
import {
  userById, projectById, taskCode, isOpen, isOverdue, dayDiff, dueInfo, ownerColor, buildMonth,
} from './logic.js';

const prefersDark = () => {
  try { return !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches); }
  catch (e) { return false; }
};

const NAV = [
  { id: 'panel', label: 'Panel', icon: <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="7" height="9" /><rect x="14" y="3" width="7" height="5" /><rect x="14" y="12" width="7" height="9" /><rect x="3" y="16" width="7" height="5" /></svg> },
  { id: 'tasks', label: 'Görevler', icon: <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 6h16M4 12h16M4 18h10" /></svg> },
  { id: 'calendar', label: 'Takvim', icon: <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="5" width="18" height="16" /><path d="M3 10h18M8 3v4M16 3v4" /></svg> },
  { id: 'team', label: 'Ekip', icon: <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="9" cy="8" r="3" /><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M16 11a3 3 0 1 0 0-6M17 20h4c0-2.5-1.5-4.6-3.6-5.5" /></svg> },
  { id: 'reports', label: 'Raporlar', icon: <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 20h16M7 20V10M12 20V4M17 20v-7" /></svg> },
];
const SunIcon = () => <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>;
const MoonIcon = () => <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" /></svg>;
const PlusIcon = () => <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M12 5v14M5 12h14" /></svg>;

const BOARD_COLUMNS = ['TODO', 'IN_PROGRESS', 'IN_REVIEW', 'DONE'];

/**
 * @param {object} props
 * @param {'calendar'|'panel'} [props.initialView='calendar']  Açılış ekranı
 * @param {'board'|'list'} [props.initialTaskMode='board']     Görevler ekranının ilk görünümü
 * @param {boolean} [props.highlightDue=true]                  Gecikmiş / bugün olan terminleri vurgula
 * @param {number} [props.capacity=6]                          Kişi başı aktif görev kapasitesi (Ekip ekranı)
 */
export default function FollowApp({ initialView = 'calendar', initialTaskMode = 'board', highlightDue = true, capacity = 6 }) {
  // ── durum ──
  const [view, setView] = useState(initialView);
  const [taskMode, setTaskMode] = useState(initialTaskMode);
  const [tasks, setTasks] = useState(() => SEED.map((t) => ({ ...t })));
  const [q, setQ] = useState('');
  const [fProject, setFProject] = useState('all');
  const [fUser, setFUser] = useState('all');
  const [fPrio, setFPrio] = useState('all');
  const [detailId, setDetailId] = useState('t1');
  const [draft, setDraft] = useState('');
  const [dragId, setDragId] = useState(null);
  const [overStatus, setOverStatus] = useState(null);
  const [newOpen, setNewOpen] = useState(false);
  const [n, setN] = useState({ title: '', desc: '', project: 'p1', user: 'u2', prio: 'MEDIUM', start: '2026-09-08', due: '2026-09-15' });
  const [seq, setSeq] = useState(100);
  const [cal, setCal] = useState({ year: 2026, month: 8 }); // 8 = Eylül (0 tabanlı)
  const [urgentMode, setUrgentMode] = useState('koyu');
  const [onlyUrgent, setOnlyUrgent] = useState(false);
  const [showDone, setShowDone] = useState(true);
  const [owner, setOwner] = useState(null);
  const [mode, setMode] = useState(() => (prefersDark() ? 'dark' : 'light'));
  const palette = 'kirmizi';

  const patch = (id, fields) => setTasks((ts) => ts.map((t) => (t.id === id ? { ...t, ...fields } : t)));
  const openTask = (id) => { setDetailId(id); setView('detail'); setDraft(''); };
  const setNField = (k) => (e) => { const v = e.target.value; setN((s) => ({ ...s, [k]: v })); };

  // ── türetilmiş veri ──
  const open = tasks.filter(isOpen);
  const late = tasks.filter(isOverdue);
  const vt = (t) => {
    const u = userById(t.assigneeId);
    const due = dueInfo(t, highlightDue);
    return { ...t, code: taskCode(t), projectName: projectById(t.projectId).name, u, dueI: due };
  };

  const filtered = useMemo(() => {
    const qq = q.trim().toLocaleLowerCase('tr');
    return tasks.filter((t) => (fProject === 'all' || t.projectId === fProject)
      && (fUser === 'all' || t.assigneeId === fUser)
      && (fPrio === 'all' || t.priority === fPrio)
      && (!qq || t.title.toLocaleLowerCase('tr').includes(qq) || taskCode(t).toLocaleLowerCase('tr').includes(qq)));
  }, [tasks, q, fProject, fUser, fPrio]);
  const activeFilters = [
    fProject !== 'all' ? projectById(fProject).name : null,
    fUser !== 'all' ? userById(fUser).name : null,
    fPrio !== 'all' ? PRIO[fPrio] : null,
  ].filter(Boolean);
  const filterSummary = (activeFilters.length ? activeFilters.join(' · ') + ' — ' : '') + filtered.length + ' görev';

  const month = useMemo(
    () => buildMonth(tasks, { ...cal, showDone, onlyUrgent, mode, urgentMode, owner }),
    [tasks, cal, showDone, onlyUrgent, mode, urgentMode, owner],
  );
  const calSummary = (owner ? userById(owner).name + ' öne çıkarıldı · ' : '')
    + month.monthTasks.length + ' iş · ' + month.monthTasks.filter((t) => t.priority === 'URGENT').length + ' acil';

  const isActive = (id) => view === id || (id === 'tasks' && view === 'detail');
  const modeLabel = mode === 'dark' ? 'Aydınlık mod' : 'Karanlık mod';
  const toggleMode = () => setMode((m) => (m === 'dark' ? 'light' : 'dark'));

  const createTask = () => {
    const title = n.title.trim() || 'Adsız görev';
    const nums = tasks.filter((t) => t.projectId === n.project).map((t) => t.num);
    const num = Math.max(0, ...nums) + 1;
    setTasks((ts) => [{
      id: 'n' + seq, num, projectId: n.project, title, desc: n.desc || 'Açıklama girilmedi.',
      status: 'TODO', priority: n.prio, assigneeId: n.user, due: n.due,
      start: n.start && n.start <= n.due ? n.start : n.due,
      tags: ['yeni'], created: '2 Eyl 2026', createdBy: ME, files: 0, comments: [],
    }, ...ts]);
    setSeq((s) => s + 1);
    setNewOpen(false);
    setView('tasks');
    setN((s) => ({ ...s, title: '', desc: '' }));
  };

  return (
    <div className="f-shell" data-mode={mode} data-pal={palette}>
      {/* ══ SOL MENÜ ══ */}
      <aside className="f-rail">
        <div className="f-brand">
          <div className="f-brand-name">Follow</div>
          <div className="f-brand-sub">İş takip sistemi</div>
        </div>
        <button className="btn btn-primary btn-block f-new-btn" onClick={() => setNewOpen(true)}>
          <PlusIcon />
          Yeni görev
        </button>
        <nav className="f-nav">
          {NAV.map((item) => (
            <button key={item.id} className={'f-nav-item' + (isActive(item.id) ? ' is-active' : '')} onClick={() => setView(item.id)}>
              {item.icon}
              <span className="f-nav-label">{item.label}</span>
              {item.id === 'tasks' && <span className="f-nav-count">{open.length}</span>}
            </button>
          ))}
        </nav>
        <div className="f-rail-foot">
          <button className="btn btn-secondary f-mode-btn" onClick={toggleMode}>
            {mode === 'dark' ? <SunIcon /> : <MoonIcon />}
            {modeLabel}
          </button>
          <div className="f-rule" />
          <div className="f-me">
            <div className="f-avatar f-avatar--ink f-avatar--34">EK</div>
            <div className="f-me-text">
              <span className="f-me-name">Elif Kaya</span>
              <span className="f-me-role text-muted">Yönetici</span>
            </div>
          </div>
        </div>
      </aside>

      <main className="f-main">
        {/* ══ MOBİL ŞERİT ══ */}
        <div className="f-mobile-bar">
          {NAV.map((item) => (
            <button key={item.id} className={'f-mobile-tab' + (isActive(item.id) ? ' is-active' : '')} onClick={() => setView(item.id)}>{item.label}</button>
          ))}
          <button className="btn btn-secondary f-mobile-mode" onClick={toggleMode}>{modeLabel}</button>
        </div>

        {/* ══ PANEL ══ */}
        {view === 'panel' && (
          <section className="f-screen" data-screen-label="Panel">
            <header className="f-head">
              <div>
                <div className="f-page-kicker">Genel bakış</div>
                <h1 className="f-title">Panel</h1>
              </div>
              <div className="f-head-meta text-muted">2 Eylül 2026, Çarşamba<br />Ürün &amp; Operasyon ekibi — 6 kişi</div>
            </header>
            <div className="f-stats">
              {[
                { label: 'Açık görev', value: open.length, note: 'dört aktif projede' },
                { label: 'Bugün teslim', value: open.filter((t) => dayDiff(t.due) === 0).length, note: 'termin bugün' },
                { label: 'Gecikmiş', value: late.length, note: 'acil müdahale', alert: late.length > 0 },
                { label: 'Bu hafta biten', value: tasks.filter((t) => t.status === 'DONE').length, note: 'tamamlanan görev' },
              ].map((s) => (
                <div key={s.label} className="f-stat">
                  <div className="f-stat-label text-muted">{s.label}</div>
                  <div className={'f-stat-value' + (s.alert ? ' is-alert' : '')}>{s.value}</div>
                  <div className="f-stat-note text-muted">{s.note}</div>
                </div>
              ))}
            </div>
            <div className="f-split">
              <div className="f-col f-col--ruled">
                <div className="f-row-between">
                  <h4 className="f-h4">Bana atanan görevler</h4>
                  <button className="btn btn-ghost" onClick={() => setView('tasks')}>Tümü →</button>
                </div>
                <div className="f-stack">
                  {open.filter((t) => t.assigneeId === ME || t.priority === 'URGENT' || dayDiff(t.due) <= 3).slice(0, 6).map(vt).map((t) => (
                    <button key={t.id} className="f-mytask" onClick={() => openTask(t.id)}>
                      <span className="f-code">{t.code}</span>
                      <span className="f-mytask-title">{t.title}</span>
                      <span className={'tag ' + PRIO_CLASS[t.priority]}>{PRIO[t.priority]}</span>
                      <span className={'f-mytask-due ' + t.dueI.cls}>{t.dueI.label}</span>
                    </button>
                  ))}
                </div>
                <div className="f-rule f-rule--gap" />
                <h4 className="f-h4--gap">Proje ilerlemesi</h4>
                <div className="f-progress-list">
                  {PROJECTS.map((p) => {
                    const all = tasks.filter((t) => t.projectId === p.id);
                    const done = all.filter((t) => t.status === 'DONE').length;
                    const pct = all.length ? Math.round((done / all.length) * 100) : 0;
                    return (
                      <div key={p.id} className="f-progress">
                        <div className="f-progress-meta">
                          <span className="f-progress-name">{p.name}</span>
                          <span className="text-muted">{done} / {all.length} tamamlandı</span>
                        </div>
                        <div className="f-track"><div className="f-fill" style={{ width: pct + '%' }} /></div>
                      </div>
                    );
                  })}
                </div>
              </div>
              <div className="f-col">
                <h4 className="f-h4">Son hareketler</h4>
                <div className="f-stack">
                  {ACTIVITY.map((a, i) => (
                    <div key={i} className="f-activity">
                      <div className="f-avatar f-avatar--soft f-avatar--28">{a.ini}</div>
                      <div className="f-activity-text">
                        <span className="f-activity-who">{a.who}</span> {a.what}
                        <div className="f-activity-when text-muted">{a.when}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ══ GÖREVLER ══ */}
        {view === 'tasks' && (
          <section className="f-screen f-screen--shrink" data-screen-label="Görevler">
            <header className="f-head f-head--tight">
              <div>
                <div className="f-page-kicker">{filterSummary}</div>
                <h1 className="f-title">Görevler</h1>
              </div>
              <div className="seg" style={{ flex: 'none' }}>
                <label className="seg-opt"><input type="radio" name="mode" value="list" checked={taskMode === 'list'} onChange={() => setTaskMode('list')} />Liste</label>
                <label className="seg-opt"><input type="radio" name="mode" value="board" checked={taskMode === 'board'} onChange={() => setTaskMode('board')} />Pano</label>
              </div>
            </header>
            <div className="f-filters">
              <div className="field" style={{ flex: 1, minWidth: 200 }}><label>Ara</label>
                <input className="input" type="search" placeholder="Görev adı veya kod…" value={q} onChange={(e) => setQ(e.target.value)} />
              </div>
              <div className="field" style={{ minWidth: 170 }}><label>Proje</label>
                <select className="input" value={fProject} onChange={(e) => setFProject(e.target.value)}>
                  <option value="all">Tüm projeler</option>
                  {PROJECTS.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </div>
              <div className="field" style={{ minWidth: 160 }}><label>Atanan</label>
                <select className="input" value={fUser} onChange={(e) => setFUser(e.target.value)}>
                  <option value="all">Herkes</option>
                  {USERS.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
                </select>
              </div>
              <div className="field" style={{ minWidth: 140 }}><label>Öncelik</label>
                <select className="input" value={fPrio} onChange={(e) => setFPrio(e.target.value)}>
                  <option value="all">Tümü</option>
                  {Object.keys(PRIO).map((k) => <option key={k} value={k}>{PRIO[k]}</option>)}
                </select>
              </div>
              <button className="btn btn-secondary" onClick={() => { setQ(''); setFProject('all'); setFUser('all'); setFPrio('all'); }}>Filtreleri temizle</button>
            </div>

            {taskMode === 'list' && (
              <div className="f-list-wrap">
                <table className="table">
                  <thead><tr>
                    <th style={{ width: 78 }}>Kod</th><th>Görev</th><th style={{ width: 150 }}>Proje</th>
                    <th style={{ width: 170 }}>Durum</th><th style={{ width: 100 }}>Öncelik</th>
                    <th style={{ width: 150 }}>Atanan</th><th style={{ width: 110 }}>Termin</th>
                  </tr></thead>
                  <tbody>
                    {filtered.map(vt).map((t) => (
                      <tr key={t.id}>
                        <td><button className="f-link-code" onClick={() => openTask(t.id)}>{t.code}</button></td>
                        <td><button className="f-link-title" onClick={() => openTask(t.id)}>{t.title}</button></td>
                        <td className="f-cell-sm text-muted">{t.projectName}</td>
                        <td>
                          <select className="input f-row-select" value={t.status} onChange={(e) => patch(t.id, { status: e.target.value })}>
                            {Object.keys(STATUS).map((k) => <option key={k} value={k}>{STATUS[k]}</option>)}
                          </select>
                        </td>
                        <td><span className={'tag ' + PRIO_CLASS[t.priority]}>{PRIO[t.priority]}</span></td>
                        <td className="f-cell-sm">{t.u.name}</td>
                        <td className={'f-cell-sm ' + t.dueI.cls}>{t.dueI.label}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {filtered.length === 0 && <div className="f-empty text-muted">Bu filtrelerle görev yok.</div>}
              </div>
            )}

            {taskMode === 'board' && (
              <div className="f-board">
                {BOARD_COLUMNS.map((k) => {
                  const list = filtered.filter((t) => t.status === k).map(vt);
                  return (
                    <div key={k} className={'f-board-col' + (overStatus === k ? ' is-over' : '')}
                      onDragOver={(e) => { e.preventDefault(); if (overStatus !== k) setOverStatus(k); }}
                      onDragLeave={() => { if (overStatus === k) setOverStatus(null); }}
                      onDrop={(e) => { e.preventDefault(); if (dragId) patch(dragId, { status: k }); setDragId(null); setOverStatus(null); }}>
                      <div className="f-board-head">
                        <span className="f-board-title">{STATUS[k]}</span>
                        <span className="f-board-count text-muted">{list.length}</span>
                      </div>
                      {list.map((t) => (
                        <div key={t.id} draggable className="card elev-sm f-task-card"
                          style={{ '--prio-bar': PRIO_BAR[t.priority], opacity: dragId === t.id ? 0.4 : 1 }}
                          onDragStart={(e) => { if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move'; setDragId(t.id); }}
                          onDragEnd={() => { setDragId(null); setOverStatus(null); }}
                          onClick={() => openTask(t.id)}>
                          <div className="f-card-top">
                            <span className="f-code">{t.code}</span>
                            <span className={'tag ' + PRIO_CLASS[t.priority]}>{PRIO[t.priority]}</span>
                          </div>
                          <div className="f-card-title">{t.title}</div>
                          <div className="card-meta f-card-meta">
                            <span className="f-card-person">
                              <span className="f-avatar f-avatar--soft f-avatar--22">{t.u.ini}</span>
                              {t.u.name.split(' ')[0]}
                            </span>
                            <span className={t.dueI.cls}>{t.dueI.short}</span>
                          </div>
                        </div>
                      ))}
                      <div className="f-dropzone text-muted">Kartı buraya sürükle</div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* ══ GÖREV DETAYI ══ */}
        {view === 'detail' && (() => {
          const raw = tasks.find((t) => t.id === detailId) || tasks[0];
          const d = vt(raw);
          const addComment = () => {
            const body = draft.trim();
            if (!body) return;
            patch(d.id, { comments: [...raw.comments, { ini: 'EK', who: 'Elif Kaya', when: 'şimdi', body }] });
            setDraft('');
          };
          return (
            <section className="f-screen" data-screen-label="Görev detayı">
              <header className="f-detail-head">
                <button className="btn btn-secondary" onClick={() => setView('tasks')}>← Görevler</button>
                <span className="f-detail-code">{d.code}</span>
                <span className="f-detail-project text-muted">{d.projectName}</span>
              </header>
              <div className="f-detail-grid">
                <div className="f-detail-main">
                  <h1 className="f-detail-title">{d.title}</h1>
                  <p className="f-detail-desc">{d.desc}</p>
                  <div className="f-tags">{d.tags.map((tg) => <span key={tg} className="tag tag-outline">{tg}</span>)}</div>
                  <div className="f-rule" />
                  <div className="f-comments">
                    <h4 className="f-h4">Yorumlar <span className="f-comments-count text-muted">({d.comments.length})</span></h4>
                    {d.comments.map((c, i) => (
                      <div key={i} className="f-comment">
                        <div className="f-avatar f-avatar--ink f-avatar--32">{c.ini}</div>
                        <div>
                          <div className="f-comment-head"><span className="f-comment-who">{c.who}</span><span className="f-comment-when text-muted">{c.when}</span></div>
                          <div className="f-comment-body">{c.body}</div>
                        </div>
                      </div>
                    ))}
                    <div className="f-composer">
                      <textarea className="input" placeholder="Yorum yaz…  (@ ile etiketle)" value={draft} onChange={(e) => setDraft(e.target.value)} />
                      <button className="btn btn-primary" onClick={addComment}>Gönder</button>
                    </div>
                  </div>
                </div>
                <aside className="f-detail-side">
                  <div className="field">
                    <label>Durum</label>
                    <div className="f-status-list">
                      {Object.keys(STATUS).map((k) => (
                        <button key={k} className={'f-status-opt' + (d.status === k ? ' is-active' : '')} onClick={() => patch(d.id, { status: k })}>{STATUS[k]}</button>
                      ))}
                    </div>
                  </div>
                  <div className="field"><label>Öncelik</label>
                    <select className="input" value={d.priority} onChange={(e) => patch(d.id, { priority: e.target.value })}>
                      {Object.keys(PRIO).map((k) => <option key={k} value={k}>{PRIO[k]}</option>)}
                    </select>
                  </div>
                  <div className="field"><label>Atanan</label>
                    <select className="input" value={d.assigneeId} onChange={(e) => patch(d.id, { assigneeId: e.target.value })}>
                      {USERS.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
                    </select>
                  </div>
                  <div className="field"><label>Başlangıç</label>
                    <input className="input" type="date" value={d.start || d.due} onChange={(e) => patch(d.id, { start: e.target.value })} />
                  </div>
                  <div className="field"><label>Termin</label>
                    <input className="input" type="date" value={d.due} onChange={(e) => patch(d.id, { due: e.target.value })} />
                  </div>
                  <div className="f-rule" />
                  <div className="f-detail-meta text-muted">
                    <span>Oluşturan: {userById(d.createdBy).name}</span>
                    <span>Oluşturma: {d.created}</span>
                    <span>Ek dosya: {d.files ? d.files + ' dosya' : 'yok'}</span>
                  </div>
                </aside>
              </div>
            </section>
          );
        })()}

        {/* ══ TAKVİM (aylık Gantt) ══ */}
        {view === 'calendar' && (
          <section className="f-screen f-screen--shrink" data-screen-label="Takvim">
            <header className="f-head f-head--tight f-head--wrap">
              <div>
                <div className="f-page-kicker">İş akışı · başlangıç → termin</div>
                <h1 className="f-title">{AYLAR[cal.month]} {cal.year}</h1>
              </div>
              <div className="f-cal-nav">
                <button className="btn btn-secondary" aria-label="Önceki ay" onClick={() => setCal((c) => (c.month === 0 ? { year: c.year - 1, month: 11 } : { ...c, month: c.month - 1 }))}>‹</button>
                <button className="btn btn-secondary" onClick={() => setCal({ year: 2026, month: 8 })}>Bugün</button>
                <button className="btn btn-secondary" aria-label="Sonraki ay" onClick={() => setCal((c) => (c.month === 11 ? { year: c.year + 1, month: 0 } : { ...c, month: c.month + 1 }))}>›</button>
              </div>
            </header>

            <div className="f-cal-toolbar">
              <div className="field">
                <label>Acil işlerin gösterimi</label>
                <div className="seg">
                  {[['koyu', 'Koyu ton'], ['desen', 'Desen + işaret'], ['rozet', 'ACİL rozeti']].map(([v, l]) => (
                    <label key={v} className="seg-opt"><input type="radio" name="urgentMode" value={v} checked={urgentMode === v} onChange={() => setUrgentMode(v)} />{l}</label>
                  ))}
                </div>
              </div>
              <label className="f-check"><input type="checkbox" checked={onlyUrgent} onChange={(e) => setOnlyUrgent(e.target.checked)} />Yalnızca acil işler</label>
              <label className="f-check"><input type="checkbox" checked={showDone} onChange={(e) => setShowDone(e.target.checked)} />Tamamlananları göster</label>
              <span className="f-cal-summary text-muted">{calSummary}</span>
            </div>

            <div className="f-owners">
              <span className="f-owners-label text-muted">Mail sahibi</span>
              {USERS.map((u) => {
                const c = ownerColor(u.id, mode);
                const sel = owner === u.id;
                return (
                  <button key={u.id} className="f-owner" aria-pressed={sel}
                    style={sel ? { borderColor: c.base, background: c.tint } : undefined}
                    onClick={() => setOwner((o) => (o === u.id ? null : u.id))}>
                    <span aria-hidden="true" className="f-owner-swatch" style={{ background: c.base }} />
                    <span className="f-owner-text">
                      <span className="f-owner-name">{u.name}</span>
                      <span className="f-owner-email text-muted">{u.email}</span>
                    </span>
                    <span className="f-owner-count">{month.monthTasks.filter((t) => t.assigneeId === u.id).length}</span>
                  </button>
                );
              })}
            </div>

            <div className="f-cal-scroll">
              <div className="f-cal">
                <div className="f-cal-weekdays">
                  {WEEKDAYS.map((w) => <div key={w} className="f-cal-weekday text-muted">{w}</div>)}
                </div>
                {month.weeks.map((w) => (
                  <div key={w.key} className="f-week">
                    <div className="f-week-bg" aria-hidden="true">
                      {w.days.map((d) => <div key={d.key} style={{ background: d.bg }} />)}
                    </div>
                    <div className="f-week-grid">
                      {w.days.map((d) => (
                        <div key={d.key} className="f-daynum-cell" style={{ gridColumn: d.col }}>
                          <span className={'f-daynum' + (d.isToday ? ' is-today' : '')} style={{ opacity: d.inMonth ? 1 : 0.45 }}>{d.label}</span>
                        </div>
                      ))}
                      {w.bars.map((b) => (
                        <button key={b.id} className="f-bar" title={b.tip} style={b.style} onClick={() => openTask(b.id)}>
                          {b.badge && <span className="f-bar-badge">ACİL</span>}
                          <span className="f-bar-lead">{b.lead}</span>
                          <span className="f-bar-title" style={b.titleStyle}>{b.code} · {b.title}</span>
                          <span className="f-bar-tail">{b.tail}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="f-cal-legend text-muted">
              <span>Çubuk = başlangıç gününden termin gününe kadar</span>
              <span>◂ ▸ iş önceki / sonraki haftaya taşıyor</span>
              <span>Üstü çizili, soluk = tamamlandı</span>
              <span>⏰ = termini geçti</span>
              <span>Bir kişiye tıklayınca yalnız onun işleri öne çıkar</span>
            </div>
          </section>
        )}

        {/* ══ EKİP ══ */}
        {view === 'team' && (
          <section className="f-screen" data-screen-label="Ekip">
            <header className="f-head-plain">
              <div className="f-page-kicker">Yük dağılımı</div>
              <h1 className="f-title">Ekip</h1>
            </header>
            <div className="f-stack">
              {USERS.map((u) => {
                const mine = tasks.filter((t) => t.assigneeId === u.id);
                const c = (k) => mine.filter((t) => t.status === k).length;
                const todo = c('TODO'), prog = c('IN_PROGRESS'), review = c('IN_REVIEW'), done = c('DONE');
                const load = Math.min(100, Math.round(((todo + prog + review) / capacity) * 100));
                const tot = Math.max(1, todo + prog + review + done);
                const segs = [
                  [prog, 'var(--color-accent)'], [review, 'var(--color-accent-300)'],
                  [todo, 'var(--color-neutral-500)'], [done, 'var(--color-neutral-300)'],
                ];
                return (
                  <div key={u.id} className="f-team-row">
                    <div className="f-person">
                      <div className="f-avatar f-avatar--ink f-avatar--40">{u.ini}</div>
                      <div className="f-person-text">
                        <span className="f-person-name">{u.name}</span>
                        <span className="f-person-title text-muted">{u.title}</span>
                      </div>
                    </div>
                    <div className="f-load">
                      <div className="f-load-bar">
                        {segs.map(([v, color], i) => <div key={i} style={{ background: color, width: Math.round((v / tot) * 100) + '%' }} />)}
                      </div>
                      <div className="f-load-counts text-muted">
                        <span>Yapılacak {todo}</span><span>Devam {prog}</span><span>İncelemede {review}</span><span>Tamamlanan {done}</span>
                      </div>
                    </div>
                    <div className="f-load-pct">
                      <div className={'f-load-num' + (load > 75 ? ' is-alert' : '')}>{load}%</div>
                      <div className="f-load-cap text-muted">kapasite</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* ══ RAPORLAR ══ */}
        {view === 'reports' && (() => {
          const maxW = Math.max(...WEEKLY_DONE.map((w) => w.count));
          const statusColor = (k) => (k === 'DONE' ? 'var(--color-neutral-400)' : k === 'IN_PROGRESS' ? 'var(--color-accent)'
            : k === 'IN_REVIEW' ? 'var(--color-accent-300)' : 'var(--color-neutral-600)');
          return (
            <section className="f-screen" data-screen-label="Raporlar">
              <header className="f-head-plain">
                <div className="f-page-kicker">Son 6 hafta</div>
                <h1 className="f-title">Raporlar</h1>
              </header>
              <div className="f-split f-split--even">
                <div className="f-report-cell f-report-cell--ruled">
                  <h4 className="f-h4--chart">Haftalık tamamlanan görev</h4>
                  <div className="f-weekly">
                    {WEEKLY_DONE.map((w, i) => (
                      <div key={w.label} className="f-weekly-col">
                        <span className="f-weekly-count">{w.count}</span>
                        <div style={{ background: i === WEEKLY_DONE.length - 1 ? 'var(--color-accent)' : 'var(--color-neutral-500)', height: Math.round((w.count / maxW) * 100) + '%' }} />
                        <span className="f-weekly-label text-muted">{w.label}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="f-report-cell">
                  <h4 className="f-h4--chart">Durum dağılımı</h4>
                  <div className="f-statusbars">
                    {Object.keys(STATUS).map((k) => {
                      const count = tasks.filter((t) => t.status === k).length;
                      return (
                        <div key={k} className="f-statusbar">
                          <span className="f-statusbar-label">{STATUS[k]}</span>
                          <div className="f-statusbar-track"><div style={{ background: statusColor(k), width: Math.round((count / tasks.length) * 100) + '%' }} /></div>
                          <span className="f-statusbar-count">{count}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
              <div className="f-report-table">
                <h4 className="f-h4--table">Proje bazında</h4>
                <table className="table" style={{ minWidth: 560 }}>
                  <thead><tr><th>Proje</th><th style={{ width: 90 }}>Kod</th><th style={{ width: 100 }}>Toplam</th><th style={{ width: 100 }}>Açık</th><th style={{ width: 110 }}>Gecikmiş</th><th style={{ width: 140 }}>Tamamlanma</th></tr></thead>
                  <tbody>
                    {PROJECTS.map((p) => {
                      const all = tasks.filter((t) => t.projectId === p.id);
                      const done = all.filter((t) => t.status === 'DONE').length;
                      const lateN = all.filter(isOverdue).length;
                      const pct = all.length ? Math.round((done / all.length) * 100) : 0;
                      return (
                        <tr key={p.id}>
                          <td style={{ fontWeight: 600 }}>{p.name}</td>
                          <td className="text-muted" style={{ fontSize: 12, letterSpacing: '0.06em' }}>{p.key}</td>
                          <td>{all.length}</td><td>{all.length - done}</td>
                          <td className={lateN ? 'f-late-alert' : 'f-late-muted'}>{lateN}</td>
                          <td><span className={'tag ' + (pct >= 50 ? 'tag-accent' : 'tag-neutral')}>{pct}%</span></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          );
        })()}
      </main>

      {/* ══ YENİ GÖREV ══ */}
      {newOpen && (
        <div className="dialog-backdrop" onClick={() => setNewOpen(false)}>
          <div className="dialog f-dialog" role="dialog" aria-modal="true" aria-label="Yeni görev" onClick={(e) => e.stopPropagation()}>
            <div className="dialog-title">Yeni görev</div>
            <div className="field"><label>Başlık</label><input className="input" placeholder="Ne yapılacak?" value={n.title} onChange={setNField('title')} /></div>
            <div className="field"><label>Açıklama</label><textarea className="input" placeholder="Kısa bağlam, kabul kriteri…" value={n.desc} onChange={setNField('desc')} /></div>
            <div className="f-form-grid">
              <div className="field"><label>Proje</label>
                <select className="input" value={n.project} onChange={setNField('project')}>
                  {PROJECTS.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </div>
              <div className="field"><label>Atanan</label>
                <select className="input" value={n.user} onChange={setNField('user')}>
                  {USERS.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
                </select>
              </div>
              <div className="field"><label>Öncelik</label>
                <select className="input" value={n.prio} onChange={setNField('prio')}>
                  {Object.keys(PRIO).map((k) => <option key={k} value={k}>{PRIO[k]}</option>)}
                </select>
              </div>
              <div className="field"><label>Başlangıç</label><input className="input" type="date" value={n.start} onChange={setNField('start')} /></div>
              <div className="field"><label>Termin</label><input className="input" type="date" value={n.due} onChange={setNField('due')} /></div>
            </div>
            <div className="dialog-actions">
              <button className="btn btn-secondary" onClick={() => setNewOpen(false)}>Vazgeç</button>
              <button className="btn btn-primary" onClick={createTask}>Görevi oluştur</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
