"use client"

import { LogOut, Shield, User } from "lucide-react"

import { ActionRow, ActionRowGroup } from "@charlotte-ui/labs/action-row"

export default function ActionRowDemo() {
  return (
    <div className="flex w-full max-w-sm flex-col gap-4">
      <ActionRowGroup>
        <ActionRow
          icon={<User />}
          label="Account"
          description="Name, username, and email"
          chevron
        />
        <ActionRow
          icon={<Shield />}
          label="Security"
          description="Password and two-factor"
          chevron
        />
      </ActionRowGroup>
      <ActionRowGroup>
        <ActionRow icon={<LogOut />} label="Sign out" destructive />
      </ActionRowGroup>
    </div>
  )
}
