import { readFile } from "node:fs/promises"
import path from "node:path"

import { ServerCodeBlock } from "fumadocs-ui/components/codeblock.rsc"
import { Tab, Tabs } from "fumadocs-ui/components/tabs"

import ActionRowDemo from "./demos/action-row"
import AgentChatDemo from "./demos/agent-chat"
import AgentRunDemo from "./demos/agent-run"
import AlertDialogDemo from "./demos/alert-dialog"
import AmbientBackgroundDemo from "./demos/ambient-background"
import ButtonLoading from "./demos/button-loading"
import ButtonSizes from "./demos/button-sizes"
import ButtonVariants from "./demos/button-variants"
import CardDemo from "./demos/card"
import CheckboxDemo from "./demos/checkbox"
import CollapsibleDemo from "./demos/collapsible"
import CommandDrawerDemo from "./demos/command-drawer"
import DialogDemo from "./demos/dialog"
import DropdownMenuDemo from "./demos/dropdown-menu"
import FlowDialogDemo from "./demos/flow-dialog"
import InputDemo from "./demos/input"
import LabelDemo from "./demos/label"
import SelectDemo from "./demos/select"
import SidebarDemo from "./demos/sidebar"
import StreamTextDemo from "./demos/stream-text"
import SwitchDemo from "./demos/switch"
import TableDemo from "./demos/table"
import TabsDemo from "./demos/tabs"
import TabsIcons from "./demos/tabs-icons"
import TabsOverflow from "./demos/tabs-overflow"
import TabsUnderline from "./demos/tabs-underline"
import TextareaDemo from "./demos/textarea"

/** Keys are file names in `./demos`: the preview and the code share one file. */
const demos = {
  "button-loading": ButtonLoading,
  "button-sizes": ButtonSizes,
  "button-variants": ButtonVariants,
  "card": CardDemo,
  "checkbox": CheckboxDemo,
  "dialog": DialogDemo,
  "alert-dialog": AlertDialogDemo,
  "dropdown-menu": DropdownMenuDemo,
  "input": InputDemo,
  "label": LabelDemo,
  "select": SelectDemo,
  "switch": SwitchDemo,
  "table": TableDemo,
  "tabs": TabsDemo,
  "tabs-icons": TabsIcons,
  "tabs-overflow": TabsOverflow,
  "tabs-underline": TabsUnderline,
  "textarea": TextareaDemo,
  "action-row": ActionRowDemo,
  "agent-chat": AgentChatDemo,
  "agent-run": AgentRunDemo,
  "ambient-background": AmbientBackgroundDemo,
  "collapsible": CollapsibleDemo,
  "command-drawer": CommandDrawerDemo,
  "flow-dialog": FlowDialogDemo,
  "sidebar": SidebarDemo,
  "stream-text": StreamTextDemo,
}

export async function ComponentPreview({ name }: { name: keyof typeof demos }) {
  const Demo = demos[name]
  if (!Demo) throw new Error(`Unknown demo: ${name}`)

  // Read at build time; the site is exported statically.
  const code = await readFile(
    path.join(process.cwd(), "components/demos", `${name}.tsx`),
    "utf8"
  )

  return (
    <Tabs items={["Preview", "Code"]}>
      <Tab value="Preview">
        <div className="not-prose flex min-h-40 items-center justify-center rounded-lg bg-background p-6 text-foreground">
          <Demo />
        </div>
      </Tab>
      <Tab value="Code">
        <ServerCodeBlock lang="tsx" code={code.trimEnd()} />
      </Tab>
    </Tabs>
  )
}
