"use client"

import * as React from "react"

import { Checkbox, type CheckedState } from "@charlotte-ui/checkbox"
import { Label } from "@charlotte-ui/label"

const toppings = ["Cheese", "Basil", "Olives"]

export default function CheckboxDemo() {
  const [picked, setPicked] = React.useState(["Cheese"])
  const all: CheckedState =
    picked.length === toppings.length ? true : picked.length > 0 ? "indeterminate" : false

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <Checkbox
          id="demo-all"
          checked={all}
          onCheckedChange={(next) => setPicked(next === true ? toppings : [])}
        />
        <Label htmlFor="demo-all">All toppings</Label>
      </div>
      {toppings.map((topping) => (
        <div key={topping} className="flex items-center gap-3 ps-6">
          <Checkbox
            id={`demo-${topping}`}
            size="sm"
            checked={picked.includes(topping)}
            onCheckedChange={(next) =>
              setPicked((prev) =>
                next === true ? [...prev, topping] : prev.filter((t) => t !== topping)
              )
            }
          />
          <Label htmlFor={`demo-${topping}`}>{topping}</Label>
        </div>
      ))}
      <div className="flex items-center gap-3">
        <Checkbox id="demo-disabled" disabled defaultChecked />
        <Label htmlFor="demo-disabled">Disabled</Label>
      </div>
    </div>
  )
}
