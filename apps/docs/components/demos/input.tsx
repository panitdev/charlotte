"use client"

import * as React from "react"
import { Mail } from "lucide-react"

import { Input } from "@charlotte-ui/input"

export default function InputDemo() {
  const [email, setEmail] = React.useState("")

  return (
    <div className="w-full max-w-xs">
      <Input
        id="demo-email"
        label="Email"
        type="email"
        value={email}
        onChange={setEmail}
        placeholder="team@example.com"
        hint="Deploy notifications go here."
        icon={<Mail className="size-4" />}
        validate={(v) =>
          /\S+@\S+\.\S+/.test(v) ? null : "Enter a valid email address."
        }
      />
    </div>
  )
}
