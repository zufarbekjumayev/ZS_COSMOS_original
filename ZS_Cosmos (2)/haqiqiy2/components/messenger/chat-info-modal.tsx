"use client"

import { useState } from "react"
import { doc, updateDoc, arrayRemove, addDoc, serverTimestamp, collection } from "firebase/firestore"
import { db } from "@/lib/firebase"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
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
import type { User } from "firebase/auth"
import type { Chat, UserData } from "@/types"
import { useToast } from "@/hooks/use-toast"
import { Users, Calendar, Edit, Check, X, UserPlus, MoreVertical, Crown, UserMinus } from "lucide-react"
import AddMembersDialog from "./add-members-dialog"

interface ChatInfoModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  chat: Chat
  currentUser: User
  members: UserData[]
  onUserClick: (userId: string) => void
}

export default function ChatInfoModal({
  open,
  onOpenChange,
  chat,
  currentUser,
  members,
  onUserClick,
}: ChatInfoModalProps) {
  const [isEditing, setIsEditing] = useState(false)
  const [editName, setEditName] = useState(chat.name || "")
  const [isLoading, setIsLoading] = useState(false)
  const [activeTab, setActiveTab] = useState<"members" | "media">("members")
  const [showAddMembers, setShowAddMembers] = useState(false)
  const [memberToRemove, setMemberToRemove] = useState<UserData | null>(null)
  const [showRemoveDialog, setShowRemoveDialog] = useState(false)
  const { toast } = useToast()

  const isCreator = chat.createdBy === currentUser.uid
  const isAdmin = isCreator // In a more complex app, you might have multiple admins

  const handleSave = async () => {
    if (!isEditing || !editName.trim()) return

    setIsLoading(true)
    try {
      await updateDoc(doc(db, "chats", chat.id), {
        name: editName.trim(),
      })

      // Add system message about name change
      await addDoc(collection(db, "chats", chat.id, "messages"), {
        text: `${currentUser.displayName || currentUser.email} changed the group name to "${editName.trim()}"`,
        system: true,
        createdAt: serverTimestamp(),
      })

      toast({
        title: "Success",
        description: "Group name updated successfully!",
      })

      setIsEditing(false)
    } catch (error) {
      console.error("Error updating chat name:", error)
      toast({
        title: "Error",
        description: "Failed to update group name",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  const handleRemoveMember = async () => {
    if (!memberToRemove || !isAdmin) return

    setIsLoading(true)
    try {
      // Remove member from chat
      await updateDoc(doc(db, "chats", chat.id), {
        members: arrayRemove(memberToRemove.id),
      })

      // Add system message
      await addDoc(collection(db, "chats", chat.id, "messages"), {
        text: `${memberToRemove.name} was removed from the group by ${currentUser.displayName || currentUser.email}`,
        system: true,
        createdAt: serverTimestamp(),
      })

      toast({
        title: "Member removed",
        description: `${memberToRemove.name} has been removed from the group`,
      })

      setShowRemoveDialog(false)
      setMemberToRemove(null)
    } catch (error) {
      console.error("Error removing member:", error)
      toast({
        title: "Error",
        description: "Failed to remove member",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  const formatDate = (timestamp: any) => {
    if (!timestamp) return "Unknown"
    try {
      return timestamp.toDate().toLocaleDateString()
    } catch {
      return "Unknown"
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
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              Group Information
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-6">
            {/* Group Name Section */}
            <div className="flex flex-col items-center space-y-4">
              <Avatar className="w-20 h-20">
                <AvatarImage src={chat.avatarUrl || "/placeholder.svg"} />
                <AvatarFallback className="text-xl">
                  <Users className="h-8 w-8" />
                </AvatarFallback>
              </Avatar>

              {isEditing ? (
                <div className="flex items-center gap-2 w-full">
                  <Input
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    placeholder="Enter group name"
                    className="flex-1"
                  />
                  <Button size="icon" onClick={handleSave} disabled={isLoading}>
                    <Check className="h-4 w-4" />
                  </Button>
                  <Button size="icon" variant="outline" onClick={() => setIsEditing(false)} disabled={isLoading}>
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <h3 className="text-xl font-medium">{chat.name || "Unnamed Group"}</h3>
                  {isAdmin && !chat.isMainChat && (
                    <Button variant="ghost" size="icon" onClick={() => setIsEditing(true)}>
                      <Edit className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              )}

              <div className="flex items-center gap-2">
                {chat.isMainChat && (
                  <Badge variant="outline" className="text-xs">
                    Main Chat
                  </Badge>
                )}
                <Badge variant="outline" className="text-xs">
                  Group
                </Badge>
              </div>

              <div className="text-sm text-muted-foreground flex items-center gap-1">
                <Calendar className="h-3 w-3" />
                <span>Created {formatDate(chat.createdAt)}</span>
              </div>
            </div>

            {/* Tabs */}
            <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as "members" | "media")}>
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="members">Members ({members.length})</TabsTrigger>
                <TabsTrigger value="media">Media</TabsTrigger>
              </TabsList>

              <TabsContent value="members" className="space-y-4">
                {/* Add Members Button */}
                {isAdmin && !chat.isMainChat && (
                  <Button
                    onClick={() => setShowAddMembers(true)}
                    className="w-full flex items-center gap-2"
                    variant="outline"
                  >
                    <UserPlus className="h-4 w-4" />
                    Add Members
                  </Button>
                )}

                <div className="max-h-60 overflow-y-auto space-y-2">
                  {members.map((member) => (
                    <div key={member.id} className="flex items-center p-2 hover:bg-muted rounded-md">
                      <div className="relative cursor-pointer" onClick={() => onUserClick(member.id)}>
                        <Avatar className="h-10 w-10 mr-3">
                          <AvatarImage src={member.avatarUrl || "/placeholder.svg"} />
                          <AvatarFallback>{getInitials(member.name)}</AvatarFallback>
                        </Avatar>
                        {member.online && (
                          <div className="absolute bottom-0 right-2 w-2.5 h-2.5 bg-green-500 border-2 border-background rounded-full"></div>
                        )}
                      </div>
                      <div className="flex-1 cursor-pointer" onClick={() => onUserClick(member.id)}>
                        <p className="font-medium text-sm">{member.name}</p>
                        <p className="text-xs text-muted-foreground">{member.email}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        {member.id === chat.createdBy && (
                          <Badge variant="outline" className="text-xs flex items-center gap-1">
                            <Crown className="h-3 w-3" />
                            Creator
                          </Badge>
                        )}
                        {isAdmin &&
                          member.id !== currentUser.uid &&
                          member.id !== chat.createdBy &&
                          !chat.isMainChat && (
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon" className="h-8 w-8">
                                  <MoreVertical className="h-3 w-3" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem
                                  onClick={() => {
                                    setMemberToRemove(member)
                                    setShowRemoveDialog(true)
                                  }}
                                  className="text-destructive"
                                >
                                  <UserMinus className="mr-2 h-4 w-4" />
                                  Remove from Group
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          )}
                      </div>
                    </div>
                  ))}
                </div>
              </TabsContent>

              <TabsContent value="media">
                <div className="h-40 flex items-center justify-center text-muted-foreground">
                  <p>No media files yet</p>
                </div>
              </TabsContent>
            </Tabs>
          </div>
        </DialogContent>
      </Dialog>

      {/* Add Members Dialog */}
      <AddMembersDialog
        open={showAddMembers}
        onOpenChange={setShowAddMembers}
        chat={chat}
        currentUser={currentUser}
        currentMembers={members}
      />

      {/* Remove Member Confirmation Dialog */}
      <AlertDialog open={showRemoveDialog} onOpenChange={setShowRemoveDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove Member</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to remove {memberToRemove?.name} from this group? They will no longer be able to see
              new messages.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isLoading}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleRemoveMember}
              disabled={isLoading}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isLoading ? "Removing..." : "Remove"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
