import { doc, updateDoc, serverTimestamp } from "firebase/firestore"
import { db } from "@/lib/firebase"
import type { User } from "firebase/auth"

class OnlineStatusManager {
  private user: User | null = null
  private unsubscribers: (() => void)[] = []
  private heartbeatInterval: NodeJS.Timeout | null = null
  private isInitialized = false

  async initialize(user: User) {
    if (this.isInitialized && this.user?.uid === user.uid) {
      return // Already initialized for this user
    }

    this.cleanup() // Clean up any existing listeners
    this.user = user
    this.isInitialized = true

    try {
      // Set user as online immediately
      await this.setOnlineStatus(true)

      // Set up real-time presence using Realtime Database for better reliability
      await this.setupRealtimePresence()

      // Set up periodic heartbeat
      this.setupHeartbeat()

      // Set up visibility change listeners
      this.setupVisibilityListeners()

      // Set up beforeunload listener
      this.setupBeforeUnloadListener()

      console.log("Online status manager initialized for user:", user.uid)
    } catch (error) {
      console.error("Error initializing online status manager:", error)
    }
  }

  private async setupRealtimePresence() {
    if (!this.user) return

    try {
      // Note: For this demo, we'll use Firestore only since Realtime Database requires additional setup
      // In a production app, you'd want to use Firebase Realtime Database for presence

      // Set up periodic status updates
      const updateStatus = async () => {
        if (this.user && !document.hidden) {
          await this.setOnlineStatus(true)
        }
      }

      // Update status every 30 seconds
      this.heartbeatInterval = setInterval(updateStatus, 30000)
    } catch (error) {
      console.error("Error setting up realtime presence:", error)
    }
  }

  private setupHeartbeat() {
    // Clear any existing heartbeat
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval)
    }

    // Set up heartbeat every 30 seconds
    this.heartbeatInterval = setInterval(async () => {
      if (this.user && !document.hidden) {
        try {
          await this.setOnlineStatus(true)
        } catch (error) {
          console.error("Error in heartbeat:", error)
        }
      }
    }, 30000)
  }

  private setupVisibilityListeners() {
    const handleVisibilityChange = async () => {
      if (!this.user) return

      try {
        if (document.hidden) {
          await this.setOnlineStatus(false)
        } else {
          await this.setOnlineStatus(true)
        }
      } catch (error) {
        console.error("Error handling visibility change:", error)
      }
    }

    const handleFocus = async () => {
      if (this.user) {
        try {
          await this.setOnlineStatus(true)
        } catch (error) {
          console.error("Error handling focus:", error)
        }
      }
    }

    const handleBlur = async () => {
      if (this.user) {
        try {
          // Don't immediately set offline on blur, wait a bit
          setTimeout(async () => {
            if (document.hidden && this.user) {
              await this.setOnlineStatus(false)
            }
          }, 5000)
        } catch (error) {
          console.error("Error handling blur:", error)
        }
      }
    }

    document.addEventListener("visibilitychange", handleVisibilityChange)
    window.addEventListener("focus", handleFocus)
    window.addEventListener("blur", handleBlur)

    // Store unsubscribers
    this.unsubscribers.push(
      () => document.removeEventListener("visibilitychange", handleVisibilityChange),
      () => window.removeEventListener("focus", handleFocus),
      () => window.removeEventListener("blur", handleBlur),
    )
  }

  private setupBeforeUnloadListener() {
    const handleBeforeUnload = async () => {
      if (this.user) {
        try {
          // Use sendBeacon for reliable offline status update
          const data = JSON.stringify({
            userId: this.user.uid,
            online: false,
            timestamp: Date.now(),
          })

          if (navigator.sendBeacon) {
            // In a real app, you'd send this to your server endpoint
            // For now, we'll just set the status directly
            await this.setOnlineStatus(false)
          } else {
            await this.setOnlineStatus(false)
          }
        } catch (error) {
          console.error("Error in beforeunload:", error)
        }
      }
    }

    window.addEventListener("beforeunload", handleBeforeUnload)
    this.unsubscribers.push(() => window.removeEventListener("beforeunload", handleBeforeUnload))
  }

  async setOnlineStatus(isOnline: boolean) {
    if (!this.user) return

    try {
      await updateDoc(doc(db, "users", this.user.uid), {
        online: isOnline,
        lastSeen: serverTimestamp(),
      })
    } catch (error) {
      console.error("Error updating online status:", error)
      throw error
    }
  }

  async setOffline() {
    if (this.user) {
      try {
        await this.setOnlineStatus(false)
      } catch (error) {
        console.error("Error setting offline status:", error)
      }
    }
  }

  cleanup() {
    // Clear heartbeat
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval)
      this.heartbeatInterval = null
    }

    // Remove all event listeners
    this.unsubscribers.forEach((unsubscribe) => unsubscribe())
    this.unsubscribers = []

    // Set user offline if we have a user
    if (this.user) {
      this.setOffline().catch(console.error)
    }

    this.user = null
    this.isInitialized = false
  }
}

// Export singleton instance
export const onlineStatusManager = new OnlineStatusManager()
