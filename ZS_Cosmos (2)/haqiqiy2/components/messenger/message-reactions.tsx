"use client"

import { useState, useEffect } from "react"
import { doc, updateDoc, getDoc } from "firebase/firestore"
import { db } from "@/lib/firebase"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import type { User } from "firebase/auth"
import { Smile, Plus } from "lucide-react"
import { useToast } from "@/hooks/use-toast"

interface MessageReactionsProps {
  messageId: string
  chatId: string
  currentUser: User
  reactions?: { [emoji: string]: string[] }
}

const REACTION_EMOJIS = ["👍", "👎", "❤️", "😂", "😮", "😢", "😡", "👏", "🔥", "🎉", "💯", "🤔"]

export default function MessageReactions({ messageId, chatId, currentUser, reactions = {} }: MessageReactionsProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [localReactions, setLocalReactions] = useState(reactions)
  const [userNames, setUserNames] = useState<{ [userId: string]: string }>({})
  const { toast } = useToast()

  // Update local reactions when props change
  useEffect(() => {
    setLocalReactions(reactions)
  }, [reactions])

  // Load user names for reaction tooltips
  useEffect(() => {
    const loadUserNames = async () => {
      const allUserIds = new Set<string>()
      Object.values(localReactions).forEach((users) => {
        users.forEach((userId) => allUserIds.add(userId))
      })

      const names: { [userId: string]: string } = {}
      for (const userId of allUserIds) {
        try {
          const userDoc = await getDoc(doc(db, "users", userId))
          if (userDoc.exists()) {
            const userData = userDoc.data()
            names[userId] = userData.name || userData.email || "Unknown"
          }
        } catch (error) {
          console.error("Error loading user name:", error)
          names[userId] = "Unknown"
        }
      }
      setUserNames(names)
    }

    if (Object.keys(localReactions).length > 0) {
      loadUserNames()
    }
  }, [localReactions])

  const toggleReaction = async (emoji: string) => {
    if (isLoading) return

    setIsLoading(true)

    try {
      const messageRef = doc(db, "chats", chatId, "messages", messageId)
      const messageDoc = await getDoc(messageRef)

      if (!messageDoc.exists()) {
        toast({
          title: "Error",
          description: "Message not found",
          variant: "destructive",
        })
        return
      }

      const messageData = messageDoc.data()
      const currentReactions = { ...messageData.reactions } || {}
      const emojiReactions = [...(currentReactions[emoji] || [])]
      const userIndex = emojiReactions.indexOf(currentUser.uid)

      // Optimistic update
      const newLocalReactions = { ...localReactions }

      if (userIndex >= 0) {
        // Remove reaction
        emojiReactions.splice(userIndex, 1)
        if (emojiReactions.length === 0) {
          delete newLocalReactions[emoji]
        } else {
          newLocalReactions[emoji] = emojiReactions
        }
      } else {
        // Add reaction
        emojiReactions.push(currentUser.uid)
        newLocalReactions[emoji] = emojiReactions
      }

      setLocalReactions(newLocalReactions)

      // Update database
      if (emojiReactions.length > 0) {
        currentReactions[emoji] = emojiReactions
      } else {
        delete currentReactions[emoji]
      }

      await updateDoc(messageRef, {
        reactions: currentReactions,
      })

      setIsOpen(false)
    } catch (error) {
      console.error("Error toggling reaction:", error)
      // Revert optimistic update
      setLocalReactions(reactions)
      toast({
        title: "Error",
        description: "Failed to update reaction. Please try again.",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  const getReactionTooltip = (emoji: string, users: string[]) => {
    const names = users.map((userId) => {
      if (userId === currentUser.uid) return "You"
      return userNames[userId] || "Someone"
    })

    if (names.length === 1) {
      return `${names[0]} reacted with ${emoji}`
    } else if (names.length === 2) {
      return `${names[0]} and ${names[1]} reacted with ${emoji}`
    } else if (names.length > 2) {
      return `${names[0]}, ${names[1]} and ${names.length - 2} others reacted with ${emoji}`
    }
    return ""
  }

  const hasReactions = Object.keys(localReactions).length > 0

  return (
    <TooltipProvider>
      <div className="flex items-center gap-1 flex-wrap mt-1">
        {/* Display existing reactions */}
        {Object.entries(localReactions).map(([emoji, users]) => {
          const hasUserReacted = users.includes(currentUser.uid)
          return (
            <Tooltip key={emoji}>
              <TooltipTrigger asChild>
                <Button
                  variant={hasUserReacted ? "default" : "outline"}
                  size="sm"
                  className={`h-7 px-2 text-xs transition-all hover:scale-105 ${
                    hasUserReacted ? "bg-telegram-primary text-white border-telegram-primary" : "hover:bg-muted"
                  }`}
                  onClick={() => toggleReaction(emoji)}
                  disabled={isLoading}
                >
                  <span className="mr-1">{emoji}</span>
                  <span className="font-medium">{users.length}</span>
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                <p className="text-xs">{getReactionTooltip(emoji, users)}</p>
              </TooltipContent>
            </Tooltip>
          )
        })}

        {/* Add reaction button */}
        <Popover open={isOpen} onOpenChange={setIsOpen}>
          <PopoverTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              className={`h-7 w-7 p-0 transition-all hover:scale-105 ${
                hasReactions ? "opacity-60 hover:opacity-100" : ""
              }`}
              disabled={isLoading}
            >
              {hasReactions ? <Plus className="h-3 w-3" /> : <Smile className="h-3 w-3" />}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-3" align="start">
            <div className="grid grid-cols-6 gap-2">
              {REACTION_EMOJIS.map((emoji) => {
                const hasReacted = localReactions[emoji]?.includes(currentUser.uid)
                return (
                  <Button
                    key={emoji}
                    variant="ghost"
                    size="sm"
                    className={`h-10 w-10 p-0 text-xl hover:scale-110 transition-all ${
                      hasReacted ? "bg-muted ring-2 ring-telegram-primary" : ""
                    }`}
                    onClick={() => toggleReaction(emoji)}
                    disabled={isLoading}
                  >
                    {emoji}
                  </Button>
                )
              })}
            </div>
          </PopoverContent>
        </Popover>
      </div>
    </TooltipProvider>
  )
}
