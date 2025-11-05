"use client"

import { useState, useEffect } from "react"
import type { User } from "firebase/auth"
import { doc, getDoc, updateDoc, serverTimestamp, arrayUnion, collection } from "firebase/firestore"
import { db, setupFirebaseIndexes, ensureMainChatExists } from "@/lib/firebase"
import { onlineStatusManager } from "@/lib/online-status"
import Sidebar from "./sidebar"
import ChatArea from "./chat-area"
import type { UserData, Chat } from "@/types"
import { useToast } from "@/hooks/use-toast"

interface MessengerAppProps {
  user: User
}

export default function MessengerApp({ user }: MessengerAppProps) {
  const [currentUserData, setCurrentUserData] = useState<UserData | null>(null)
  const [currentChat, setCurrentChat] = useState<Chat | null>(null)
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const [isInitialized, setIsInitialized] = useState(false)
  const { toast } = useToast()

  useEffect(() => {
    const initializeApp = async () => {
      try {
        // Setup required Firestore indexes
        await setupFirebaseIndexes()

        // Ensure main chat exists
        await ensureMainChatExists()

        // Load user data
        await loadUserData()

        // Initialize online status management
        await onlineStatusManager.initialize(user)

        setIsInitialized(true)
      } catch (error) {
        console.error("Error initializing app:", error)
        toast({
          title: "Initialization Error",
          description: "There was a problem setting up the application. Please refresh the page.",
          variant: "destructive",
        })
      }
    }

    initializeApp()

    // Cleanup on unmount
    return () => {
      onlineStatusManager.cleanup()
    }
  }, [user])

  const loadUserData = async () => {
    try {
      const userDoc = await getDoc(doc(db, "users", user.uid))

      if (userDoc.exists()) {
        const userData = userDoc.data() as UserData
        setCurrentUserData(userData)

        // Update online status
        await updateDoc(doc(db, "users", user.uid), {
          online: true,
          lastSeen: serverTimestamp(),
        })

        // Ensure user is in main chat
        const mainChatRef = doc(db, "chats", "main-chat")
        const mainChatDoc = await getDoc(mainChatRef)

        if (mainChatDoc.exists()) {
          const mainChatData = mainChatDoc.data()
          if (!mainChatData.members.includes(user.uid)) {
            await updateDoc(mainChatRef, {
              members: arrayUnion(user.uid),
            })

            // Add system message about user joining
            const messagesCollection = collection(mainChatRef, "messages")
            await messagesCollection.add({
              text: `${userData.name || user.displayName || user.email} joined the chat`,
              system: true,
              createdAt: serverTimestamp(),
            })
          }
        }
      } else {
        // Create user document if it doesn't exist
        const userData = {
          name: user.displayName || user.email?.split("@")[0] || "User",
          shortName: (user.displayName || user.email?.split("@")[0] || "User").split(" ")[0],
          email: user.email || "",
          avatarUrl: user.photoURL || null,
          bio: "",
          createdAt: serverTimestamp(),
          lastSeen: serverTimestamp(),
          online: true,
        }

        await updateDoc(doc(db, "users", user.uid), userData)
        setCurrentUserData(userData as UserData)
      }
    } catch (error) {
      console.error("Error loading user data:", error)
      toast({
        title: "Error",
        description: "Failed to load user data",
        variant: "destructive",
      })
    }
  }

  if (!isInitialized) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-telegram-light-bg dark:bg-telegram-dark-bg">
        <div className="flex flex-col items-center">
          <div className="w-16 h-16 border-4 border-telegram-primary border-t-transparent rounded-full animate-spin mb-4"></div>
          <p className="text-telegram-light-text dark:text-telegram-dark-text">Initializing messenger...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex h-screen max-w-full overflow-hidden">
      <Sidebar
        user={user}
        currentUserData={currentUserData}
        currentChat={currentChat}
        setCurrentChat={setCurrentChat}
        isMobileMenuOpen={isMobileMenuOpen}
        setIsMobileMenuOpen={setIsMobileMenuOpen}
      />

      <ChatArea
        user={user}
        currentUserData={currentUserData}
        currentChat={currentChat}
        setCurrentChat={setCurrentChat}
        setIsMobileMenuOpen={setIsMobileMenuOpen}
      />
    </div>
  )
}
