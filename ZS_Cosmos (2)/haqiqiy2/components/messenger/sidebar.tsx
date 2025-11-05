"use client"

import { useState, useEffect } from "react"
import { type User, signOut } from "firebase/auth"
import { collection, query, where, onSnapshot, doc, getDoc } from "firebase/firestore"
import { auth, db } from "@/lib/firebase"
import { onlineStatusManager } from "@/lib/online-status"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Badge } from "@/components/ui/badge"
import type { UserData, Chat } from "@/types"
import {
  Search,
  Plus,
  MoreVertical,
  Users,
  MessageCircle,
  Settings,
  LogOut,
  ClipboardList,
  MessageSquareText,
  Sparkles,
} from "lucide-react"
import ThemeToggle from "@/components/ui/theme-toggle"
import NewChatDialog from "./new-chat-dialog"
import UserProfileModal from "./user-profile-modal"
import { useToast } from "@/hooks/use-toast"
import FeedbackButton from "../feedback/feedback-button"
import AdminFeedbackView from "../feedback/admin-feedback-view"
import UserFeedbackHistory from "../feedback/user-feedback-history"

interface SidebarProps {
  user: User
  currentUserData: UserData | null
  currentChat: Chat | null
  setCurrentChat: (chat: Chat | null) => void
  isMobileMenuOpen: boolean
  setIsMobileMenuOpen: (open: boolean) => void
}

