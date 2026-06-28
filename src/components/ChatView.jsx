import { useRef } from 'react'
import MessageBubble from './MessageBubble.jsx'

export default function ChatView({
  messages,
  input,
  setInput,
  onSend,
  onStop,
  isStreaming,
  error,
  scrollRef,
  onFeedback,
  onSuggested,
  onUseSuggestion,
  pendingFiles,
  onUploadFile,
  onRemoveFile,
  activeId,
}) {
  const fileInputRef = useRef(null)

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      onSend()
    }
  }

  const handleFileChange = (e) => {
    const file = e.target.files?.[0]
    if (file) onUploadFile(file)
    e.target.value = ''
  }

  return (
    <main className="chat-view">
      <header className="chat-header">
        <h2>{activeId ? '对话' : '新对话'}</h2>
      </header>

      <div className="messages" ref={scrollRef}>
        {messages.length === 0 && (
          <div className="welcome">
            <div className="welcome-icon">AI</div>
            <h1>你好，我是智能助手</h1>
            <p>有什么可以帮你的吗？在下方输入你的问题开始对话吧～</p>
          </div>
        )}

        {messages.map((m) => (
          <MessageBubble
            key={m.id}
            message={m}
            onFeedback={onFeedback}
            onSuggested={onSuggested}
            onUseSuggestion={onUseSuggestion}
            isStreaming={isStreaming}
          />
        ))}
      </div>

      {error && <div className="error-bar">{error}</div>}

      <div className="composer">
        {pendingFiles.length > 0 && (
          <div className="pending-files">
            {pendingFiles.map((f, i) => (
              <div key={i} className="pending-file">
                {f.type === 'image' ? (
                  <img src={f.url} alt={f.name} className="pending-thumb" />
                ) : (
                  <span className="pending-doc">📎 {f.name}</span>
                )}
                <button className="remove-file" onClick={() => onRemoveFile(i)}>×</button>
              </div>
            ))}
          </div>
        )}
        <div className="composer-row">
          <button
            className="attach-btn"
            title="上传文件/图片"
            onClick={() => fileInputRef.current?.click()}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/></svg>
          </button>
          <input type="file" ref={fileInputRef} onChange={handleFileChange} hidden />
          <textarea
            className="input-box"
            placeholder="输入消息，Enter 发送，Shift+Enter 换行。如需详细回答，可在问题中加上「请详细分析」"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            rows={1}
          />
          {isStreaming ? (
            <button className="stop-btn" onClick={onStop}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>
              停止
            </button>
          ) : (
            <button
              className="send-btn"
              onClick={onSend}
              disabled={!input.trim() && pendingFiles.length === 0}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>
            </button>
          )}
        </div>
      </div>
    </main>
  )
}
