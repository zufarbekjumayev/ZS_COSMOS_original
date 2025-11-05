"use client"

import { useEffect, useState } from "react"
import { onAuthStateChanged } from "firebase/auth"
import { auth, setupFirebaseIndexes, ensureMainChatExists } from "@/lib/firebase"
import AuthContainer from "@/components/auth/auth-container"
import MessengerApp from "@/components/messenger/messenger-app"
import type { User } from "firebase/auth"
import { useToast } from "@/hooks/use-toast"

export default function Home() {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const { toast } = useToast()

  useEffect(() => {
    const initializeApp = async () => {
      try {
        // Setup Firebase indexes
        await setupFirebaseIndexes()

        // Ensure main chat exists
        await ensureMainChatExists()
      } catch (error) {
        console.error("Error initializing app:", error)
      }
    }

    initializeApp()

    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setUser(user)
      setLoading(false)
    })

    return () => unsubscribe()
  }, [])

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gradient-to-br from-purple-500/10 to-cyan-500/10">
        <div className="flex flex-col items-center">
          <div className="w-16 h-16 border-4 border-purple-500 border-t-transparent rounded-full animate-spin mb-4"></div>
          <p className="text-foreground">Loading ZS cosmos...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-500/5 to-cyan-500/5">
      {user ? <MessengerApp user={user} /> : <AuthContainer />}
    </div>
  )
}
