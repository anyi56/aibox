/**
 * Dify Chatbot API 客户端
 * 基于 Dify 官方文档实现，覆盖对话型应用全部接口：
 *  - 发送对话消息（SSE 流式）
 *  - 停止生成
 *  - 会话列表 / 消息历史
 *  - 会话重命名 / 删除
 *  - 消息反馈（点赞/点踩/撤销）
 *  - 文件上传
 *  - 推荐问题
 *
 * 所有请求经 Vite 代理 /dify-api 转发到 https://api.dify.ai/v1，
 * Authorization 头由代理在服务端注入，前端无需也无法直接接触 API Key。
 */

const API_BASE = '/dify-api'

/** 获取/生成终端用户标识（Dify 要求 user 参数，应用内唯一） */
function getUser() {
  let user = localStorage.getItem('dify_user')
  if (!user) {
    user = 'user-' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36)
    localStorage.setItem('dify_user', user)
  }
  return user
}

export const DifyUser = { get: getUser }

/** 通用 JSON 请求 */
async function request(path, { method = 'GET', body, query, signal } = {}) {
  const url = new URL(API_BASE + path, window.location.origin)
  if (query) {
    Object.entries(query).forEach(([k, v]) => {
      if (v !== undefined && v !== null) url.searchParams.set(k, v)
    })
  }
  const res = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
    signal,
  })
  if (!res.ok) {
    let msg = `请求失败 (${res.status})`
    try {
      const err = await res.json()
      msg = err.message || err.error || msg
    } catch {
      /* ignore */
    }
    throw new Error(msg)
  }
  // 204 无内容
  if (res.status === 204) return null
  return res.json()
}

/**
 * 发送对话消息（流式 SSE）
 * @param {Object} params { query, conversation_id, files, inputs, auto_generate_name }
 * @param {Object} handlers 回调 { onMessage, onMessageEnd, onError, onDone, signal }
 * @returns {Promise<{taskId, messageId, conversationId}>}
 */
export async function sendChatMessage(
  { query, conversation_id = '', files = [], inputs = {}, auto_generate_name = true },
  { onMessage, onMessageEnd, onError, signal } = {}
) {
  const user = getUser()
  const res = await fetch(`${API_BASE}/chat-messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      inputs,
      query,
      response_mode: 'streaming',
      conversation_id,
      user,
      files,
      auto_generate_name,
    }),
    signal,
  })

  if (!res.ok) {
    let msg = `请求失败 (${res.status})`
    try {
      const err = await res.json()
      msg = err.message || err.error || msg
    } catch {
      /* ignore */
    }
    throw new Error(msg)
  }

  const reader = res.body.getReader()
  const decoder = new TextDecoder('utf-8')
  let buffer = ''
  let taskId = ''
  let messageId = ''
  let conversationId = ''

  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    const lines = buffer.split('\n')
    buffer = lines.pop() || ''
    for (const line of lines) {
      const trimmed = line.trim()
      if (!trimmed || !trimmed.startsWith('data:')) continue
      const jsonStr = trimmed.slice(5).trim()
      if (!jsonStr) continue
      try {
        const evt = JSON.parse(jsonStr)
        switch (evt.event) {
          case 'message':
            taskId = evt.task_id || taskId
            messageId = evt.message_id || messageId
            conversationId = evt.conversation_id || conversationId
            onMessage?.(evt.answer || '', evt)
            break
          case 'message_end':
            conversationId = evt.conversation_id || conversationId
            messageId = evt.message_id || messageId
            onMessageEnd?.(evt)
            break
          case 'error':
            onError?.(new Error(evt.message || '生成出错'))
            break
          case 'ping':
            break
          default:
            break
        }
      } catch (e) {
        /* 解析失败的单行忽略 */
      }
    }
  }
  return { taskId, messageId, conversationId }
}

/** 停止生成 */
export function stopGenerate(task_id) {
  return request(`/chat-messages/${task_id}/stop`, {
    method: 'POST',
    body: { user: getUser() },
  })
}

/** 获取会话列表 */
export function listConversations({ last_id, limit = 30, sort_by = '-updated_at' } = {}) {
  return request('/conversations', {
    query: { user: getUser(), last_id, limit, sort_by },
  })
}

/** 获取会话消息历史 */
export function listMessages(conversation_id, { first_id, limit = 50 } = {}) {
  return request('/messages', {
    query: { conversation_id, user: getUser(), first_id, limit },
  })
}

/** 重命名会话 */
export function renameConversation(conversation_id, name, { auto_generate = false } = {}) {
  return request(`/conversations/${conversation_id}/name`, {
    method: 'POST',
    body: { user: getUser(), name, auto_generate },
  })
}

/** 删除会话 */
export function deleteConversation(conversation_id) {
  return request(`/conversations/${conversation_id}`, {
    method: 'DELETE',
    body: { user: getUser() },
  })
}

/** 提交消息反馈 rating: 'like' | 'dislike' | null */
export function submitFeedback(message_id, rating, content = '') {
  return request(`/messages/${message_id}/feedbacks`, {
    method: 'POST',
    body: { rating, user: getUser(), content },
  })
}

/** 获取推荐问题 */
export function getSuggestedQuestions(message_id) {
  return request(`/messages/${message_id}/suggested`, {
    query: { user: getUser() },
  })
}

/**
 * 上传文件（用于多模态消息）
 * @returns {Promise<{id, name, size, mime_type, ...}>}
 */
export async function uploadFile(file) {
  const form = new FormData()
  form.append('file', file)
  form.append('user', getUser())
  const res = await fetch(`${API_BASE}/files/upload`, {
    method: 'POST',
    body: form,
  })
  if (!res.ok) {
    let msg = `上传失败 (${res.status})`
    try {
      const err = await res.json()
      msg = err.message || err.error || msg
    } catch {
      /* ignore */
    }
    throw new Error(msg)
  }
  return res.json()
}
