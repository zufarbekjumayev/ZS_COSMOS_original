"use client"

import { useEffect } from "react"
import type { User } from "firebase/auth"
import { doc, getDoc, setDoc, updateDoc, arrayUnion, serverTimestamp } from "firebase/firestore"
import { db } from "@/lib/firebase"

interface GlobalChatSetupProps {
  user: User
}

export default function GlobalChatSetup({ user }: GlobalChatSetupProps) {
  useEffect(() => {
    if (user) {
      setupGlobalChat()
    }
  }, [user])

  const setupGlobalChat = async () => {
    try {
      const globalChatId = "global-chat"
      const globalChatRef = doc(db, "chats", globalChatId)

      // Check if global chat exists
      const globalChatDoc = await getDoc(globalChatRef)

      if (!globalChatDoc.exists()) {
        // Create global chat
        await setDoc(globalChatRef, {
          name: "🌍 Global Chat",
          members: [user.uid],
          createdAt: serverTimestamp(),
          lastMessageAt: serverTimestamp(),
          lastMessageText: "Welcome to the global chat!",
          lastMessageSenderId: null,
          unreadCount: 0,
          isGroup: true,
          isGlobal: true,
          createdBy: "system",
          description: "A place for everyone to chat and connect!",
        })

        // Add welcome message
        await setDoc(doc(db, "chats", globalChatId, "messages", "welcome"), {
          text: "🎉 Welcome to the Global Chat! This is where everyone can connect and share ideas.",
          system: true,
          createdAt: serverTimestamp(),
        })
      } else {
        // Add user to global chat if not already a member
        const chatData = globalChatDoc.data()
        if (!chatData.members.includes(user.uid)) {
          await updateDoc(globalChatRef, {
            members: arrayUnion(user.uid),
          })
        }
      }
    } catch (error) {
      console.error("Error setting up global chat:", error)
    }
  }

  return null // This component doesn't render anything
}
