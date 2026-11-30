"use client"

import * as React from "react"

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@charlotte-ui/table"

const services = [
  { name: "api", region: "Seoul", requests: 18240 },
  { name: "worker", region: "Tokyo", requests: 5310 },
  { name: "web", region: "Frankfurt", requests: 40112 },
]

export default function TableDemo() {
  const [direction, setDirection] = React.useState<"asc" | "desc">("desc")
  const rows = [...services].sort((a, b) =>
    direction === "asc" ? a.requests - b.requests : b.requests - a.requests
  )

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Service</TableHead>
          <TableHead>Region</TableHead>
          <TableHead
            align="end"
            sortDirection={direction}
            onSort={() => setDirection(direction === "asc" ? "desc" : "asc")}
          >
            Requests
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => (
          <TableRow key={row.name}>
            <TableCell>{row.name}</TableCell>
            <TableCell>{row.region}</TableCell>
            <TableCell align="end">{row.requests.toLocaleString("en-US")}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
