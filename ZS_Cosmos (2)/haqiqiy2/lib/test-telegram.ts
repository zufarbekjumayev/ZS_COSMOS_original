import { TelegramService } from "./telegram-service"

/**
 * Test function to verify Telegram integration
 * This can be called from the browser console for testing
 */
export async function testTelegramIntegration() {
  console.log("Testing Telegram integration...")

  try {
    const result = await TelegramService.sendFeedbackNotification({
      userName: "Test User",
      userEmail: "test@example.com",
      rating: 5,
      category: "test",
      message: "This is a test message from ZS cosmos. If you're seeing this, the Telegram integration is working!",
      createdAt: { toDate: () => new Date() },
    })

    if (result) {
      console.log("✅ Telegram test successful! Message sent to group.")
      return true
    } else {
      console.error("❌ Telegram test failed. Message not sent.")
      return false
    }
  } catch (error) {
    console.error("❌ Telegram test error:", error)
    return false
  }
}

// Make the test function available globally for browser console testing
if (typeof window !== "undefined") {
  ;(window as any).testTelegramIntegration = testTelegramIntegration
}
