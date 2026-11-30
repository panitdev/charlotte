"use client"

import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@charlotte-ui/select"

export default function SelectDemo() {
  return (
    <Select>
      <SelectTrigger className="max-w-xs" aria-label="Region">
        <SelectValue placeholder="Choose a region" />
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          <SelectLabel>Asia Pacific</SelectLabel>
          <SelectItem value="icn">Seoul</SelectItem>
          <SelectItem value="nrt">Tokyo</SelectItem>
        </SelectGroup>
        <SelectGroup>
          <SelectLabel>Europe</SelectLabel>
          <SelectItem value="fra">Frankfurt</SelectItem>
          <SelectItem value="lhr">London</SelectItem>
        </SelectGroup>
      </SelectContent>
    </Select>
  )
}
