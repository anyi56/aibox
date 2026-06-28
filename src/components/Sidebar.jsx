import { useState } from 'react'

export default function Sidebar({
  conversations,
  activeId,
  onSelect,
  onNew,
  onRename,
  onDelete,
}) {
  const [editingId, setEditingId] = useState(null)
  const [editName, setEditName] = useState('')

  const startEdit = (c) => {
    setEditingId(c.id)
    setEditName(c.name || '')
  }
  const commitEdit = async () => {
    if (editName.trim()) {
      await onRename(editingId, editName.trim())
    }
    setEditingId(null)
  }

  return (
    <aside className="sidebar">
      <div className="sidebar-header">
        <div className="brand">
          <span className="brand-logo">AI</span>
          <span className="brand-name">智能助手</span>
        </div>
        <button className="new-chat-btn" onClick={onNew}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          新建对话
        </button>
      </div>

      <div className="conv-list">
        {conversations.length === 0 && (
          <p className="empty-tip">暂无历史对话</p>
        )}
        {conversations.map((c) => (
          <div
            key={c.id}
            className={`conv-item ${activeId === c.id ? 'active' : ''}`}
            onClick={() => editingId !== c.id && onSelect(c.id)}
          >
            {editingId === c.id ? (
              <input
                className="conv-edit-input"
                autoFocus
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                onBlur={commitEdit}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitEdit()
                  if (e.key === 'Escape') setEditingId(null)
                }}
                onClick={(e) => e.stopPropagation()}
              />
            ) : (
              <>
                <span className="conv-name">{c.name || '新对话'}</span>
                <div className="conv-actions">
                  <button
                    className="icon-btn"
                    title="重命名"
                    onClick={(e) => { e.stopPropagation(); startEdit(c) }}
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
                  </button>
                  <button
                    className="icon-btn danger"
                    title="删除"
                    onClick={(e) => { e.stopPropagation(); onDelete(c.id) }}
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                  </button>
                </div>
              </>
            )}
          </div>
        ))}
      </div>

      <div className="sidebar-footer">
        <span>Powered by Dify</span>
      </div>
    </aside>
  )
}
