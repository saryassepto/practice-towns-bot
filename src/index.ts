import { makeTownsBot } from '@towns-protocol/bot'
import commands from './commands'

let identityMetadata: any = null

const bot = await makeTownsBot(process.env.APP_PRIVATE_DATA!, process.env.JWT_SECRET!, {
    commands,
})

bot.onSlashCommand('help', async (handler, { channelId }) => {
    await handler.sendMessage(
        channelId,
        '**Available Commands:**\n\n' +
            '• `/help` - Show this help message\n' +
            '• `/time` - Get the current time\n\n' +
            '**Message Triggers:**\n\n' +
            "• Mention me - I'll respond\n" +
            "• React with 👋 - I'll wave back" +
            '• Say "hello" - I\'ll greet you back\n' +
            '• Say "ping" - I\'ll show latency\n' +
            '• Say "react" - I\'ll add a reaction\n',
    )
})

bot.onSlashCommand('time', async (handler, { channelId }) => {
    const currentTime = new Date().toLocaleString()
    await handler.sendMessage(channelId, `Current time: ${currentTime} ⏰`)
})

bot.onSlashCommand('image', async (handler, { channelId, args }) => {
  const prompt = args.text?.trim()

  if (!prompt) {
    await handler.sendMessage(
      channelId,
      '❌ Please provide a prompt.\nExample:\n`/image a dragon flying over mountains`',
    )
    return
  }

  if (prompt.length > 300) {
    await handler.sendMessage(channelId, '❌ Prompt is too long (max 300 characters).')
    return
  }

  await handler.sendMessage(channelId, '🎨 Generating image, please wait...')

  try {
    const imageBytes = await generateImage(prompt)

    await handler.sendImage(channelId, {
      data: imageBytes,
      mimeType: 'image/png',
      filename: 'image.png',
    })
  } catch (err) {
    console.error(err)
    await handler.sendMessage(
      channelId,
      '❌ Failed to generate image. Please try again later.',
    )
  }
})


bot.onMessage(async (handler, { message, channelId, eventId, createdAt }) => {
    if (message.includes('hello')) {
        await handler.sendMessage(channelId, 'Hello there! 👋')
        return
    }
    if (message.includes('ping')) {
        const now = new Date()
        await handler.sendMessage(
            channelId,
            `Pong! 🏓 ${now.getTime() - createdAt.getTime()}ms`,
        )
        return
    }
    if (message.includes('react')) {
        await handler.sendReaction(channelId, eventId, '👍')
        return
    }
})

bot.onReaction(async (handler, { reaction, channelId }) => {
    if (reaction === '👋') {
        await handler.sendMessage(channelId, 'I saw your wave! 👋')
    }
})

async function generateImage(prompt: string): Promise<Uint8Array> {
  const response = await fetch(
    'https://api-inference.huggingface.co/models/stabilityai/stable-diffusion-2',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.HF_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        inputs: prompt,
      }),
    },
  )

  if (!response.ok) {
    throw new Error('Image generation failed')
  }

  const arrayBuffer = await response.arrayBuffer()
  return new Uint8Array(arrayBuffer)
}
bot.onSlashCommand(
  "image",
  {
    description: "Generate an image from a prompt",
    options: [
      {
        name: "prompt",
        description: "Describe the image you want",
        type: "string",
        required: true,
      },
    ],
  },
  async (ctx) => {
    const prompt = ctx.options.prompt as string
    await ctx.reply(`🖼️ Generating image for: "${prompt}"`)
  }
)


const app = bot.start()

;(async () => {
  try {
    identityMetadata = await bot.getIdentityMetadata()
    console.log("Identity metadata loaded")
  } catch (e) {
    console.error("Failed to load identity metadata", e)
  }
})()

// ✅ Bot discovery endpoint (required for public bots)
app.get('/.well-known/agent-metadata.json', (c) => {
  if (!identityMetadata) {
    return c.json({ error: "Metadata not ready" }, 503)
  }
  return c.json(identityMetadata)
})

export default app

