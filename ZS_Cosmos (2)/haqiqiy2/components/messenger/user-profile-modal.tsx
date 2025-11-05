"use client"

import type React from "react"

import { useState, useEffect } from "react"
import { doc, getDoc, updateDoc } from "firebase/firestore"
import { ref, uploadBytes, getDownloadURL } from "firebase/storage"
import { updateProfile } from "firebase/auth"
import { db, storage } from "@/lib/firebase"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import type { User } from "firebase/auth"
import type { UserData } from "@/types"
import { useToast } from "@/hooks/use-toast"
import { Camera, Mail, Calendar, MessageCircle } from "lucide-react"

interface UserProfileModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  userId: string
  currentUser: User
  isOwnProfile?: boolean
}

export default function UserProfileModal({
  open,
  onOpenChange,
  userId,
  currentUser,
  isOwnProfile = false,
}: UserProfileModalProps) {
  const [userData, setUserData] = useState<UserData | null>(null)
  const [isEditing, setIsEditing] = useState(false)
  const [editName, setEditName] = useState("")
  const [editBio, setEditBio] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [avatarFile, setAvatarFile] = useState<File | null>(null)
  const { toast } = useToast()

  useEffect(() => {
    if (open && userId) {
      loadUserData()
    }
  }, [open, userId])

  const loadUserData = async () => {
    try {
      console.log("Loading user data for:", userId)
      const userDoc = await getDoc(doc(db, "users", userId))
      if (userDoc.exists()) {
        const data = userDoc.data() as UserData
        console.log("User data loaded:", data)
        setUserData(data)
        setEditName(data.name || "")
        setEditBio(data.bio || "")
      } else {
        console.error("User document does not exist")
        toast({
          title: "Error",
          description: "User profile not found",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Error loading user data:", error)
      toast({
        title: "Error",
        description: "Failed to load user profile",
        variant: "destructive",
      })
    }
  }

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setAvatarFile(e.target.files[0])
    }
  }

  const uploadAvatar = async (file: File): Promise<string | null> => {
    try {
      const storageRef = ref(storage, `avatars/${currentUser.uid}`)
      await uploadBytes(storageRef, file)
      return await getDownloadURL(storageRef)
    } catch (error) {
      console.error("Error uploading avatar:", error)
      return null
    }
  }

  const saveProfile = async () => {
    if (!isOwnProfile) return

    setIsLoading(true)
    try {
      const updateData: any = {
        name: editName.trim(),
        shortName: editName.trim().split(" ")[0],
        bio: editBio.trim(),
      }

      // Upload avatar if selected
      if (avatarFile) {
        const avatarUrl = await uploadAvatar(avatarFile)
        if (avatarUrl) {
          updateData.avatarUrl = avatarUrl
        }
      }

      // Update Firestore
      await updateDoc(doc(db, "users", currentUser.uid), updateData)

      // Update Firebase Auth profile
      await updateProfile(currentUser, {
        displayName: editName.trim(),
        photoURL: updateData.avatarUrl || currentUser.photoURL,
      })

      // Reload user data
      await loadUserData()

      toast({
        title: "Success",
        description: "Profile updated successfully!",
      })

      setIsEditing(false)
      setAvatarFile(null)
    } catch (error) {
      console.error("Error saving profile:", error)
      toast({
        title: "Error",
        description: "Failed to update profile",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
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

  const formatDate = (timestamp: any) => {
    if (!timestamp) return "Unknown"
    try {
      return timestamp.toDate().toLocaleDateString()
    } catch {
      return "Unknown"
    }
  }

  if (!userData) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent>
          <div className="flex items-center justify-center p-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          </div>
        </DialogContent>
      </Dialog>
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{isOwnProfile ? "My Profile" : `${userData.name}'s Profile`}</DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          {/* Avatar Section */}
          <div className="flex flex-col items-center space-y-4">
            <div className="relative">
              <Avatar className="w-24 h-24">
                <AvatarImage src={avatarFile ? URL.createObjectURL(avatarFile) : userData.avatarUrl} />
                <AvatarFallback className="text-2xl">{getInitials(userData.name)}</AvatarFallback>
              </Avatar>

              {isOwnProfile && isEditing && (
                <label className="absolute bottom-0 right-0 bg-primary text-primary-foreground p-2 rounded-full cursor-pointer hover:bg-primary/90">
                  <Camera className="h-4 w-4" />
                  <input type="file" accept="image/*" onChange={handleAvatarChange} className="hidden" />
                </label>
              )}
            </div>

            <div className="flex items-center gap-2">
              {userData.online ? (
                <Badge variant="default" className="bg-green-500">
                  Online
                </Badge>
              ) : (
                <Badge variant="secondary">Offline</Badge>
              )}
            </div>
          </div>

          {/* Profile Information */}
          <div className="space-y-4">
            {isEditing && isOwnProfile ? (
              <>
                <div className="space-y-2">
                  <Label htmlFor="edit-name">Name</Label>
                  <Input
                    id="edit-name"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    placeholder="Enter your name"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="edit-bio">Bio</Label>
                  <Textarea
                    id="edit-bio"
                    value={editBio}
                    onChange={(e) => setEditBio(e.target.value)}
                    placeholder="Tell us about yourself..."
                    rows={3}
                  />
                </div>
              </>
            ) : (
              <>
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <span className="font-medium">Name:</span>
                  </div>
                  <p className="font-medium">{userData.name || "No name set"}</p>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Mail className="h-4 w-4" />
                    <span className="font-medium">Email:</span>
                  </div>
                  <p className="text-sm">{userData.email}</p>
                </div>

                {userData.bio && (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <span className="font-medium">Bio:</span>
                    </div>
                    <p className="text-sm">{userData.bio}</p>
                  </div>
                )}

                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Calendar className="h-4 w-4" />
                    <span className="font-medium">Joined:</span>
                  </div>
                  <p className="text-sm">{formatDate(userData.createdAt)}</p>
                </div>
              </>
            )}
          </div>

          {/* Action Buttons */}
          <div className="flex justify-end space-x-2">
            {isOwnProfile ? (
              isEditing ? (
                <>
                  <Button variant="outline" onClick={() => setIsEditing(false)}>
                    Cancel
                  </Button>
                  <Button onClick={saveProfile} disabled={isLoading}>
                    {isLoading ? "Saving..." : "Save Changes"}
                  </Button>
                </>
              ) : (
                <Button onClick={() => setIsEditing(true)}>Edit Profile</Button>
              )
            ) : (
              <Button className="flex items-center gap-2">
                <MessageCircle className="h-4 w-4" />
                Send Message
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
