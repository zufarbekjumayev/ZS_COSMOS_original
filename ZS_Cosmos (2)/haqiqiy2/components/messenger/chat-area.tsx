"use client"

import type React from "react"

import { useState, useEffect, useRef } from "react"
import type { User } from "firebase/auth"
import {
  collection,
  query,
  orderBy,
  onSnapshot,
  addDoc,
  serverTimestamp,
  updateDoc,
  doc,
  getDoc,
} from "firebase/firestore"
import { db } from "@/lib/firebase"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import type { UserData, Chat, Message } from "@/types"
import {
  ArrowLeft,
  Send,
  Smile,
  Phone,
  Video,
  MoreVertical,
  MessageCircle,
  Users,
  Info,
  Bell,
  Trash,
} from "lucide-react"
import MessageBubble from "./message-bubble"
import { useToast } from "@/hooks/use-toast"
import { updateTypingStatus } from "./typing-indicator"
import TypingIndicator from "./typing-indicator"
import UserProfileModal from "./user-profile-modal"
import ChatInfoModal from "./chat-info-modal"
import ImageUpload from "./image-upload"

interface ChatAreaProps {
  user: User
  currentUserData: UserData | null
  currentChat: Chat | null
  setCurrentChat: (chat: Chat | null) => void
  setIsMobileMenuOpen: (open: boolean) => void
}

const EMOJI_LIST = [
  "😀",
  "😃",
  "😄",
  "😁",
  "😆",
  "😅",
  "😂",
  "🤣",
  "😊",
  "😇",
  "🙂",
  "🙃",
  "😉",
  "😌",
  "😍",
  "🥰",
  "😘",
  "😗",
  "😙",
  "😚",
  "😋",
  "😛",
  "😝",
  "😜",
  "🤪",
  "🤨",
  "🧐",
  "🤓",
  "😎",
  "🤩",
  "👍",
  "👎",
  "❤️",
  "🔥",
  "🎉",
  "👏",
  "🙏",
  "🤝",
  "💪",
  "✅",
]

