"use client"

import type React from "react"

import { useState, useEffect, useRef } from "react"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import type { Message, UserData } from "@/types"
import type { User } from "firebase/auth"
import { doc, getDoc, deleteDoc, updateDoc, serverTimestamp } from "firebase/firestore"
import { db } from "@/lib/firebase"
import { MoreVertical, Reply, Edit, Trash, Copy, Check, X, Clock, CheckCheck, Crown } from "lucide-react"
import MessageReactions from "./message-reactions"
import { useToast } from "@/hooks/use-toast"

interface MessageBubbleProps {
  message: Message
  isOwnMessage: boolean
  currentUser: User
  currentUserData: UserData | null
  chatId: string
  isGroupChat?: boolean
  chatCreatorId?: string
  onReply?: (messageId: string, senderName: string, messageText: string) => void
  onUserClick?: (userId: string) => void
}

export default function MessageBubble({
  message,
  isOwnMessage,
  currentUser,
  currentUserData,
  chatId,
  isGroupChat = false,
  chatCreatorId,
  onReply,
  onUserClick,
}: MessageBubbleProps) {
  const [senderData, setSenderData] = useState<UserData | null>(null)
  const [showActions, setShowActions] = useState(false)
  const [isEditing, setIsEditing] = useState(false)
  const [editText, setEditText] = useState("")
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [showDeleteDialog, setShowDeleteDialog] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [isUpdating, setIsUpdating] = useState(false)
  const [localMessage, setLocalMessage] = useState(message)
  const messageRef = useRef<HTMLDivElement>(null)
  const editInputRef = useRef<HTMLTextAreaElement>(null)
  const { toast } = useToast()

  // Check if current user can delete this message
  const canDeleteMessage = isOwnMessage || (isGroupChat && currentUser.uid === chatCreatorId)

  useEffect(() => {
    setLocalMessage(message)
  }, [message])

  useEffect(() => {
    if (!isOwnMessage && message.senderId) {
      loadSenderData()
    }
  }, [message.senderId, isOwnMessage])

  useEffect(() => {
    if (isEditing) {
      setEditText(localMessage.text)
      // Focus the edit input after a short delay
      setTimeout(() => {
        editInputRef.current?.focus()
        editInputRef.current?.setSelectionRange(editInputRef.current.value.length, editInputRef.current.value.length)
      }, 100)
    }
  }, [isEditing, localMessage.text])

  // Handle clicks outside the message to close the menu
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (messageRef.current && !messageRef.current.contains(event.target as Node)) {
        setShowActions(false)
      }
    }

    document.addEventListener("mousedown", handleClickOutside)
    return () => {
      document.removeEventListener("mousedown", handleClickOutside)
    }
  }, [])

  const loadSenderData = async () => {
    try {
      const userDoc = await getDoc(doc(db, "users", message.senderId))
      if (userDoc.exists()) {
        setSenderData(userDoc.data() as UserData)
      }
    } catch (error) {
      console.error("Error loading sender data:", error)
    }
  }

  const formatTime = (timestamp: any) => {
    if (!timestamp) return ""

    try {
      const date = timestamp.toDate()
      const now = new Date()
      const isToday = date.toDateString() === now.toDateString()

      if (isToday) {
        return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
      } else {
        return (
          date.toLocaleDateString([], { month: "short", day: "numeric" }) +
          " " +
          date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
        )
      }
    } catch (error) {
      return ""
    }
  }

  const getInitials = (name: string) => {
    if (!name) return "U"
    return name
      .split(" ")
      .map((part) => part.charAt(0))
      .join("")
      .toUpperCase()
      .substring(0, 2)
  }

  const handleDelete = async () => {
    setIsDeleting(true)
    try {
      await deleteDoc(doc(db, "chats", chatId, "messages", message.id))
      toast({
        title: "Message deleted",
        description: "The message has been deleted successfully",
      })
      setShowDeleteDialog(false)
    } catch (error) {
      console.error("Error deleting message:", error)
      toast({
        title: "Error",
        description: "Failed to delete message. Please try again.",
        variant: "destructive",
      })
    } finally {
      setIsDeleting(false)
    }
  }

  const handleEdit = async () => {
    if (!isEditing) {
      setIsEditing(true)
      return
    }

    const trimmedText = editText.trim()

    if (!trimmedText) {
      toast({
        title: "Error",
        description: "Message cannot be empty",
        variant: "destructive",
      })
      return
    }

    if (trimmedText === localMessage.text) {
      setIsEditing(false)
      return
    }

    setIsUpdating(true)
    try {
      // Optimistic update
      setLocalMessage((prev) => ({
        ...prev,
        text: trimmedText,
        edited: true,
        editedAt: { toDate: () => new Date() } as any,
      }))

      await updateDoc(doc(db, "chats", chatId, "messages", message.id), {
        text: trimmedText,
        edited: true,
        editedAt: serverTimestamp(),
      })

      setIsEditing(false)
      toast({
        title: "Message updated",
        description: "Your message has been edited",
      })
    } catch (error) {
      console.error("Error editing message:", error)
      // Revert optimistic update
      setLocalMessage(message)
      toast({
        title: "Error",
        description: "Failed to edit message. Please try again.",
        variant: "destructive",
      })
    } finally {
      setIsUpdating(false)
    }
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(localMessage.text)
      toast({
        title: "Copied",
        description: "Message copied to clipboard",
      })
    } catch (error) {
      // Fallback for older browsers
      const textArea = document.createElement("textarea")
      textArea.value = localMessage.text
      document.body.appendChild(textArea)
      textArea.select()
      document.execCommand("copy")
      document.body.removeChild(textArea)

      toast({
        title: "Copied",
        description: "Message copied to clipboard",
      })
    }
  }

  const handleReply = () => {
    if (onReply) {
      const senderName = isOwnMessage ? "You" : senderData?.name || "Unknown"
      onReply(message.id, senderName, localMessage.text)
    }
  }

  const handleUserClick = () => {
    if (onUserClick && message.senderId) {
      onUserClick(message.senderId)
    }
  }

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault()
      handleEdit()
    } else if (e.key === "Escape") {
      setIsEditing(false)
      setEditText(localMessage.text)
    }
  }

  const senderName = isOwnMessage ? "You" : senderData?.name || "Unknown"
  const isCreator = message.senderId === chatCreatorId

  // System message
  if (localMessage.system) {
    return (
      <div className="flex justify-center my-4">
        <div className="px-4 py-2 bg-muted text-muted-foreground text-sm rounded-full max-w-md text-center">
          {localMessage.text}
        </div>
      </div>
    )
  }

  return (
    <>
      <div
        ref={messageRef}
        className={`flex ${isOwnMessage ? "justify-end" : "justify-start"} group mb-2`}
        onMouseEnter={() => setShowActions(true)}
        onMouseLeave={() => !isMenuOpen && !isEditing && setShowActions(false)}
      >
        {!isOwnMessage && (
          <Avatar className="mr-2 mt-1 cursor-pointer flex-shrink-0" onClick={handleUserClick}>
            <AvatarImage src={senderData?.avatarUrl || "/placeholder.svg"} />
            <AvatarFallback className="text-xs">{senderData?.name ? getInitials(senderData.name) : "U"}</AvatarFallback>
          </Avatar>
        )}

        <div className={`max-w-xs sm:max-w-sm lg:max-w-md relative ${isOwnMessage ? "ml-auto" : ""}`}>
          {!isOwnMessage && isGroupChat && (
            <div
              className="text-xs text-muted-foreground mb-1 font-medium cursor-pointer flex items-center gap-1"
              onClick={handleUserClick}
            >
              <span className={isCreator ? "text-yellow-600 dark:text-yellow-400" : ""}>{senderName}</span>
              {isCreator && <Crown className="h-3 w-3 text-yellow-600 dark:text-yellow-400" />}
            </div>
          )}

          <div
            className={`relative rounded-lg ${isOwnMessage ? "bg-telegram-primary text-white" : "bg-muted"} ${
              isEditing ? "ring-2 ring-telegram-primary" : ""
            }`}
          >
            {/* Reply indicator */}
            {localMessage.replyTo && (
              <div className="p-2 border-l-2 border-current opacity-70 text-xs bg-black/10 rounded-t-lg">
                <div className="font-medium">Replying to {localMessage.replyToSender || "message"}</div>
                {localMessage.replyToText && <div className="truncate">{localMessage.replyToText}</div>}
              </div>
            )}

            {/* Message content */}
            <div className="p-3">
              {isEditing ? (
                <div className="space-y-2">
                  <Textarea
                    ref={editInputRef}
                    className="w-full min-h-[60px] bg-background text-foreground rounded border resize-none"
                    value={editText}
                    onChange={(e) => setEditText(e.target.value)}
                    onKeyDown={handleKeyPress}
                    disabled={isUpdating}
                    placeholder="Edit your message..."
                  />
                  <div className="flex justify-end gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setIsEditing(false)
                        setEditText(localMessage.text)
                      }}
                      disabled={isUpdating}
                    >
                      <X className="h-3 w-3 mr-1" /> Cancel
                    </Button>
                    <Button size="sm" onClick={handleEdit} disabled={isUpdating || !editText.trim()}>
                      {isUpdating ? (
                        <Clock className="h-3 w-3 mr-1 animate-spin" />
                      ) : (
                        <Check className="h-3 w-3 mr-1" />
                      )}
                      {isUpdating ? "Saving..." : "Save"}
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="whitespace-pre-wrap break-words">{localMessage.text}</div>
              )}

              {/* File/Media content */}
              {localMessage.fileUrl && (
                <div className="mt-2">
                  {localMessage.fileType?.startsWith("image/") ? (
                    <img
                      src={localMessage.fileUrl || "/placeholder.svg"}
                      alt="Shared image"
                      className="max-w-full rounded-lg cursor-pointer hover:opacity-90 transition-opacity"
                      onClick={() => window.open(localMessage.fileUrl, "_blank")}
                    />
                  ) : (
                    <div className="flex items-center gap-2 p-2 bg-background/10 rounded">
                      <span className="text-sm">{localMessage.fileName || "File"}</span>
                    </div>
                  )}
                </div>
              )}

              {/* Audio message */}
              {localMessage.audioUrl && (
                <div className="mt-2">
                  <audio controls className="max-w-full">
                    <source src={localMessage.audioUrl} type="audio/webm" />
                    Your browser does not support the audio element.
                  </audio>
                </div>
              )}
            </div>

            {/* Message actions */}
            {(showActions || isMenuOpen) && !isEditing && (
              <div
                className={`absolute top-2 ${isOwnMessage ? "left-0" : "right-0"} transform ${
                  isOwnMessage ? "-translate-x-full -ml-2" : "translate-x-full ml-2"
                } flex items-center gap-1 bg-background border rounded-lg shadow-lg p-1 z-10`}
              >
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleReply}
                  className="h-8 w-8 p-0 hover:bg-muted"
                  title="Reply"
                >
                  <Reply className="h-3 w-3" />
                </Button>

                <DropdownMenu open={isMenuOpen} onOpenChange={setIsMenuOpen}>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="sm" className="h-8 w-8 p-0 hover:bg-muted">
                      <MoreVertical className="h-3 w-3" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align={isOwnMessage ? "start" : "end"}>
                    <DropdownMenuItem onClick={handleCopy}>
                      <Copy className="mr-2 h-4 w-4" />
                      Copy Message
                    </DropdownMenuItem>
                    {isOwnMessage && (
                      <DropdownMenuItem
                        onClick={() => {
                          setIsMenuOpen(false)
                          setIsEditing(true)
                        }}
                      >
                        <Edit className="mr-2 h-4 w-4" />
                        Edit Message
                      </DropdownMenuItem>
                    )}
                    {canDeleteMessage && (
                      <DropdownMenuItem
                        onClick={() => {
                          setIsMenuOpen(false)
                          setShowDeleteDialog(true)
                        }}
                        className="text-destructive focus:text-destructive"
                      >
                        <Trash className="mr-2 h-4 w-4" />
                        Delete Message
                      </DropdownMenuItem>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            )}
          </div>

          {/* Reactions */}
          <MessageReactions
            messageId={message.id}
            chatId={chatId}
            currentUser={currentUser}
            reactions={localMessage.reactions}
          />

          {/* Timestamp and status */}
          <div
            className={`text-xs text-muted-foreground mt-1 flex items-center gap-1 ${isOwnMessage ? "justify-end" : ""}`}
          >
            <span>{formatTime(localMessage.createdAt)}</span>
            {localMessage.edited && <span className="italic text-muted-foreground/70">(edited)</span>}
            {isOwnMessage && (
              <span className="text-xs flex items-center">
                <CheckCheck className="h-3 w-3 ml-1" />
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Delete confirmation dialog */}
      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Message</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this message? This action cannot be undone and the message will be removed
              for everyone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={isDeleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isDeleting ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
