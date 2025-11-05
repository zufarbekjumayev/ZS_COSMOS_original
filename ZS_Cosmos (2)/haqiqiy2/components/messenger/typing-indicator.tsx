"use client"

import { useState, useEffect } from "react"
import { collection, onSnapshot, doc, setDoc, deleteDoc, serverTimestamp } from "firebase/firestore"
import { db } from "@/lib/firebase"
import type { User } from "firebase/auth"

interface TypingIndicatorProps {
  chatId: string
  currentUser: User
  currentUserData: any
}

export const updateTypingStatus = async (
  isTyping: boolean,
  chatId: string,
  currentUser: User,
  currentUserData: any,
) => {
  if (!chatId) return

  const typingDocRef = doc(db, "chats", chatId, "typing", currentUser.uid)

  try {
    if (isTyping) {
      await setDoc(typingDocRef, {
        name: currentUserData?.name || currentUser.displayName || "Someone",
        timestamp: serverTimestamp(),
      })
    } else {
      await deleteDoc(typingDocRef)
    }
  } catch (error) {
    console.error("Error updating typing status:", error)
  }
}

export default function TypingIndicator({ chatId, currentUser, currentUserData }: TypingIndicatorProps) {
  const [typingUsers, setTypingUsers] = useState<string[]>([])

  useEffect(() => {
    if (!chatId) return

    const typingRef = collection(db, "chats", chatId, "typing")

    const unsubscribe = onSnapshot(typingRef, (snapshot) => {
      const users: string[] = []
      snapshot.forEach((doc) => {
        if (doc.id !== currentUser.uid) {
          users.push(doc.data().name || "Someone")
        }
      })
      setTypingUsers(users)
    })

    return () => unsubscribe()
  }, [chatId, currentUser.uid])

  if (typingUsers.length === 0) return null

  return (
    <div className="px-4 py-2 text-sm text-muted-foreground">
      <div className="flex items-center gap-2">
        <div className="flex space-x-1">
          <div className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce"></div>
          <div
            className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce"
            style={{ animationDelay: "0.1s" }}
          ></div>
          <div
            className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce"
            style={{ animationDelay: "0.2s" }}
          ></div>
        </div>
        <span>
          {typingUsers.length === 1 ? `${typingUsers[0]} is typing...` : `${typingUsers.length} people are typing...`}
        </span>
      </div>
    </div>
  )
}
