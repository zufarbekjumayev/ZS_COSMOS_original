"use client"

import type React from "react"

import { useState, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Progress } from "@/components/ui/progress"
import { ref, uploadBytes, getDownloadURL } from "firebase/storage"
import { addDoc, collection, serverTimestamp, updateDoc, doc } from "firebase/firestore"
import { storage, db } from "@/lib/firebase"
import { useToast } from "@/hooks/use-toast"
import type { User } from "firebase/auth"
import type { Chat } from "@/types"
import { ImageIcon, Upload, X, FileImage, Camera } from "lucide-react"

interface ImageUploadProps {
  user: User
  currentChat: Chat
  onImageSent?: () => void
}

export default function ImageUpload({ user, currentChat, onImageSent }: ImageUploadProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [isUploading, setIsUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [caption, setCaption] = useState("")
  const fileInputRef = useRef<HTMLInputElement>(null)
  const { toast } = useToast()

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    // Validate file type
    if (!file.type.startsWith("image/")) {
      toast({
        title: "Invalid File Type",
        description: "Please select an image file (JPG, PNG, GIF, etc.)",
        variant: "destructive",
      })
      return
    }

    // Validate file size (max 10MB)
    const maxSize = 10 * 1024 * 1024 // 10MB
    if (file.size > maxSize) {
      toast({
        title: "File Too Large",
        description: "Please select an image smaller than 10MB",
        variant: "destructive",
      })
      return
    }

    setSelectedFile(file)

    // Create preview
    const reader = new FileReader()
    reader.onload = (e) => {
      setPreview(e.target?.result as string)
    }
    reader.readAsDataURL(file)
    setIsOpen(true)
  }

  const handleUpload = async () => {
    if (!selectedFile || !currentChat) return

    setIsUploading(true)
    setUploadProgress(0)

    try {
      // Create unique filename
      const timestamp = Date.now()
      const filename = `images/${currentChat.id}/${timestamp}_${selectedFile.name}`
      const storageRef = ref(storage, filename)

      // Upload file
      const uploadTask = uploadBytes(storageRef, selectedFile)

      // Simulate progress (Firebase doesn't provide real-time progress for uploadBytes)
      const progressInterval = setInterval(() => {
        setUploadProgress((prev) => {
          if (prev >= 90) {
            clearInterval(progressInterval)
            return 90
          }
          return prev + 10
        })
      }, 200)

      await uploadTask
      clearInterval(progressInterval)
      setUploadProgress(100)

      // Get download URL
      const downloadURL = await getDownloadURL(storageRef)

      // Create message with image
      const messageData = {
        senderId: user.uid,
        text: caption.trim() || "",
        fileUrl: downloadURL,
        fileName: selectedFile.name,
        fileType: selectedFile.type,
        createdAt: serverTimestamp(),
      }

      await addDoc(collection(db, "chats", currentChat.id, "messages"), messageData)

      // Update chat with last message
      await updateDoc(doc(db, "chats", currentChat.id), {
        lastMessageText: caption.trim() || "📷 Image",
        lastMessageAt: serverTimestamp(),
        lastMessageSenderId: user.uid,
      })

      toast({
        title: "Image Sent",
        description: "Your image has been sent successfully!",
      })

      // Reset state
      setSelectedFile(null)
      setPreview(null)
      setCaption("")
      setIsOpen(false)
      onImageSent?.()
    } catch (error) {
      console.error("Error uploading image:", error)
      toast({
        title: "Upload Failed",
        description: "Failed to upload image. Please try again.",
        variant: "destructive",
      })
    } finally {
      setIsUploading(false)
      setUploadProgress(0)
    }
  }

  const handleCancel = () => {
    setSelectedFile(null)
    setPreview(null)
    setCaption("")
    setIsOpen(false)
    setUploadProgress(0)
  }

  const triggerFileSelect = () => {
    fileInputRef.current?.click()
  }

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileSelect}
        className="hidden"
        multiple={false}
      />

      <Button variant="ghost" size="icon" onClick={triggerFileSelect} title="Send Image" className="hover:bg-accent">
        <ImageIcon className="h-4 w-4" />
      </Button>

      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileImage className="h-5 w-5" />
              Send Image
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            {preview && (
              <div className="relative">
                <img
                  src={preview || "/placeholder.svg"}
                  alt="Preview"
                  className="w-full max-h-64 object-contain rounded-lg border"
                />
                <Button
                  variant="ghost"
                  size="icon"
                  className="absolute top-2 right-2 bg-background/80 hover:bg-background"
                  onClick={handleCancel}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            )}

            {selectedFile && (
              <div className="text-sm text-muted-foreground">
                <p>
                  <strong>File:</strong> {selectedFile.name}
                </p>
                <p>
                  <strong>Size:</strong> {(selectedFile.size / 1024 / 1024).toFixed(2)} MB
                </p>
                <p>
                  <strong>Type:</strong> {selectedFile.type}
                </p>
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="caption">Caption (optional)</Label>
              <Input
                id="caption"
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="Add a caption to your image..."
                disabled={isUploading}
              />
            </div>

            {isUploading && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span>Uploading...</span>
                  <span>{uploadProgress}%</span>
                </div>
                <Progress value={uploadProgress} className="w-full" />
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={handleCancel} disabled={isUploading}>
              Cancel
            </Button>
            <Button onClick={handleUpload} disabled={!selectedFile || isUploading}>
              {isUploading ? (
                <>
                  <Upload className="mr-2 h-4 w-4 animate-pulse" />
                  Uploading...
                </>
              ) : (
                <>
                  <Camera className="mr-2 h-4 w-4" />
                  Send Image
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
