"use client"

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@charlotte-ui/tabs"

const regions = ["Seoul", "Tokyo", "Singapore", "Frankfurt", "London", "Virginia", "Oregon"]

export default function TabsOverflow() {
  return (
    <Tabs defaultValue="Seoul" className="w-full max-w-xs">
      <TabsList>
        {regions.map((region) => (
          <TabsTrigger key={region} value={region}>
            {region}
          </TabsTrigger>
        ))}
      </TabsList>
      {regions.map((region) => (
        <TabsContent key={region} value={region} className="text-sm">
          Deployments in {region}.
        </TabsContent>
      ))}
    </Tabs>
  )
}