export default function ChatArea({
  user,
  currentUserData,
  currentChat,
  setCurrentChat,
  setIsMobileMenuOpen,
}: ChatAreaProps) {
  const [messages, setMessages] = useState<Message[]>([])
  const [messageText, setMessageText] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [replyTo, setReplyTo] = useState<{ id: string; senderName: string; text: string } | null>(null)
  const [showEmojiPicker, setShowEmojiPicker] = useState(false)
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null)
  const [showUserProfile, setShowUserProfile] = useState(false)
  const [showChatInfo, setShowChatInfo] = useState(false)
  const [chatMembers, setChatMembers] = useState<UserData[]>([])
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const { toast } = useToast()

  // Load messages when chat changes
  useEffect(() => {
    if (!currentChat) {
      setMessages([])
      return
    }

    const q = query(collection(db, "chats", currentChat.id, "messages"), orderBy("createdAt", "asc"))

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const messageList: Message[] = []
        snapshot.forEach((doc) => {
          const data = doc.data()
          messageList.push({
            id: doc.id,
            ...data,
            // Ensure reactions is always an object
            reactions: data.reactions || {},
          } as Message)
        })
        setMessages(messageList)
      },
      (error) => {
        console.error("Error loading messages:", error)
        toast({
          title: "Error",
          description: "Failed to load messages. Please check your connection.",
          variant: "destructive",
        })
      },
    )

    // Load chat members
    loadChatMembers()

    return () => unsubscribe()
  }, [currentChat])

  // Scroll to bottom when messages change
  useEffect(() => {
    scrollToBottom()
  }, [messages])

  // Handle typing status
  useEffect(() => {
    if (!currentChat) return

    let typingTimeout: NodeJS.Timeout | null = null

    const handleTyping = () => {
      if (typingTimeout) clearTimeout(typingTimeout)

      updateTypingStatus(true, currentChat.id, user, currentUserData)

      typingTimeout = setTimeout(() => {
        updateTypingStatus(false, currentChat.id, user, currentUserData)
      }, 3000)
    }

    if (messageText) {
      handleTyping()
    } else if (typingTimeout) {
      clearTimeout(typingTimeout)
      updateTypingStatus(false, currentChat.id, user, currentUserData)
    }

    return () => {
      if (typingTimeout) clearTimeout(typingTimeout)
      updateTypingStatus(false, currentChat.id, user, currentUserData)
    }
  }, [messageText, currentChat, user, currentUserData])

  const loadChatMembers = async () => {
    if (!currentChat) return

    try {
      const members: UserData[] = []

      for (const memberId of currentChat.members) {
        const memberDoc = await getDoc(doc(db, "users", memberId))
        if (memberDoc.exists()) {
          members.push({ id: memberId, ...memberDoc.data() } as UserData & { id: string })
        }
      }

      setChatMembers(members)
    } catch (error) {
      console.error("Error loading chat members:", error)
    }
  }

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }

  const sendMessage = async () => {
    if (!currentChat || !messageText.trim()) return

    setIsLoading(true)
    try {
      const messageData: any = {
        senderId: user.uid,
        text: messageText.trim(),
        createdAt: serverTimestamp(),
      }

      if (replyTo) {
        messageData.replyTo = replyTo.id
        messageData.replyToText = replyTo.text
        messageData.replyToSender = replyTo.senderName
      }

      await addDoc(collection(db, "chats", currentChat.id, "messages"), messageData)

      // Update chat with last message
      await updateDoc(doc(db, "chats", currentChat.id), {
        lastMessageText: messageText.trim(),
        lastMessageAt: serverTimestamp(),
        lastMessageSenderId: user.uid,
      })

      setMessageText("")
      setReplyTo(null)
    } catch (error) {
      console.error("Error sending message:", error)
      toast({
        title: "Error",
        description: "Failed to send message",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault()
      sendMessage()
    }
  }

  const handleReply = (messageId: string, senderName: string, messageText: string) => {
    setReplyTo({ id: messageId, senderName, text: messageText })
    inputRef.current?.focus()
  }

  const handleUserClick = (userId: string) => {
    setSelectedUserId(userId)
    setShowUserProfile(true)
  }

  const insertEmoji = (emoji: string) => {
    setMessageText((prev) => prev + emoji)
    setShowEmojiPicker(false)
    inputRef.current?.focus()
  }

  const handleChatInfoClick = () => {
    setShowChatInfo(true)
  }

  const handleLeaveChat = async () => {
    if (!currentChat || currentChat.isMainChat) return

    try {
      // Remove user from chat members
      const updatedMembers = currentChat.members.filter((id) => id !== user.uid)

      await updateDoc(doc(db, "chats", currentChat.id), {
        members: updatedMembers,
      })

      // Add system message
      await addDoc(collection(db, "chats", currentChat.id, "messages"), {
        text: `${currentUserData?.name || user.displayName || user.email} left the chat`,
        system: true,
        createdAt: serverTimestamp(),
      })

      setCurrentChat(null)
      toast({
        title: "Left chat",
        description: "You have left the chat successfully",
      })
    } catch (error) {
      console.error("Error leaving chat:", error)
      toast({
        title: "Error",
        description: "Failed to leave chat",
        variant: "destructive",
      })
    }
  }

  const handleDeleteChat = async () => {
    if (!currentChat || currentChat.isMainChat) return

    try {
      // Check if user is the creator
      if (currentChat.createdBy !== user.uid) {
        toast({
          title: "Permission denied",
          description: "Only the chat creator can delete this chat",
          variant: "destructive",
        })
        return
      }

      // Delete chat document
      await updateDoc(doc(db, "chats", currentChat.id), {
        deleted: true,
        deletedAt: serverTimestamp(),
        deletedBy: user.uid,
      })

      setCurrentChat(null)
      toast({
        title: "Chat deleted",
        description: "The chat has been deleted successfully",
      })
    } catch (error) {
      console.error("Error deleting chat:", error)
      toast({
        title: "Error",
        description: "Failed to delete chat",
        variant: "destructive",
      })
    }
  }

  if (!currentChat) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-4 bg-muted/20">
        <div className="w-24 h-24 bg-muted rounded-full flex items-center justify-center mb-6">
          <MessageCircle className="text-muted-foreground text-4xl" />
        </div>
        <h3 className="text-xl font-medium mb-2">Select a chat to start messaging</h3>
        <p className="text-muted-foreground text-center max-w-md">
          Choose an existing conversation or create a new one to start chatting
        </p>
      </div>
    )
  }

  return (
    <div className="flex-1 flex flex-col bg-background">
      {/* Chat Header */}
      <div className="p-4 border-b flex items-center justify-between">
        <div className="flex items-center cursor-pointer" onClick={handleChatInfoClick}>
          <Button
            variant="ghost"
            size="icon"
            className="md:hidden mr-2"
            onClick={(e) => {
              e.stopPropagation()
              setIsMobileMenuOpen(true)
            }}
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>

          <Avatar className="mr-3">
            <AvatarImage src={currentChat.avatarUrl || "/placeholder.svg"} />
            <AvatarFallback>
              {currentChat.isGroup ? (
                <Users className="h-4 w-4" />
              ) : currentChat.name ? (
                currentChat.name.charAt(0).toUpperCase()
              ) : (
                "C"
              )}
            </AvatarFallback>
          </Avatar>

          <div>
            <h3 className="font-medium">{currentChat.name || "Unnamed Chat"}</h3>
            <div className="text-xs text-muted-foreground">
              {currentChat.members?.length} member{currentChat.members?.length !== 1 ? "s" : ""}
              {currentChat.isGroup && chatMembers.length > 0 && (
                <span className="ml-1">• {chatMembers.filter((m) => m.online).length} online</span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon">
            <Phone className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="icon">
            <Video className="h-4 w-4" />
          </Button>

          {/* Fixed Ellipsis Menu */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon">
                <MoreVertical className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={handleChatInfoClick}>
                <Info className="mr-2 h-4 w-4" />
                Chat Info
              </DropdownMenuItem>
              <DropdownMenuItem>
                <Bell className="mr-2 h-4 w-4" />
                Mute Notifications
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              {!currentChat.isMainChat && (
                <>
                  <DropdownMenuItem onClick={handleLeaveChat}>
                    <ArrowLeft className="mr-2 h-4 w-4" />
                    Leave Chat
                  </DropdownMenuItem>
                  {currentChat.createdBy === user.uid && (
                    <DropdownMenuItem onClick={handleDeleteChat} className="text-destructive">
                      <Trash className="mr-2 h-4 w-4" />
                      Delete Chat
                    </DropdownMenuItem>
                  )}
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((message) => (
          <MessageBubble
            key={message.id}
            message={message}
            isOwnMessage={message.senderId === user.uid}
            currentUser={user}
            currentUserData={currentUserData}
            chatId={currentChat.id}
            isGroupChat={currentChat.isGroup || false}
            chatCreatorId={currentChat.createdBy}
            onReply={handleReply}
            onUserClick={handleUserClick}
          />
        ))}
        <TypingIndicator chatId={currentChat.id} currentUser={user} currentUserData={currentUserData} />
        <div ref={messagesEndRef} />
      </div>

      {/* Reply indicator */}
      {replyTo && (
        <div className="px-4 py-2 bg-muted/30 border-t flex items-center justify-between">
          <div className="flex-1">
            <div className="text-xs text-muted-foreground">Replying to {replyTo.senderName}</div>
            <div className="text-sm truncate">{replyTo.text}</div>
          </div>
          <Button variant="ghost" size="sm" onClick={() => setReplyTo(null)}>
            ✕
          </Button>
        </div>
      )}

      {/* Message Input */}
      <div className="p-4 border-t">
        <div className="flex items-end space-x-2">
          <ImageUpload user={user} currentChat={currentChat} onImageSent={scrollToBottom} />

          <div className="flex-1 relative">
            <Input
              ref={inputRef}
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              onKeyPress={handleKeyPress}
              placeholder="Type a message..."
              className="pr-10"
              disabled={isLoading}
            />
            <Popover open={showEmojiPicker} onOpenChange={setShowEmojiPicker}>
              <PopoverTrigger asChild>
                <Button variant="ghost" size="icon" className="absolute right-1 top-1/2 transform -translate-y-1/2">
                  <Smile className="h-4 w-4" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-64 p-2">
                <div className="grid grid-cols-10 gap-1">
                  {EMOJI_LIST.map((emoji) => (
                    <button
                      key={emoji}
                      className="w-6 h-6 flex items-center justify-center hover:bg-muted rounded"
                      onClick={() => insertEmoji(emoji)}
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              </PopoverContent>
            </Popover>
          </div>

          <Button onClick={sendMessage} disabled={!messageText.trim() || isLoading} size="icon">
            <Send className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* User Profile Modal */}
      {selectedUserId && (
        <UserProfileModal
          open={showUserProfile}
          onOpenChange={setShowUserProfile}
          userId={selectedUserId}
          currentUser={user}
          isOwnProfile={selectedUserId === user.uid}
        />
      )}

      {/* Chat Info Modal */}
      {currentChat && (
        <ChatInfoModal
          open={showChatInfo}
          onOpenChange={setShowChatInfo}
          chat={currentChat}
          currentUser={user}
          members={chatMembers}
          onUserClick={handleUserClick}
        />
      )}
    </div>
  )
}
