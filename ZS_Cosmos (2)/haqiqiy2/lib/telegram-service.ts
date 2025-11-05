/**
 * Telegram Service for ZS cosmos
 * Handles communication with the Telegram Bot API
 */

const TELEGRAM_BOT_TOKEN = "8124540521:AAHsAAbklYIoP79bYASvqIepLcSGVMW359Y"
const TELEGRAM_GROUP_ID = "-1002601922331"

export interface TelegramMessage {
  text: string
  parse_mode?: "HTML" | "Markdown" | "MarkdownV2"
}

export class TelegramService {
  private static readonly BASE_URL = `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}`

  /**
   * Sends a message to the configured Telegram group
   * @param message The message to send
   * @returns Promise resolving to success status
   */
  static async sendMessage(message: TelegramMessage): Promise<boolean> {
    try {
      const response = await fetch(`${this.BASE_URL}/sendMessage`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          chat_id: TELEGRAM_GROUP_ID,
          text: message.text,
          parse_mode: message.parse_mode || "HTML",
        }),
      })

      if (!response.ok) {
        const errorData = await response.json()
        console.error("Telegram API error:", errorData)
        return false
      }

      const data = await response.json()
      console.log("Message sent to Telegram successfully:", data)
      return true
    } catch (error) {
      console.error("Error sending message to Telegram:", error)
      return false
    }
  }

  /**
   * Formats a feedback message for Telegram
   * @param feedback The feedback data
   * @returns Formatted HTML message
   */
  static formatFeedbackMessage(feedback: {
    userName: string
    userEmail: string
    rating: number
    category: string
    message: string
    createdAt: any
  }): string {
    const timestamp = feedback.createdAt?.toDate?.()?.toLocaleString() || new Date().toLocaleString()
    const stars = "⭐".repeat(feedback.rating)

    return `
🔔 <b>New Feedback - ZS cosmos</b>

👤 <b>User:</b> ${feedback.userName}
📧 <b>Email:</b> ${feedback.userEmail}
⭐ <b>Rating:</b> ${stars} (${feedback.rating}/5)
📂 <b>Category:</b> ${feedback.category}
🕒 <b>Time:</b> ${timestamp}

💬 <b>Message:</b>
${feedback.message}

---
<i>Sent from ZS cosmos Feedback System</i>
    `.trim()
  }

  /**
   * Sends a feedback notification to Telegram
   * @param feedback The feedback data
   * @returns Promise resolving to success status
   */
  static async sendFeedbackNotification(feedback: {
    userName: string
    userEmail: string
    rating: number
    category: string
    message: string
    createdAt: any
  }): Promise<boolean> {
    const formattedMessage = this.formatFeedbackMessage(feedback)
    return await this.sendMessage({
      text: formattedMessage,
      parse_mode: "HTML",
    })
  }
}
