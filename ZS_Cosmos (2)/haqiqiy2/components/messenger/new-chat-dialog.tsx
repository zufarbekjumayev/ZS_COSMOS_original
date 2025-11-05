"use client"

import { useState } from "react"
import type { User } from "firebase/auth"
import { collection, addDoc, serverTimestamp, query, where, getDocs, doc, getDoc } from "firebase/firestore"
import { db } from "@/lib/firebase"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useToast } from "@/hooks/use-toast"
import { X, Plus, Users, MessageCircle } from "lucide-react"

interface NewChatDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  currentUser: User
}

export default function NewChatDialog({ open, onOpenChange, currentUser }: NewChatDialogProps) {
  const [chatType, setChatType] = useState<"group" | "private">("group")
  const [groupName, setGroupName] = useState("")
  const [userEmail, setUserEmail] = useState("")
  const [memberEmail, setMemberEmail] = useState("")
  const [selectedMembers, setSelectedMembers] = useState<string[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const { toast } = useToast()

  const addMemberToList = async () => {
    const email = memberEmail.trim()

    if (!email) {
      toast({
        title: "Error",
        description: "Please enter an email",
        variant: "destructive",
      })
      return
    }

    if (email === currentUser.email) {
      toast({
        title: "Error",
        description: "You cannot add yourself",
        variant: "destructive",
      })
      return
    }

    if (selectedMembers.includes(email)) {
      toast({
        title: "Info",
        description: "Email already in the list",
      })
      return
    }

    // Check if user exists
    try {
      const q = query(collection(db, "users"), where("email", "==", email))
      const querySnapshot = await getDocs(q)

      if (querySnapshot.empty) {
        toast({
          title: "Error",
          description: "User not found",
          variant: "destructive",
        })
        return
      }

      setSelectedMembers([...selectedMembers, email])
      setMemberEmail("")

      toast({
        title: "Success",
        description: "Member added to list",
      })
    } catch (error) {
      console.error("Error verifying user:", error)
      toast({
        title: "Error",
        description: "Failed to verify user",
        variant: "destructive",
      })
    }
  }

  const removeMember = (email: string) => {
    setSelectedMembers(selectedMembers.filter((m) => m !== email))
  }

  const createGroupChat = async () => {
    if (!groupName.trim()) {
      toast({
        title: "Error",
        description: "Please enter a group name",
        variant: "destructive",
      })
      return
    }

    if (selectedMembers.length === 0) {
      toast({
        title: "Error",
        description: "Please add at least one member",
        variant: "destructive",
      })
      return
    }

    setIsLoading(true)
    try {
      // Get member UIDs
      const memberUIDs = [currentUser.uid]

      for (const email of selectedMembers) {
        const q = query(collection(db, "users"), where("email", "==", email))
        const querySnapshot = await getDocs(q)
        if (!querySnapshot.empty) {
          memberUIDs.push(querySnapshot.docs[0].id)
        }
      }

      const chatData = {
        name: groupName.trim(),
        members: memberUIDs,
        createdAt: serverTimestamp(),
        lastMessageAt: serverTimestamp(),
        lastMessageText: `${currentUser.displayName || currentUser.email} created the group`,
        lastMessageSenderId: "system",
        unreadCount: 0,
        isGroup: true,
        createdBy: currentUser.uid,
      }

      const docRef = await addDoc(collection(db, "chats"), chatData)

      // Add system message
      await addDoc(collection(db, "chats", docRef.id, "messages"), {
        text: `${currentUser.displayName || currentUser.email} created the group`,
        system: true,
        createdAt: serverTimestamp(),
      })

      toast({
        title: "Success",
        description: "Group chat created successfully!",
      })

      resetForm()
      onOpenChange(false)
    } catch (error) {
      console.error("Error creating group chat:", error)
      toast({
        title: "Error",
        description: "Failed to create group chat. Please check your connection and try again.",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  const createPrivateChat = async () => {
    if (!userEmail.trim()) {
      toast({
        title: "Error",
        description: "Please enter user email",
        variant: "destructive",
      })
      return
    }

    if (userEmail === currentUser.email) {
      toast({
        title: "Error",
        description: "You cannot create a chat with yourself",
        variant: "destructive",
      })
      return
    }

    setIsLoading(true)
    try {
      // Check if user exists
      const q = query(collection(db, "users"), where("email", "==", userEmail.trim()))
      const querySnapshot = await getDocs(q)

      if (querySnapshot.empty) {
        toast({
          title: "Error",
          description: "User not found",
          variant: "destructive",
        })
        setIsLoading(false)
        return
      }

      const otherUser = querySnapshot.docs[0].id
      const otherUserData = querySnapshot.docs[0].data()

      // Check if chat already exists
      const chatQuery = query(collection(db, "chats"), where("members", "array-contains", currentUser.uid))

      const chatQuerySnapshot = await getDocs(chatQuery)
      let existingChatId = null

      chatQuerySnapshot.forEach((doc) => {
        const chatData = doc.data()
        if (chatData.members.includes(otherUser) && chatData.members.length === 2 && !chatData.isGroup) {
          existingChatId = doc.id
        }
      })

      if (existingChatId) {
        toast({
          title: "Info",
          description: "Chat already exists with this user",
        })

        // Get the existing chat and select it
        const existingChatDoc = await getDoc(doc(db, "chats", existingChatId))
        if (existingChatDoc.exists()) {
          // You could emit an event or use a callback to select this chat
        }

        onOpenChange(false)
        return
      }

      // Create new private chat
      const chatData = {
        name: otherUserData.name || otherUserData.email || "Private Chat",
        members: [currentUser.uid, otherUser],
        createdAt: serverTimestamp(),
        lastMessageAt: serverTimestamp(),
        lastMessageText: "Chat created",
        lastMessageSenderId: "system",
        unreadCount: 0,
        isGroup: false,
        createdBy: currentUser.uid,
      }

      const chatRef = await addDoc(collection(db, "chats"), chatData)

      // Add welcome message
      await addDoc(collection(db, "chats", chatRef.id, "messages"), {
        text: "Chat created",
        system: true,
        createdAt: serverTimestamp(),
      })

      toast({
        title: "Success",
        description: "Private chat created successfully!",
      })

      resetForm()
      onOpenChange(false)
    } catch (error) {
      console.error("Error creating private chat:", error)
      toast({
        title: "Error",
        description: "Failed to create private chat. Please check your connection and try again.",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  const resetForm = () => {
    setGroupName("")
    setUserEmail("")
    setMemberEmail("")
    setSelectedMembers([])
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <MessageCircle className="h-5 w-5" />
            Create New Chat
          </DialogTitle>
        </DialogHeader>

        <Tabs value={chatType} onValueChange={(value) => setChatType(value as "group" | "private")}>
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="group" className="flex items-center gap-2">
              <Users className="h-4 w-4" />
              Group Chat
            </TabsTrigger>
            <TabsTrigger value="private" className="flex items-center gap-2">
              <MessageCircle className="h-4 w-4" />
              Private Chat
            </TabsTrigger>
          </TabsList>

          <TabsContent value="group" className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="group-name">Group Name *</Label>
              <Input
                id="group-name"
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                placeholder="Enter group name"
                maxLength={50}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="member-email">Add Members</Label>
              <div className="flex gap-2">
                <Input
                  id="member-email"
                  type="email"
                  value={memberEmail}
                  onChange={(e) => setMemberEmail(e.target.value)}
                  placeholder="Enter member email"
                  onKeyPress={(e) => e.key === "Enter" && addMemberToList()}
                />
                <Button type="button" onClick={addMemberToList} size="icon">
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
            </div>

            {selectedMembers.length > 0 && (
              <div className="space-y-2">
                <Label>Selected Members ({selectedMembers.length})</Label>
                <div className="max-h-32 overflow-y-auto space-y-1 p-2 border rounded-md">
                  {selectedMembers.map((email) => (
                    <div key={email} className="flex items-center justify-between p-2 bg-muted rounded">
                      <span className="text-sm">{email}</span>
                      <Button type="button" variant="ghost" size="sm" onClick={() => removeMember(email)}>
                        <X className="h-3 w-3" />
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex justify-end space-x-2">
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button onClick={createGroupChat} disabled={isLoading}>
                {isLoading ? "Creating..." : "Create Group"}
              </Button>
            </div>
          </TabsContent>

          <TabsContent value="private" className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="user-email">User Email *</Label>
              <Input
                id="user-email"
                type="email"
                value={userEmail}
                onChange={(e) => setUserEmail(e.target.value)}
                placeholder="Enter user email"
              />
            </div>

            <div className="flex justify-end space-x-2">
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button onClick={createPrivateChat} disabled={isLoading}>
                {isLoading ? "Creating..." : "Create Chat"}
              </Button>
            </div>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  )
}
