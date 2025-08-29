"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { GamificationSystem, type UserStats } from "@/lib/gamification"
import { useEffect, useState } from "react"

interface GamificationPanelProps {
  stats?: UserStats
}

export function GamificationPanel({ stats: propStats }: GamificationPanelProps) {
  const [stats, setStats] = useState<UserStats | null>(null)

  useEffect(() => {
    if (propStats) {
      setStats(propStats)
    } else {
      setStats(GamificationSystem.getStats())
    }
  }, [propStats])

  if (!stats) return null

  const expToNextLevel = stats.level * 1000 - stats.experience
  const expProgress = ((stats.experience % 1000) / 1000) * 100

  return (
    <div className="space-y-4">
      {/* Level and Experience */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg flex items-center gap-2">
            Level {stats.level} Warrior
            <span className="text-sm font-normal text-muted-foreground">({stats.experience} XP)</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span>Progress to Level {stats.level + 1}</span>
              <span>{expToNextLevel} XP needed</span>
            </div>
            <Progress value={expProgress} className="h-2" />
          </div>
        </CardContent>
      </Card>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="text-2xl font-bold">{stats.totalReps}</div>
            <p className="text-xs text-muted-foreground">Total Reps</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-2xl font-bold">{stats.currentStreak}</div>
            <p className="text-xs text-muted-foreground">Day Streak 🔥</p>
          </CardContent>
        </Card>
      </div>

      {/* Badges */}
      {stats.badges.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-lg">Badges ({stats.badges.length})</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {stats.badges.map((badge) => (
                <Badge key={badge.id} variant="secondary" className="text-xs">
                  {badge.icon} {badge.name}
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
