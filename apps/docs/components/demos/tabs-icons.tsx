"use client"

import { Code, Eye, History, LayoutGrid, List, Table } from "lucide-react"

import { Tabs, TabsList, TabsTrigger } from "@charlotte-ui/tabs"

export default function TabsIcons() {
  return (
    <div className="flex flex-wrap items-center justify-center gap-6">
      <Tabs defaultValue="preview">
        <TabsList aria-label="Build">
          <TabsTrigger value="preview">
            <Eye /> Preview
          </TabsTrigger>
          <TabsTrigger value="code">
            <Code /> Code
          </TabsTrigger>
          <TabsTrigger value="history">
            <History /> History
          </TabsTrigger>
        </TabsList>
      </Tabs>
      <Tabs defaultValue="grid">
        <TabsList aria-label="Layout">
          <TabsTrigger value="grid" aria-label="Grid">
            <LayoutGrid />
          </TabsTrigger>
          <TabsTrigger value="list" aria-label="List">
            <List />
          </TabsTrigger>
          <TabsTrigger value="table" aria-label="Table">
            <Table />
          </TabsTrigger>
        </TabsList>
      </Tabs>
    </div>
  )
}
