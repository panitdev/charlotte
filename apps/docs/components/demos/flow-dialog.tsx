"use client"

import * as React from "react"
import { Shield, User } from "lucide-react"

import { Button } from "@charlotte-ui/button"
import { ActionRow, ActionRowGroup } from "@charlotte-ui/labs/action-row"
import {
  FlowDialog,
  FlowDialogBack,
  FlowDialogHeading,
} from "@charlotte-ui/labs/flow-dialog"

export default function FlowDialogDemo() {
  const [open, setOpen] = React.useState(false)
  const [view, setView] = React.useState("root")

  return (
    <>
      <Button
        variant="outline"
        onClick={() => {
          setView("root")
          setOpen(true)
        }}
      >
        Open settings
      </Button>
      <FlowDialog open={open} onOpenChange={setOpen} view={view} title="Settings">
        {view === "root" ? (
          <>
            <FlowDialogHeading
              title="Settings"
              description="Manage your account."
            />
            <ActionRowGroup>
              <ActionRow
                icon={<User />}
                label="Profile"
                chevron
                onSelect={() => setView("profile")}
              />
              <ActionRow
                icon={<Shield />}
                label="Security"
                chevron
                onSelect={() => setView("security")}
              />
            </ActionRowGroup>
          </>
        ) : view === "profile" ? (
          <>
            <FlowDialogHeading
              title="Profile"
              description="This is how you appear to other people."
            />
            <Button fullWidth onClick={() => setView("root")}>
              Save changes
            </Button>
            <FlowDialogBack onClick={() => setView("root")} />
          </>
        ) : (
          <>
            <FlowDialogHeading
              title="Security"
              description="Two-factor is on for this account."
            />
            <FlowDialogBack onClick={() => setView("root")} />
          </>
        )}
      </FlowDialog>
    </>
  )
}