export default function Sidebar({
  user,
  currentUserData,
  currentChat,
  setCurrentChat,
  isMobileMenuOpen,
  setIsMobileMenuOpen,
}: SidebarProps) {
  const [chats, setChats] = useState<Chat[]>([])
  const [searchTerm, setSearchTerm] = useState("")
  const [showNewChatDialog, setShowNewChatDialog] = useState(false)
  const [showProfileModal, setShowProfileModal] = useState(false)
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<"all" | "unread">("all")
  const [isLoading, setIsLoading] = useState(true)
  const { toast } = useToast()
  const [showAdminFeedback, setShowAdminFeedback] = useState(false)
  const [showUserFeedback, setShowUserFeedback] = useState(false)
  const [isAdmin, setIsAdmin] = useState(false)

  useEffect(() => {
    if (!user) return

    // First, check if main chat exists and select it by default
    const checkMainChat = async () => {
      try {
        const mainChatDoc = await getDoc(doc(db, "chats", "main-chat"))
        if (mainChatDoc.exists()) {
          const mainChatData = mainChatDoc.data() as Chat
          if (!currentChat) {
            setCurrentChat({ id: "main-chat", ...mainChatData })
          }
        }
      } catch (error) {
        console.error("Error checking main chat:", error)
      }
    }

    checkMainChat()

    // Set up real-time listener for chats
    const q = query(collection(db, "chats"), where("members", "array-contains", user.uid))

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const chatList: Chat[] = []
        snapshot.forEach((doc) => {
          chatList.push({ id: doc.id, ...doc.data() } as Chat)
        })

        // Sort chats by last message time
        chatList.sort((a, b) => {
          const timeA = a.lastMessageAt?.toMillis?.() || 0
          const timeB = b.lastMessageAt?.toMillis?.() || 0
          return timeB - timeA
        })

        setChats(chatList)
        setIsLoading(false)
      },
      (error) => {
        console.error("Error fetching chats:", error)
        toast({
          title: "Error",
          description: "Failed to load chats. Please check your connection and refresh.",
          variant: "destructive",
        })
        setIsLoading(false)
      },
    )

    return () => unsubscribe()
  }, [user, currentChat, setCurrentChat])

  useEffect(() => {
    // Check if user is admin (in a real app, you'd check against a list of admin UIDs or a role field)
    // For demo purposes, we'll just check if the email contains "admin"
    if (user?.email?.includes("admin")) {
      setIsAdmin(true)
    }
  }, [user])

  const handleLogout = async () => {
    try {
      // Set user offline before signing out
      await onlineStatusManager.setOffline()

      // Clean up online status manager
      onlineStatusManager.cleanup()

      // Sign out from Firebase Auth
      await signOut(auth)

      toast({
        title: "Logged out",
        description: "You have been logged out successfully",
      })
    } catch (error) {
      console.error("Error during logout:", error)
      toast({
        title: "Error",
        description: "Failed to log out properly",
        variant: "destructive",
      })
    }
  }

  const filteredChats = chats.filter((chat) => {
    const matchesSearch = chat.name?.toLowerCase().includes(searchTerm.toLowerCase()) || false
    const matchesTab = activeTab === "all" || (activeTab === "unread" && chat.unreadCount > 0)
    return matchesSearch && matchesTab
  })

  const getInitials = (name: string) => {
    if (!name) return "U"
    return name
      .split(" ")
      .map((part) => part.charAt(0))
      .join("")
      .toUpperCase()
      .substring(0, 2)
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
        return date.toLocaleDateString([], { month: "short", day: "numeric" })
      }
    } catch (error) {
      return ""
    }
  }

  const handleUserClick = (userId: string) => {
    setSelectedUserId(userId)
    setShowProfileModal(true)
  }

  return (
    <>
      <div
        className={`w-full md:w-80 bg-background border-r flex flex-col ${
          isMobileMenuOpen ? "fixed inset-0 z-40" : "hidden md:flex"
        }`}
      >
        {/* Header */}
        <div className="p-4 border-b">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 bg-gradient-to-br from-purple-500 to-cyan-500 rounded-full flex items-center justify-center">
                <Sparkles className="text-white text-sm" />
              </div>
              <h1 className="text-xl font-bold bg-gradient-to-r from-purple-600 to-cyan-600 bg-clip-text text-transparent">
                ZS cosmos
              </h1>
            </div>
            <div className="flex items-center gap-2">
              <ThemeToggle />
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon">
                    <MoreVertical className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem
                    onClick={() => {
                      setSelectedUserId(user.uid)
                      setShowProfileModal(true)
                    }}
                  >
                    <Settings className="mr-2 h-4 w-4" />
                    My Profile
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={handleLogout}>
                    <LogOut className="mr-2 h-4 w-4" />
                    Logout
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>

          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
            <Input
              placeholder="Search chats..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10"
            />
          </div>
        </div>

        {/* Tabs */}
        <div className="flex border-b">
          <Button
            variant={activeTab === "all" ? "default" : "ghost"}
            className="flex-1 rounded-none"
            onClick={() => setActiveTab("all")}
          >
            All Chats
          </Button>
          <Button
            variant={activeTab === "unread" ? "default" : "ghost"}
            className="flex-1 rounded-none"
            onClick={() => setActiveTab("unread")}
          >
            Unread
          </Button>
        </div>

        {/* Chats List */}
        <div className="flex-1 overflow-y-auto">
          <div className="p-4 flex justify-between items-center">
            <h2 className="font-medium text-sm text-muted-foreground uppercase">Chats</h2>
            <Button size="icon" variant="ghost" onClick={() => setShowNewChatDialog(true)}>
              <Plus className="h-4 w-4" />
            </Button>
          </div>

          {isLoading ? (
            <div className="flex justify-center p-4">
              <div className="w-6 h-6 border-2 border-purple-500 border-t-transparent rounded-full animate-spin"></div>
            </div>
          ) : (
            <div className="space-y-1 px-2">
              {filteredChats.map((chat) => (
                <div
                  key={chat.id}
                  className={`flex items-center p-3 rounded-lg cursor-pointer hover:bg-accent transition-colors ${
                    currentChat?.id === chat.id ? "bg-accent" : ""
                  }`}
                  onClick={() => {
                    setCurrentChat(chat)
                    setIsMobileMenuOpen(false)
                  }}
                >
                  <Avatar className="mr-3">
                    <AvatarImage src={chat.avatarUrl || "/placeholder.svg"} />
                    <AvatarFallback>
                      {chat.isMainChat ? (
                        <Sparkles className="h-4 w-4" />
                      ) : chat.isGroup ? (
                        <Users className="h-4 w-4" />
                      ) : (
                        <MessageCircle className="h-4 w-4" />
                      )}
                    </AvatarFallback>
                  </Avatar>

                  <div className="flex-1 min-w-0">
                    <h4 className="font-medium truncate flex items-center gap-1">
                      {chat.name || "Unnamed Chat"}
                      {chat.isMainChat && (
                        <Badge
                          variant="outline"
                          className="ml-1 text-xs bg-gradient-to-r from-purple-500/10 to-cyan-500/10"
                        >
                          Community
                        </Badge>
                      )}
                    </h4>
                    <p className="text-sm text-muted-foreground truncate">
                      {chat.lastMessageText || "No messages yet"}
                    </p>
                  </div>

                  <div className="flex flex-col items-end">
                    <div className="text-xs text-muted-foreground whitespace-nowrap">
                      {formatTime(chat.lastMessageAt)}
                    </div>
                    {chat.unreadCount > 0 && (
                      <Badge
                        variant="default"
                        className="mt-1 min-w-[20px] h-5 text-xs bg-gradient-to-r from-purple-500 to-cyan-500"
                      >
                        {chat.unreadCount}
                      </Badge>
                    )}
                  </div>
                </div>
              ))}

              {filteredChats.length === 0 && !isLoading && (
                <div className="p-4 text-center text-muted-foreground">
                  <p>No chats found</p>
                  <p className="text-sm">Click the + button to create a new chat</p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Feedback Section */}
        <div className="mt-auto">
          <div className="p-4 border-t">
            <FeedbackButton user={user} userData={currentUserData} />

            <Button
              variant="ghost"
              size="sm"
              className="flex items-center gap-2 w-full justify-start mt-2"
              onClick={() => setShowUserFeedback(true)}
            >
              <MessageSquareText className="h-4 w-4" />
              <span>View Your Feedback</span>
            </Button>

            {isAdmin && (
              <Button
                variant="ghost"
                size="sm"
                className="flex items-center gap-2 w-full justify-start mt-2"
                onClick={() => setShowAdminFeedback(true)}
              >
                <ClipboardList className="h-4 w-4" />
                <span>Manage Feedback</span>
              </Button>
            )}
          </div>
        </div>

        {/* User Profile */}
        <div className="p-4 border-t">
          <div
            className="flex items-center cursor-pointer hover:bg-accent rounded-lg p-2"
            onClick={() => {
              setSelectedUserId(user.uid)
              setShowProfileModal(true)
            }}
          >
            <div className="relative">
              <Avatar className="mr-3">
                <AvatarImage src={currentUserData?.avatarUrl || "/placeholder.svg"} />
                <AvatarFallback>{currentUserData?.name ? getInitials(currentUserData.name) : "U"}</AvatarFallback>
              </Avatar>
              <div className="absolute bottom-0 right-2 w-3 h-3 bg-green-500 border-2 border-background rounded-full"></div>
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="font-medium truncate">{currentUserData?.shortName || currentUserData?.name || "User"}</h3>
              <p className="text-xs text-muted-foreground">Online</p>
            </div>
          </div>
        </div>
      </div>

      <NewChatDialog open={showNewChatDialog} onOpenChange={setShowNewChatDialog} currentUser={user} />

      {selectedUserId && (
        <UserProfileModal
          open={showProfileModal}
          onOpenChange={setShowProfileModal}
          userId={selectedUserId}
          currentUser={user}
          isOwnProfile={selectedUserId === user.uid}
        />
      )}

      <AdminFeedbackView open={showAdminFeedback} onOpenChange={setShowAdminFeedback} isAdmin={isAdmin} />

      <UserFeedbackHistory open={showUserFeedback} onOpenChange={setShowUserFeedback} user={user} />
    </>
  )
}
