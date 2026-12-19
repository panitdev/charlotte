"use client"

import * as React from "react"

import {
  AgentChatComposer,
  AgentChatLog,
  AgentChatTurn,
  AgentReply,
  AgentUserMessage,
  useSendMotion,
} from "@charlotte-ui/labs/agent-chat"

function reply(message: string) {
  if (/study/i.test(message)) return "Try the reading room for a quiet place to study."
  if (/reading room/i.test(message))
    return "The reading room is on the second floor, just past the stairs."
  if (/open|hours/i.test(message))
    return "The library opens at 9 am on weekdays and 10 am on Saturdays. It's closed on Sundays."
  return "Try asking about opening hours or where to find the reading room."
}

export default function AgentChatDemo() {
  const log = React.useRef<HTMLDivElement>(null)
  const follow = React.useRef<{ toEnd: () => void }>(null)
  const composer = React.useRef<HTMLTextAreaElement>(null)
  const { capture, landing } = useSendMotion(log, composer)
  const [messages, setMessages] = React.useState([
    "Where can I study?",
    "Which floor is the reading room on?",
    "When does the library open?",
  ])
  const [length, setLength] = React.useState(0)
  const last = messages.length - 1
  const answer = reply(messages[last])
  const streaming = length < answer.length

  React.useEffect(() => {
    if (landing || !streaming) return
    const timer = setTimeout(() => setLength(length + 5), length ? 140 : 900)
    return () => clearTimeout(timer)
  }, [landing, length, streaming])

  return (
    <div className="flex h-80 w-full max-w-md flex-col">
      <AgentChatLog ref={log} followRef={follow}>
        {messages.map((message, i) => (
          <React.Fragment key={i}>
            <AgentUserMessage text={message} />
            {i < last ? (
              <AgentChatTurn>
                <AgentReply text={reply(message)} />
              </AgentChatTurn>
            ) : !landing ? (
              <AgentChatTurn fresh>
                <AgentReply
                  fresh
                  streaming={streaming}
                  text={length ? answer.slice(0, length) : undefined}
                />
              </AgentChatTurn>
            ) : null}
          </React.Fragment>
        ))}
      </AgentChatLog>
      <AgentChatComposer
        ref={composer}
        defaultValue="Where is the reading room?"
        sending={streaming}
        onSend={(text) => {
          follow.current?.toEnd()
          capture(text)
          setMessages([...messages, text])
          setLength(0)
        }}
      />
    </div>
  )
}
