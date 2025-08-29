"use client"

import { useState, useEffect, useRef } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Terminal, X, Minimize2, Maximize2 } from "lucide-react"

interface LogEntry {
  timestamp: string
  level: "info" | "error" | "warn" | "debug"
  message: string
}

export function DebugTerminal() {
  const [logs, setLogs] = useState<LogEntry[]>([])
  const [isMinimized, setIsMinimized] = useState(false)
  const [isVisible, setIsVisible] = useState(true)
  const scrollAreaRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    // Capture console logs
    const originalLog = console.log
    const originalError = console.error
    const originalWarn = console.warn

    const addLog = (level: LogEntry["level"], ...args: any[]) => {
      const message = args
        .map((arg) => (typeof arg === "object" ? JSON.stringify(arg, null, 2) : String(arg)))
        .join(" ")

      const logEntry: LogEntry = {
        timestamp: new Date().toLocaleTimeString(),
        level,
        message,
      }

      setLogs((prev) => [...prev.slice(-99), logEntry]) // Keep last 100 logs
    }

    console.log = (...args) => {
      originalLog(...args)
      addLog("info", ...args)
    }

    console.error = (...args) => {
      originalError(...args)
      addLog("error", ...args)
    }

    console.warn = (...args) => {
      originalWarn(...args)
      addLog("warn", ...args)
    }

    // Add initial log
    addLog("info", "Debug terminal initialized")

    return () => {
      console.log = originalLog
      console.error = originalError
      console.warn = originalWarn
    }
  }, [])

  useEffect(() => {
    // Auto-scroll to bottom
    if (scrollAreaRef.current) {
      const scrollElement = scrollAreaRef.current.querySelector("[data-radix-scroll-area-viewport]")
      if (scrollElement) {
        scrollElement.scrollTop = scrollElement.scrollHeight
      }
    }
  }, [logs])

  const clearLogs = () => {
    setLogs([])
    console.log("Debug terminal cleared")
  }

  const getLevelColor = (level: LogEntry["level"]) => {
    switch (level) {
      case "error":
        return "text-red-400"
      case "warn":
        return "text-yellow-400"
      case "debug":
        return "text-blue-400"
      default:
        return "text-green-400"
    }
  }

  if (!isVisible) return null

  return (
    <Card className="fixed bottom-4 right-4 w-96 max-w-[calc(100vw-2rem)] bg-black/90 border-gray-700 text-white z-50">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm flex items-center gap-2">
            <Terminal className="h-4 w-4" />
            Debug Terminal
          </CardTitle>
          <div className="flex gap-1">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setIsMinimized(!isMinimized)}
              className="h-6 w-6 p-0 text-gray-400 hover:text-white"
            >
              {isMinimized ? <Maximize2 className="h-3 w-3" /> : <Minimize2 className="h-3 w-3" />}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setIsVisible(false)}
              className="h-6 w-6 p-0 text-gray-400 hover:text-white"
            >
              <X className="h-3 w-3" />
            </Button>
          </div>
        </div>
      </CardHeader>

      {!isMinimized && (
        <CardContent className="pt-0">
          <div className="flex gap-2 mb-2">
            <Button
              variant="outline"
              size="sm"
              onClick={clearLogs}
              className="h-6 text-xs bg-gray-800 border-gray-600 text-gray-300 hover:bg-gray-700"
            >
              Clear
            </Button>
            <span className="text-xs text-gray-400 flex items-center">{logs.length} entries</span>
          </div>

          <ScrollArea className="h-48 w-full" ref={scrollAreaRef}>
            <div className="space-y-1 font-mono text-xs">
              {logs.map((log, index) => (
                <div key={index} className="flex gap-2">
                  <span className="text-gray-500 shrink-0">{log.timestamp}</span>
                  <span className={`shrink-0 ${getLevelColor(log.level)}`}>[{log.level.toUpperCase()}]</span>
                  <span className="text-gray-300 break-all">{log.message}</span>
                </div>
              ))}
              {logs.length === 0 && <div className="text-gray-500 text-center py-4">No logs yet...</div>}
            </div>
          </ScrollArea>
        </CardContent>
      )}
    </Card>
  )
}
