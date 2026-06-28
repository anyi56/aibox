import { useState, useRef, useCallback, useEffect } from 'react'
import Sidebar from './components/Sidebar.jsx'
import ChatView from './components/ChatView.jsx'
import {
  sendChatMessage,
  stopGenerate,
  listConversations,
  listMessages,
  renameConversation,
  deleteConversation,
  submitFeedback,
  getSuggestedQuestions,
  uploadFile,
} from './api/dify.js'

export default function App() {
  const [conversations, setConversations] = useState([])
  const [activeId, setActiveId] = useState(null)
  const [messages, setMessages] = useState([]) // {id, role, content, feedback, suggested, files, loading}
  const [input, setInput] = useState('')
  const [isStreaming, setIsStreaming] = useState(false)
  const [pendingFiles, setPendingFiles] = useState([]) // 已上传文件 {upload_file_id, type, name, url}
  const [error, setError] = useState('')

  const taskRef = useRef(null)
  const abortRef = useRef(null)
  const scrollRef = useRef(null)

  // 加载会话列表
  const refreshConversations = useCallback(async () => {
    try {
      const data = await listConversations({ limit: 50 })
      setConversations(data.data || [])
    } catch (e) {
      console.error('加载会话列表失败', e)
    }
  }, [])

  useEffect(() => {
    refreshConversations()
  }, [refreshConversations])

  // 自动滚动到底部
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages])

  // 切换会话 -> 加载历史消息
  const selectConversation = useCallback(async (id) => {
    if (isStreaming) return
    setActiveId(id)
    setError('')
    try {
      const data = await listMessages(id, { limit: 50 })
      const list = (data.data || []).reverse().map((m) => ({
        id: m.id,
        role: 'assistant',
        content: m.answer,
        query: m.query,
        feedback: m.feedback?.rating || null,
        suggested: [],
      }))
      // 组装为 用户提问 + 助手回答 两层
      const paired = []
      for (const m of list) {
        paired.push({ id: m.id + '-q', role: 'user', content: m.query })
        paired.push({ id: m.id, role: 'assistant', content: m.content, feedback: m.feedback, suggested: [] })
      }
      setMessages(paired)
    } catch (e) {
      setError('加载历史消息失败：' + e.message)
      setMessages([])
    }
  }, [isStreaming])

  // 新建会话
  const newConversation = useCallback(() => {
    if (isStreaming) return
    setActiveId(null)
    setMessages([])
    setError('')
    setInput('')
    setPendingFiles([])
  }, [isStreaming])

  // 重命名
  const handleRename = useCallback(async (id, name) => {
    try {
      await renameConversation(id, name)
      await refreshConversations()
    } catch (e) {
      setError('重命名失败：' + e.message)
    }
  }, [refreshConversations])

  // 删除
  const handleDelete = useCallback(async (id) => {
    try {
      await deleteConversation(id)
      if (activeId === id) {
        setActiveId(null)
        setMessages([])
      }
      await refreshConversations()
    } catch (e) {
      setError('删除失败：' + e.message)
    }
  }, [activeId, refreshConversations])

  // 发送消息（流式）
  const handleSend = useCallback(async () => {
    const text = input.trim()
    if ((!text && pendingFiles.length === 0) || isStreaming) return

    setError('')
    const filesPayload = pendingFiles.map((f) => ({
      type: f.type,
      transfer_method: 'local_file',
      upload_file_id: f.upload_file_id,
    }))

    // 用户消息立即上屏
    const userMsg = {
      id: 'u-' + Date.now(),
      role: 'user',
      content: text,
      files: pendingFiles,
    }
    const assistantMsg = {
      id: 'a-' + Date.now(),
      role: 'assistant',
      content: '',
      loading: true,
      suggested: [],
    }
    setMessages((prev) => [...prev, userMsg, assistantMsg])
    setInput('')
    setPendingFiles([])
    setIsStreaming(true)

    const controller = new AbortController()
    abortRef.current = controller

    try {
      const { taskId, messageId, conversationId } = await sendChatMessage(
        { query: text, conversation_id: activeId || '', files: filesPayload },
        {
          onMessage: (chunk, evt) => {
            if (evt?.task_id) taskRef.current = evt.task_id
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantMsg.id
                  ? { ...m, content: m.content + chunk, loading: true }
                  : m
              )
            )
          },
          onMessageEnd: (evt) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantMsg.id
                  ? { ...m, loading: false, id: evt.message_id || m.id, metadata: evt.metadata }
                  : m
              )
            )
          },
          onError: (e) => {
            setError(e.message)
            setMessages((prev) =>
              prev.map((m) => (m.id === assistantMsg.id ? { ...m, loading: false, error: e.message } : m))
            )
          },
          signal: controller.signal,
        }
      )
      taskRef.current = taskId
      // 若是新会话，更新 activeId
      if (!activeId && conversationId) {
        setActiveId(conversationId)
      }
      // 完成后更新 assistant 消息的最终 id（便于反馈/推荐）
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantMsg.id && messageId
            ? { ...m, id: messageId }
            : m
        )
      )
      await refreshConversations()
    } catch (e) {
      if (e.name !== 'AbortError') {
        setError(e.message)
        setMessages((prev) =>
          prev.map((m) => (m.id === assistantMsg.id ? { ...m, loading: false, error: e.message } : m))
        )
      } else {
        setMessages((prev) =>
          prev.map((m) => (m.id === assistantMsg.id ? { ...m, loading: false } : m))
        )
      }
    } finally {
      setIsStreaming(false)
      abortRef.current = null
      taskRef.current = null
    }
  }, [input, pendingFiles, isStreaming, activeId, refreshConversations])

  // 停止生成
  const handleStop = useCallback(async () => {
    if (abortRef.current) abortRef.current.abort()
    if (taskRef.current) {
      try {
        await stopGenerate(taskRef.current)
      } catch {
        /* ignore */
      }
    }
    setIsStreaming(false)
  }, [])

  // 反馈
  const handleFeedback = useCallback(async (messageId, rating) => {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === messageId
          ? { ...m, feedback: m.feedback === rating ? null : rating }
          : m
      )
    )
    try {
      const target = messages.find((m) => m.id === messageId)
      const next = target?.feedback === rating ? null : rating
      await submitFeedback(messageId, next)
    } catch (e) {
      setError('反馈失败：' + e.message)
    }
  }, [messages])

  // 推荐问题
  const handleSuggested = useCallback(async (messageId) => {
    setMessages((prev) =>
      prev.map((m) => (m.id === messageId ? { ...m, loadingSuggested: true } : m))
    )
    try {
      const data = await getSuggestedQuestions(messageId)
      const list = data.data || []
      setMessages((prev) =>
        prev.map((m) =>
          m.id === messageId ? { ...m, suggested: list, loadingSuggested: false, showSuggested: true, suggestedDisabled: false } : m
        )
      )
    } catch (e) {
      // 应用侧未开启推荐问题时给出友好提示，不计为错误
      const disabled = /disabled/i.test(e.message)
      setMessages((prev) =>
        prev.map((m) =>
          m.id === messageId
            ? { ...m, loadingSuggested: false, suggested: [], showSuggested: true, suggestedDisabled: disabled, suggestedError: disabled ? null : e.message }
            : m
        )
      )
      if (!disabled) setError('获取推荐问题失败：' + e.message)
    }
  }, [])

  // 点击推荐问题 -> 填入输入框
  const useSuggestion = useCallback((text) => {
    setInput(text)
  }, [])

  // 上传文件
  const handleUploadFile = useCallback(async (file) => {
    try {
      const data = await uploadFile(file)
      const isImage = file.type.startsWith('image/')
      setPendingFiles((prev) => [
        ...prev,
        {
          upload_file_id: data.id,
          type: isImage ? 'image' : 'document',
          name: data.name || file.name,
          url: URL.createObjectURL(file),
        },
      ])
    } catch (e) {
      setError('文件上传失败：' + e.message)
    }
  }, [])

  const removePendingFile = useCallback((idx) => {
    setPendingFiles((prev) => prev.filter((_, i) => i !== idx))
  }, [])

  return (
    <div className="app">
      <Sidebar
        conversations={conversations}
        activeId={activeId}
        onSelect={selectConversation}
        onNew={newConversation}
        onRename={handleRename}
        onDelete={handleDelete}
      />
      <ChatView
        messages={messages}
        input={input}
        setInput={setInput}
        onSend={handleSend}
        onStop={handleStop}
        isStreaming={isStreaming}
        error={error}
        scrollRef={scrollRef}
        onFeedback={handleFeedback}
        onSuggested={handleSuggested}
        onUseSuggestion={useSuggestion}
        pendingFiles={pendingFiles}
        onUploadFile={handleUploadFile}
        onRemoveFile={removePendingFile}
        activeId={activeId}
      />
    </div>
  )
}
