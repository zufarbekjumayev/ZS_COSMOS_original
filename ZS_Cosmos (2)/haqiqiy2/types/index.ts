import type { Timestamp } from "firebase/firestore"

export interface UserData {
  name: string
  shortName: string
  email: string
  avatarUrl?: string
  bio?: string
  createdAt: Timestamp
  lastSeen: Timestamp
  online: boolean
}

export interface Chat {
  id: string
  name: string
  members: string[]
  avatarUrl?: string
  createdAt: Timestamp
  lastMessageAt: Timestamp
  lastMessageText: string
  lastMessageSenderId: string | null
  unreadCount: number
  isGroup?: boolean
  isMainChat?: boolean
  createdBy: string
  description?: string
}

export interface Message {
  id: string
  senderId: string
  text: string
  createdAt: Timestamp
  edited?: boolean
  fileUrl?: string
  fileName?: string
  fileType?: string
  audioUrl?: string
  replyTo?: string
  reactions?: { [emoji: string]: string[] }
  system?: boolean
}

export interface Feedback {
  id?: string
  userId: string
  userName: string
  userEmail: string
  rating: number
  category: string
  message: string
  createdAt: Timestamp
  status: "pending" | "reviewed" | "resolved"
  adminResponse?: string
  adminResponseAt?: Timestamp
}
