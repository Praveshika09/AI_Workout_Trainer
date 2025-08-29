export class AICoach {
  static getSarcasticFallback(scenario: "dog" | "empty" | "object"): string {
    const messages = {
      dog: [
        "Nice try, but that's a ruff form 🐶",
        "I said push-ups, not pup-ups! 🐕",
        "Your dog has better form than most humans! 🦴",
      ],
      empty: [
        "You can't ghost your workout! 👻",
        "Invisible push-ups don't count! 🫥",
        "I see you're practicing the art of not being there! 🎭",
      ],
      object: [
        "That's not a human! Unless you've evolved... 🤖",
        "I'm looking for a person, not a... whatever that is! 👽",
        "Nice try, but inanimate objects don't need fitness coaching! 🪑",
      ],
    }

    const scenarioMessages = messages[scenario]
    return scenarioMessages[Math.floor(Math.random() * scenarioMessages.length)]
  }

  static getMotivationalFallback(reps: number, formAccuracy: number, streak: number): string {
    const fallbackMessages = [
      `${reps} reps with ${Math.round(formAccuracy * 100)}% form accuracy! Not bad, but I've seen better from my grandmother! 😏`,
      `${streak} day streak? That's cute. My pet goldfish has a longer attention span! 🐠`,
      `Form accuracy: ${Math.round(formAccuracy * 100)}%. Even a robot could do better... oh wait, I am a robot! 🤖`,
      `${reps} push-ups completed! Your muscles are probably confused by this sudden activity! 💪`,
      `Streak of ${streak} days! At this rate, you might actually become fit... eventually! 🔥`,
    ]

    return fallbackMessages[Math.floor(Math.random() * fallbackMessages.length)]
  }
}
