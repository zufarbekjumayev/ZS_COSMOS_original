"use client"

import { useState } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import {
  collection,
  query,
  where,
  getDocs,
  updateDoc,
  doc,
  arrayUnion,
  addDoc,
  serverTimestamp,
} from "firebase/firestore"
import { db } from "@/lib/firebase"
import { useToast } from "@/hooks/use-toast"
import type { User } from "firebase/auth"
import type { Chat, UserData } from "@/types"
import { UserPlus, X, Plus, Search } from "lucide-react"

interface AddMembersDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  chat: Chat
  currentUser: User
  currentMembers: UserData[]
}

export default function AddMembersDialog({
  open,
  onOpenChange,
  chat,
  currentUser,
  currentMembers,
}: AddMembersDialogProps) {
  const [searchEmail, setSearchEmail] = useState("")
  const [selectedUsers, setSelectedUsers] = useState<UserData[]>([])
  const [searchResults, setSearchResults] = useState<UserData[]>([])
  const [isSearching, setIsSearching] = useState(false)
  const [isAdding, setIsAdding] = useState(false)
  const { toast } = useToast()

  const searchUsers = async () => {
    if (!searchEmail.trim()) {
      setSearchResults([])
      return
    }

    setIsSearching(true)
    try {
      const q = query(collection(db, "users"), where("email", "==", searchEmail.trim().toLowerCase()))
      const querySnapshot = await getDocs(q)

      const users: UserData[] = []
      querySnapshot.forEach((doc) => {
        const userData = { id: doc.id, ...doc.data() } as UserData & { id: string }

        // Don't show current user or existing members
        if (
          userData.id !== currentUser.uid &&
          !currentMembers.some((member) => member.id === userData.id) &&
          !selectedUsers.some((user) => user.id === userData.id)
        ) {
          users.push(userData)
        }
      })

      setSearchResults(users)

      if (users.length === 0) {
        toast({
          title: "No users found",
          description: "No users found with that email address or they're already in the group",
        })
      }
    } catch (error) {
      console.error("Error searching users:", error)
      toast({
        title: "Error",
        description: "Failed to search for users",
        variant: "destructive",
      })
    } finally {
      setIsSearching(false)
    }
  }

  const addUserToSelection = (user: UserData & { id: string }) => {
    setSelectedUsers([...selectedUsers, user])
    setSearchResults(searchResults.filter((u) => u.id !== user.id))
    setSearchEmail("")
  }

  const removeUserFromSelection = (userId: string) => {
    setSelectedUsers(selectedUsers.filter((user) => user.id !== userId))
  }

  const addMembersToGroup = async () => {
    if (selectedUsers.length === 0) {
      toast({
        title: "No users selected",
        description: "Please select at least one user to add",
        variant: "destructive",
      })
      return
    }

    setIsAdding(true)
    try {
      const newMemberIds = selectedUsers.map((user) => user.id)

      // Update chat members
      await updateDoc(doc(db, "chats", chat.id), {
        members: arrayUnion(...newMemberIds),
      })

      // Add system message for each new member
      for (const user of selectedUsers) {
        await addDoc(collection(db, "chats", chat.id, "messages"), {
          text: `${user.name} was added to the group by ${currentUser.displayName || currentUser.email}`,
          system: true,
          createdAt: serverTimestamp(),
        })
      }

      toast({
        title: "Members added",
        description: `Successfully added ${selectedUsers.length} member${selectedUsers.length > 1 ? "s" : ""} to the group`,
      })

      // Reset state
      setSelectedUsers([])
      setSearchResults([])
      setSearchEmail("")
      onOpenChange(false)
    } catch (error) {
      console.error("Error adding members:", error)
      toast({
        title: "Error",
        description: "Failed to add members to the group",
        variant: "destructive",
      })
    } finally {
      setIsAdding(false)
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

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <UserPlus className="h-5 w-5" />
            Add Members to {chat.name}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Search for users */}
          <div className="space-y-2">
            <Label htmlFor="search-email">Search by Email</Label>
            <div className="flex gap-2">
              <Input
                id="search-email"
                type="email"
                value={searchEmail}
                onChange={(e) => setSearchEmail(e.target.value)}
                placeholder="Enter user email..."
                onKeyPress={(e) => e.key === "Enter" && searchUsers()}
              />
              <Button onClick={searchUsers} disabled={isSearching || !searchEmail.trim()}>
                {isSearching ? (
                  <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                ) : (
                  <Search className="h-4 w-4" />
                )}
              </Button>
            </div>
          </div>

          {/* Search results */}
          {searchResults.length > 0 && (
            <div className="space-y-2">
              <Label>Search Results</Label>
              <div className="max-h-32 overflow-y-auto space-y-1">
                {searchResults.map((user) => (
                  <div key={user.id} className="flex items-center justify-between p-2 bg-muted rounded-md">
                    <div className="flex items-center gap-2">
                      <Avatar className="h-8 w-8">
                        <AvatarImage src={user.avatarUrl || "/placeholder.svg"} />
                        <AvatarFallback className="text-xs">{getInitials(user.name)}</AvatarFallback>
                      </Avatar>
                      <div>
                        <p className="text-sm font-medium">{user.name}</p>
                        <p className="text-xs text-muted-foreground">{user.email}</p>
                      </div>
                    </div>
                    <Button size="sm" onClick={() => addUserToSelection(user as UserData & { id: string })}>
                      <Plus className="h-3 w-3" />
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Selected users */}
          {selectedUsers.length > 0 && (
            <div className="space-y-2">
              <Label>Selected Members ({selectedUsers.length})</Label>
              <div className="max-h-32 overflow-y-auto space-y-1">
                {selectedUsers.map((user) => (
                  <div
                    key={user.id}
                    className="flex items-center justify-between p-2 bg-telegram-primary/10 rounded-md"
                  >
                    <div className="flex items-center gap-2">
                      <Avatar className="h-8 w-8">
                        <AvatarImage src={user.avatarUrl || "/placeholder.svg"} />
                        <AvatarFallback className="text-xs">{getInitials(user.name)}</AvatarFallback>
                      </Avatar>
                      <div>
                        <p className="text-sm font-medium">{user.name}</p>
                        <p className="text-xs text-muted-foreground">{user.email}</p>
                      </div>
                    </div>
                    <Button size="sm" variant="ghost" onClick={() => removeUserFromSelection(user.id)}>
                      <X className="h-3 w-3" />
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Current members info */}
          <div className="text-sm text-muted-foreground">Current members: {currentMembers.length}</div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={addMembersToGroup} disabled={isAdding || selectedUsers.length === 0}>
            {isAdding ? "Adding..." : `Add ${selectedUsers.length} Member${selectedUsers.length > 1 ? "s" : ""}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
