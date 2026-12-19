import * as React from "react"
import type { Meta, StoryObj } from "@storybook/react"
import { CircleAlert, CircleCheck, FileText, TriangleAlert } from "lucide-react"

import { Button } from "@charlotte-ui/button"
import {
  AgentApproval,
  AgentChatComposer,
  AgentChatEmpty,
  AgentChatError,
  AgentChatLog,
  AgentChatTurn,
  AgentNotice,
  AgentQuote,
  AgentReply,
  AgentThreadLink,
  AgentUserMessage,
  useSendMotion,
  type AgentChatLabels,
  type AgentChatLogProps,
} from "@charlotte-ui/labs/agent-chat"
import { streamWords } from "@charlotte-ui/labs/stream-text"

const meta: Meta<typeof AgentChatLog> = {
  title: "Labs/Agent Chat",
  component: AgentChatLog,
  parameters: { layout: "padded" },
  tags: ["autodocs"],
  decorators: [
    (Story) => (
      <div className="mx-auto flex h-[480px] max-w-xl flex-col">
        <Story />
      </div>
    ),
  ],
}

export default meta
type Story = StoryObj<typeof AgentChatLog>

const question = "What changed in the docs?"
const followUp = "How do I preview it?"
const suggestions = [question, followUp]
const summary =
  "The new Agent Chat page has a live example and a props table. You can send a message in the preview, then switch to the Code tab to see how it works."

/** The active turn advances independently of any messages added to the queue. */
function Chat({
  initial = [],
  draft,
  empty,
  labels,
  children,
  ...props
}: AgentChatLogProps & {
  initial?: string[]
  draft?: string
  empty?: boolean
  labels?: AgentChatLabels
}) {
  const log = React.useRef<HTMLDivElement>(null)
  const follow = React.useRef<{ toEnd: () => void }>(null)
  const composer = React.useRef<HTMLTextAreaElement>(null)
  const { capture, landing } = useSendMotion(log, composer)
  const [messages, setMessages] = React.useState(initial)
  const [active, setActive] = React.useState(0)
  const [answers, setAnswers] = React.useState<string[]>([])
  const prompt = messages[active]
  const text = answers[active]
  const answer =
    labels === korean
      ? "문서에서 예제를 확인할 수 있어요."
      : prompt === followUp
        ? "Run bun run docs:dev and open Agent Chat under Labs in the sidebar."
        : summary

  React.useEffect(() => {
    if (!prompt || landing) return
    const timer = setTimeout(
      () => {
        const next = answer.slice(0, (text?.length ?? 0) + 5)
        setAnswers((previous) => [...previous.slice(0, active), next])
        if (next === answer) setActive(active + 1)
      },
      text ? 120 : 1000,
    )
    return () => clearTimeout(timer)
  }, [active, answer, landing, prompt, text])

  const stop = () => {
    setAnswers((previous) => [
      ...previous.slice(0, active),
      text ?? (labels === korean ? "중지됨" : "Stopped."),
    ])
    setActive(active + 1)
  }

  const send = (message: string) => {
    follow.current?.toEnd()
    capture(message, !prompt)
    setMessages((previous) => [...previous, message])
  }

  return (
    <>
      <AgentChatLog {...props} labels={labels} ref={log} followRef={follow}>
        {children}
        {empty && !messages.length && <AgentChatEmpty suggestions={suggestions} onPick={send} />}
        {messages.map((message, i) => (
          <React.Fragment key={i}>
            <AgentUserMessage text={message} queued={i > active} />
            {(i < active || (i === active && !landing)) && (
              <AgentChatTurn fresh>
                <AgentReply fresh streaming={i === active} text={answers[i]} labels={labels} />
              </AgentChatTurn>
            )}
          </React.Fragment>
        ))}
      </AgentChatLog>
      <AgentChatComposer
        ref={composer}
        defaultValue={draft}
        labels={labels}
        onSend={send}
        onStop={prompt ? stop : undefined}
      />
    </>
  )
}

/** A restored conversation shows every row immediately. */
export const History: Story = {
  render: (args) => (
    <Chat {...args}>
      <AgentUserMessage text={question} />
      <AgentChatTurn>
        <AgentReply text={summary} />
      </AgentChatTurn>
      <AgentUserMessage text="Where is the new page?" />
      <AgentChatTurn>
        <AgentReply text="Under Labs, just above Agent Run." />
      </AgentChatTurn>
    </Chat>
  ),
}

function JumpExample(props: AgentChatLogProps) {
  const [turns, setTurns] = React.useState(10)
  return (
    <>
      <AgentChatLog {...props}>
        {Array.from({ length: turns }, (_, i) => (
          <AgentChatTurn key={i}>
            <AgentReply text={`Revision ${i + 1}. ${summary}`} />
          </AgentChatTurn>
        ))}
      </AgentChatLog>
      <Button variant="outline" onClick={() => setTurns((n) => n + 1)}>
        Add a reply
      </Button>
    </>
  )
}

/** Scroll up, add two replies, then use the down arrow to read them and resume following. */
export const JumpToLatest: Story = {
  render: (args) => <JumpExample {...args} />,
}

/**
 * Watch thinking give way to typing and then the answer. Send the draft to see
 * the flight. Emulate prefers-reduced-motion: reduce in browser devtools and
 * reload to check the same exchange without motion.
 */
