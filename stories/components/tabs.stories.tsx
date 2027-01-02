import * as React from "react"
import type { Meta, StoryObj } from "@storybook/react"
import { Code, Eye, History } from "lucide-react"

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@charlotte-ui/tabs"

const meta: Meta<typeof TabsList> = {
  title: "Components/Tabs",
  component: TabsList,
  parameters: { layout: "centered" },
  tags: ["autodocs"],
  argTypes: {
    variant: { control: "inline-radio", options: ["pill", "underline"] },
    size: { control: "inline-radio", options: ["default", "sm"] },
    fullWidth: { control: "boolean" },
  },
}

export default meta
type Story = StoryObj<typeof TabsList>

const triggers = (
  <>
    <TabsTrigger value="preview">Preview</TabsTrigger>
    <TabsTrigger value="code">Code</TabsTrigger>
    <TabsTrigger value="history">Version history</TabsTrigger>
  </>
)

export const Default: Story = {
  render: (args) => (
    <Tabs defaultValue="preview" className="w-96">
      <TabsList {...args}>{triggers}</TabsList>
      <TabsContent value="preview">Preview panel</TabsContent>
      <TabsContent value="code">Code panel</TabsContent>
      <TabsContent value="history">History panel</TabsContent>
    </Tabs>
  ),
}

export const Underline: Story = { ...Default, args: { variant: "underline" } }

export const Small: Story = { ...Default, args: { size: "sm" } }

export const FullWidth: Story = { ...Default, args: { fullWidth: true } }

/**
 * Press the active tab: its thumb blooms into a glass lens. Drag it across the
 * tabs; it takes on the width of the tab it is over and lands on the nearest
 * enabled one, skipping the disabled tab.
 */
export const LiquidGlass: Story = {
  render: () => (
    <Tabs defaultValue="preview">
      <TabsList>
        <TabsTrigger value="preview">
          <Eye /> Preview
        </TabsTrigger>
        <TabsTrigger value="code" disabled>
          <Code /> Code
        </TabsTrigger>
        <TabsTrigger value="history">
          <History /> Version history
        </TabsTrigger>
      </TabsList>
    </Tabs>
  ),
}

const many = Array.from({ length: 12 }, (_, i) => `Section ${i + 1}`)

/** Holding a drag at either edge scrolls the list. */
export const Overflow: Story = {
  render: () => (
    <Tabs defaultValue={many[7]} className="w-80">
      <TabsList>
        {many.map((name) => (
          <TabsTrigger key={name} value={name}>
            {name}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  ),
}

/** Vertical lists always use the underline variant. */
export const Vertical: Story = {
  render: () => (
    <Tabs defaultValue="preview" orientation="vertical" className="w-96">
      <TabsList>{triggers}</TabsList>
      <TabsContent value="preview">Preview panel</TabsContent>
      <TabsContent value="code">Code panel</TabsContent>
      <TabsContent value="history">History panel</TabsContent>
    </Tabs>
  ),
}

/** Changing `value` from outside slides the thumb, like a click. */
export const Controlled: Story = {
  render: () => {
    const [value, setValue] = React.useState("preview")
    return (
      <div className="flex flex-col items-center gap-4">
        <Tabs value={value} onValueChange={setValue}>
          <TabsList>{triggers}</TabsList>
        </Tabs>
        <button
          type="button"
          className="rounded-md border px-2 py-1 text-xs"
          onClick={() => setValue("history")}
        >
          Show history
        </button>
      </div>
    )
  },
}

/** A parent that refuses the change: the thumb returns to the tab it kept. */
export const Rejected: Story = {
  render: () => (
    <Tabs value="preview">
      <TabsList>{triggers}</TabsList>
    </Tabs>
  ),
}

export const RightToLeft: Story = {
  render: () => (
    <Tabs defaultValue="preview" dir="rtl" className="w-52">
      <TabsList>{triggers}</TabsList>
    </Tabs>
  ),
}
