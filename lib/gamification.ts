export interface UserStats {
  totalReps: number
  totalSessions: number
  currentStreak: number
  longestStreak: number
  lastWorkoutDate: string
  badges: Badge[]
  level: number
  experience: number
}

export interface Badge {
  id: string
  name: string
  description: string
  icon: string
  unlockedAt: string
}

const BADGES: Omit<Badge, "unlockedAt">[] = [
  { id: "first_rep", name: "First Rep", description: "Complete your first push-up", icon: "🎯" },
  { id: "perfect_10", name: "Perfect 10", description: "10 perfect reps in a row", icon: "💯" },
  { id: "streak_7", name: "Week Warrior", description: "7-day workout streak", icon: "🔥" },
  { id: "century", name: "Century Club", description: "100 total reps", icon: "💪" },
  { id: "form_master", name: "Form Master", description: "95% form accuracy in a session", icon: "👑" },
]

export class GamificationSystem {
  private static STORAGE_KEY = "fitness_coach_stats"

  static getStats(): UserStats {
    if (typeof window === "undefined") {
      return this.getDefaultStats()
    }

    const stored = localStorage.getItem(this.STORAGE_KEY)
    if (!stored) {
      return this.getDefaultStats()
    }

    try {
      return JSON.parse(stored)
    } catch {
      return this.getDefaultStats()
    }
  }

  static saveStats(stats: UserStats): void {
    if (typeof window === "undefined") return
    localStorage.setItem(this.STORAGE_KEY, JSON.stringify(stats))
  }

  static updateAfterSession(reps: number, formAccuracy: number): UserStats {
    const stats = this.getStats()
    const today = new Date().toDateString()

    // Update basic stats
    stats.totalReps += reps
    stats.totalSessions += 1

    // Update streak
    if (stats.lastWorkoutDate === today) {
      // Same day, don't change streak
    } else if (this.isConsecutiveDay(stats.lastWorkoutDate, today)) {
      stats.currentStreak += 1
      stats.longestStreak = Math.max(stats.longestStreak, stats.currentStreak)
    } else {
      stats.currentStreak = 1
    }

    stats.lastWorkoutDate = today

    // Update experience and level
    const expGained = reps * 10 + (formAccuracy > 0.8 ? 50 : 0)
    stats.experience += expGained
    stats.level = Math.floor(stats.experience / 1000) + 1

    // Check for new badges
    this.checkBadges(stats, reps, formAccuracy)

    this.saveStats(stats)
    return stats
  }

  private static getDefaultStats(): UserStats {
    return {
      totalReps: 0,
      totalSessions: 0,
      currentStreak: 0,
      longestStreak: 0,
      lastWorkoutDate: "",
      badges: [],
      level: 1,
      experience: 0,
    }
  }

  private static isConsecutiveDay(lastDate: string, today: string): boolean {
    if (!lastDate) return true

    const last = new Date(lastDate)
    const current = new Date(today)
    const diffTime = current.getTime() - last.getTime()
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))

    return diffDays === 1
  }

  private static checkBadges(stats: UserStats, reps: number, formAccuracy: number): void {
    const newBadges: Badge[] = []

    // First rep badge
    if (stats.totalReps >= 1 && !stats.badges.find((b) => b.id === "first_rep")) {
      newBadges.push({ ...BADGES.find((b) => b.id === "first_rep")!, unlockedAt: new Date().toISOString() })
    }

    // Perfect 10 badge
    if (reps >= 10 && formAccuracy >= 0.9 && !stats.badges.find((b) => b.id === "perfect_10")) {
      newBadges.push({ ...BADGES.find((b) => b.id === "perfect_10")!, unlockedAt: new Date().toISOString() })
    }

    // Streak badges
    if (stats.currentStreak >= 7 && !stats.badges.find((b) => b.id === "streak_7")) {
      newBadges.push({ ...BADGES.find((b) => b.id === "streak_7")!, unlockedAt: new Date().toISOString() })
    }

    // Century club
    if (stats.totalReps >= 100 && !stats.badges.find((b) => b.id === "century")) {
      newBadges.push({ ...BADGES.find((b) => b.id === "century")!, unlockedAt: new Date().toISOString() })
    }

    // Form master
    if (formAccuracy >= 0.95 && !stats.badges.find((b) => b.id === "form_master")) {
      newBadges.push({ ...BADGES.find((b) => b.id === "form_master")!, unlockedAt: new Date().toISOString() })
    }

    stats.badges.push(...newBadges)
  }

  static getMotivationalMessage(stats: UserStats, reps: number): string {
    const messages = [
      `Level ${stats.level} warrior! ${reps} reps completed! 💪`,
      `${stats.currentStreak} day streak going strong! Keep it up! 🔥`,
      `${stats.totalReps} total reps and counting! You're unstoppable! 🚀`,
      `Einstein didn't discover relativity by skipping pushups — don't slack! 🧠`,
      `${reps} reps closer to greatness! Your future self thanks you! ⭐`,
    ]

    return messages[Math.floor(Math.random() * messages.length)]
  }
}