export const Streaming: Story = {
  render: (args) => <Chat {...args} initial={[question]} draft={followUp} />,
}

/** The follow-up waits below the growing reply. Send another to add to the queue. */
export const Queued: Story = {
  render: (args) => <Chat {...args} initial={[question, followUp]} />,
}

function Approval({ saving, ...props }: AgentChatLogProps & { saving?: boolean }) {
  const [decision, setDecision] = React.useState<string>()
  return (
    <Chat {...props}>
      <AgentUserMessage text="Add the new page to the sidebar." />
      <AgentChatTurn>
        {decision ? (
          <AgentReply text={decision} />
        ) : (
          <AgentApproval
            title="Edit meta.json"
            reason="Insert Agent Chat before Agent Run in the Labs section."
            disabled={saving}
            onApprove={() => setDecision("Added Agent Chat to the sidebar.")}
            onReject={() => setDecision("I left the sidebar unchanged.")}
          >
            <pre>{'+ "labs/agent-chat",'}</pre>
          </AgentApproval>
        )}
      </AgentChatTurn>
    </Chat>
  )
}

export const ApprovalWaiting: Story = {
  render: (args) => <Approval {...args} />,
}

/** Disable both actions until the decision has been saved. */
export const ApprovalSaving: Story = {
  render: (args) => <Approval {...args} saving />,
}

/** Tone colors the icon while the text stays muted. */
export const Notices: Story = {
  render: (args) => (
    <Chat {...args}>
      <AgentUserMessage text="Check the links on the new page." />
      <AgentChatTurn>
        <AgentNotice icon={<FileText size={16} />}>Read agent-chat.mdx</AgentNotice>
        <AgentNotice tone="success" icon={<CircleCheck size={16} />}>
          12 links passed
        </AgentNotice>
        <AgentNotice tone="warning" icon={<TriangleAlert size={16} />}>
          One redirect
        </AgentNotice>
        <AgentNotice tone="error" icon={<CircleAlert size={16} />}>
          One broken link
        </AgentNotice>
      </AgentChatTurn>
    </Chat>
  ),
}

/** Quotes shorter than 400 characters open by default. */
export const ShortQuote: Story = {
  render: (args) => (
    <Chat {...args}>
      <AgentQuote text="Move the example above the props table." />
      <AgentUserMessage text="Is that done?" />
      <AgentChatTurn>
        <AgentReply text="Yes, the example is under Usage now." />
      </AgentChatTurn>
    </Chat>
  ),
}

export const LongQuote: Story = {
  render: (args) => (
    <Chat {...args}>
      <AgentQuote
        summary="Review notes"
        text="Move the example above the props table so readers can try it before they start looking up individual options. Keep the send button in view as the conversation grows. If someone scrolls up to read an earlier message, let them stay there while the rest of the answer arrives. Once they scroll back to the bottom, the log should follow new messages again. Check the same flow on a narrow screen where the answer wraps to several lines."
      />
      <AgentUserMessage text="What should I test on mobile?" />
      <AgentChatTurn>
        <AgentReply text="Scroll up during a reply, rotate the phone and check that the same message stays in view." />
      </AgentChatTurn>
    </Chat>
  ),
}

export const ThreadLinks: Story = {
  render: (args) => (
    <Chat {...args}>
      <AgentChatTurn>
        <AgentReply text="I split the review into three threads." />
        <AgentThreadLink href="#copy" title="Copy" />
        <AgentThreadLink href="#layout" title="Mobile layout" status="Resolved" />
        <AgentThreadLink href="#keyboard" title="Keyboard navigation" unread />
      </AgentChatTurn>
    </Chat>
  ),
}

export const Retry: Story = {
  render: (args) => {
    const [retry, setRetry] = React.useState(false)
    return retry ? (
      <Chat {...args} initial={[question]} />
    ) : (
      <Chat {...args} key="error">
        <AgentUserMessage text={question} />
        <AgentChatError message="The connection timed out." onRetry={() => setRetry(true)} />
      </Chat>
    )
  },
}

/** Picking a suggestion sends it through the same handler as the composer. */
export const Empty: Story = {
  render: (args) => <Chat {...args} empty />,
}

const korean: AgentChatLabels = {
  thinking: "생각 중",
  responding: "답변 중",
  placeholder: "메시지를 입력하세요",
  send: "보내기",
  stop: "중지",
}

export const CustomLabels: Story = {
  args: { accent: "#a855f7" },
  render: (args) => <Chat {...args} labels={korean} initial={["예제는 어디에 있나요?"]} />,
}

/** A small inline renderer handles bold text and code in the paced prefix. */
export const Markdown: Story = {
  render: (args) => (
    <Chat {...args}>
      <AgentUserMessage text={followUp} />
      <AgentChatTurn fresh>
        <AgentReply
          fresh
          text="Run `bun run docs:dev` and open **Agent Chat** under **Labs**."
          render={(text) =>
            text
              .split(/(\*\*[^*]+\*\*|`[^`]+`)/)
              .map((part, i) =>
                i % 2 === 0 ? (
                  <React.Fragment key={i}>{streamWords(part)}</React.Fragment>
                ) : part.startsWith("`") ? (
                  <code key={i}>{part.slice(1, -1)}</code>
                ) : (
                  <strong key={i}>{streamWords(part.slice(2, -2))}</strong>
                ),
              )
          }
        />
      </AgentChatTurn>
    </Chat>
  ),
}
