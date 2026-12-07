import * as React from "react"
import type { Meta, StoryObj } from "@storybook/react"

import { Checkbox, type CheckedState } from "@charlotte-ui/checkbox"
import { Label } from "@charlotte-ui/label"
import { Switch } from "@charlotte-ui/switch"

const meta: Meta<typeof Checkbox> = {
  title: "Components/Checkbox",
  component: Checkbox,
  parameters: { layout: "centered" },
  tags: ["autodocs"],
  argTypes: {
    size: { control: "inline-radio", options: ["default", "sm"] },
    disabled: { control: "boolean" },
    checked: { control: "inline-radio", options: [false, true, "indeterminate"] },
  },
}

export default meta
type Story = StoryObj<typeof Checkbox>

export const Default: Story = {
  args: { defaultChecked: true },
}

/** `default` is 20px, the switch's height; `sm` is 16px, the small switch's. */
export const Sizes: Story = {
  render: () => (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-4">
        <Checkbox size="sm" defaultChecked />
        <Checkbox size="sm" />
        <Switch size="sm" defaultChecked />
      </div>
      <div className="flex items-center gap-4">
        <Checkbox defaultChecked />
        <Checkbox />
        <Switch defaultChecked />
      </div>
    </div>
  ),
}

/**
 * Press and hold: a round glass lens blooms out of the box, past its corners.
 * Drag a little and it leans after the pointer. The colourful backdrop shows the glass picking
 * up what's behind it.
 */
export const LiquidGlass: Story = {
  render: () => (
    <div className="grid place-items-center rounded-3xl bg-[radial-gradient(60%_80%_at_20%_30%,#ff9f0a,transparent_60%),radial-gradient(50%_70%_at_80%_70%,#5e5ce6,transparent_60%),radial-gradient(60%_60%_at_60%_20%,#ff375f,transparent_55%),linear-gradient(135deg,#64d2ff,#30d158)] px-24 py-16">
      <div className="scale-[3]">
        <Checkbox defaultChecked />
      </div>
    </div>
  ),
}

/** A parent that is partly checked shows a dash. */
export const Indeterminate: Story = {
  render: () => {
    const items = ["Email", "Push", "SMS"]
    const [picked, setPicked] = React.useState(["Email"])
    const all: CheckedState =
      picked.length === items.length ? true : picked.length > 0 ? "indeterminate" : false
    return (
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-3">
          <Checkbox
            id="all"
            checked={all}
            onCheckedChange={(next) => setPicked(next === true ? items : [])}
          />
          <Label htmlFor="all">All notifications</Label>
        </div>
        {items.map((item) => (
          <div key={item} className="flex items-center gap-3 ps-6">
            <Checkbox
              id={item}
              checked={picked.includes(item)}
              onCheckedChange={(next) =>
                setPicked((prev) =>
                  next === true ? [...prev, item] : prev.filter((i) => i !== item)
                )
              }
            />
            <Label htmlFor={item}>{item}</Label>
          </div>
        ))}
      </div>
    )
  },
}

export const Disabled: Story = {
  render: () => (
    <div className="flex items-center gap-4">
      <Checkbox disabled />
      <Checkbox disabled defaultChecked />
      <Checkbox disabled checked="indeterminate" />
    </div>
  ),
}

export const Invalid: Story = {
  render: () => (
    <div className="flex items-center gap-3">
      <Checkbox id="terms" aria-invalid />
      <Label htmlFor="terms">Accept the terms</Label>
    </div>
  ),
}

export const InForm: Story = {
  render: () => (
    <form
      className="flex items-center gap-3"
      onSubmit={(event) => {
        event.preventDefault()
        const data = new FormData(event.currentTarget)
        // eslint-disable-next-line no-console
        console.log("newsletter:", data.get("newsletter"))
      }}
    >
      <Checkbox id="newsletter" name="newsletter" value="yes" defaultChecked />
      <Label htmlFor="newsletter">Newsletter</Label>
      <button type="submit" className="rounded-md border px-2 py-1 text-xs">
        Submit
      </button>
    </form>
  ),
}
