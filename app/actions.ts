"use server"

export async function generateMotivationalComment(reps: number, formAccuracy: number, streak: number): Promise<string> {
  const API_KEY = process.env.OPENAI_API_KEY

  // Fallback messages if no API key
  const fallbackMessages = [
    `${reps} reps with ${Math.round(formAccuracy * 100)}% form accuracy! Not bad, but I've seen better from my grandmother! 😏`,
    `${streak} day streak? That's cute. My pet goldfish has a longer attention span! 🐠`,
    `Form accuracy: ${Math.round(formAccuracy * 100)}%. Even a robot could do better... oh wait, I am a robot! 🤖`,
    `${reps} push-ups completed! Your muscles are probably confused by this sudden activity! 💪`,
    `Streak of ${streak} days! At this rate, you might actually become fit... eventually! 🔥`,
  ]

  // If no API key, return sarcastic fallback
  if (!API_KEY) {
    return fallbackMessages[Math.floor(Math.random() * fallbackMessages.length)]
  }

  try {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${API_KEY}`,
      },
      body: JSON.stringify({
        model: "gpt-3.5-turbo",
        messages: [
          {
            role: "system",
            content:
              "You are a sarcastic but motivational fitness coach AI. Give short, witty comments about workout performance. Be encouraging but with a humorous edge.",
          },
          {
            role: "user",
            content: `User completed ${reps} push-ups with ${Math.round(formAccuracy * 100)}% form accuracy and has a ${streak}-day workout streak. Give a short motivational but sarcastic comment.`,
          },
        ],
        max_tokens: 100,
        temperature: 0.8,
      }),
    })

    const data = await response.json()
    return data.choices?.[0]?.message?.content || fallbackMessages[0]
  } catch (error) {
    console.log("AI Coach API failed, using fallback:", error)
    return fallbackMessages[Math.floor(Math.random() * fallbackMessages.length)]
  }
}
