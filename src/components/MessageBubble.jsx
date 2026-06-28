import { useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

/**
 * 将包含 <think>...</think> 的内容拆分为思考段与正文段。
 * 流式过程中 <think> 可能未闭合，此时其后内容视为思考内容。
 */
function parseSegments(content) {
  const segments = []
  const re = /<think>([\s\S]*?)(<\/think>|$)/g
  let last = 0
  let m
  while ((m = re.exec(content)) !== null) {
    if (m.index > last) {
      segments.push({ type: 'answer', text: content.slice(last, m.index) })
    }
    segments.push({ type: 'think', text: m[1] })
    last = m.index + m[0].length
    if (!m[2]) break // 未闭合，流式中
  }
  if (last < content.length) {
    segments.push({ type: 'answer', text: content.slice(last) })
  }
  return segments
}

export default function MessageBubble({
  message,
  onFeedback,
  onSuggested,
  onUseSuggestion,
  isStreaming,
}) {
  const isUser = message.role === 'user'
  const [showThink, setShowThink] = useState(true)

  return (
    <div className={`msg-row ${isUser ? 'user' : 'assistant'}`}>
      <div className="avatar">{isUser ? '我' : 'AI'}</div>
      <div className="msg-body">
        {!isUser && message.files && message.files.length > 0 && (
          <div className="msg-files">
            {message.files.map((f, i) =>
              f.type === 'image' ? (
                <img key={i} src={f.url} alt={f.name} className="msg-img" />
              ) : (
                <span key={i} className="msg-doc">📎 {f.name}</span>
              )
            )}
          </div>
        )}
        <div className={`bubble ${message.error ? 'bubble-error' : ''}`}>
          {message.loading && !message.content ? (
            <span className="typing">
              <span></span><span></span><span></span>
            </span>
          ) : isUser ? (
            message.content
          ) : (
            <div className="markdown">
              {parseSegments(message.content).map((seg, i) =>
                seg.type === 'think' ? (
                  <details key={i} className="think-block" open={showThink} onToggle={(e) => setShowThink(e.currentTarget.open)}>
                    <summary>思考过程</summary>
                    <div className="think-content">{seg.text}</div>
                  </details>
                ) : (
                  <ReactMarkdown key={i} remarkPlugins={[remarkGfm]}>{seg.text}</ReactMarkdown>
                )
              )}
              {message.loading && <span className="cursor">▋</span>}
            </div>
          )}
          {message.error && <div className="err-text">⚠ {message.error}</div>}
        </div>

        {!isUser && !message.loading && message.content && (
          <div className="msg-actions">
            <button
              className={`action-btn ${message.feedback === 'like' ? 'active' : ''}`}
              onClick={() => onFeedback(message.id, 'like')}
              title="赞"
            >
              👍
            </button>
            <button
              className={`action-btn ${message.feedback === 'dislike' ? 'active' : ''}`}
              onClick={() => onFeedback(message.id, 'dislike')}
              title="踩"
            >
              👎
            </button>
            <button
              className="action-btn"
              onClick={() => onSuggested(message.id)}
              title="推荐问题"
              disabled={message.loadingSuggested}
            >
              {message.loadingSuggested ? '…' : '💡 推荐问题'}
            </button>
          </div>
        )}

        {!isUser && message.showSuggested && (
          <div className="suggested-list">
            {message.suggestedDisabled ? (
              <span className="suggested-empty">该应用未开启推荐问题功能</span>
            ) : message.suggestedError ? (
              <span className="suggested-empty">获取推荐问题失败</span>
            ) : message.suggested?.length > 0 ? (
              message.suggested.map((q, i) => (
                <button key={i} className="suggested-item" onClick={() => onUseSuggestion(q)}>
                  {q}
                </button>
              ))
            ) : (
              <span className="suggested-empty">暂无推荐问题</span>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
