"use client"

import { useState } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { addDoc, collection, serverTimestamp } from "firebase/firestore"
import { db } from "@/lib/firebase"
import { TelegramService } from "@/lib/telegram-service"
import { useToast } from "@/hooks/use-toast"
import type { User } from "firebase/auth"
import type { UserData } from "@/types"
import { MessageSquarePlus, Send } from "lucide-react"

interface FeedbackDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  user: User
  userData: UserData | null
}

export default function FeedbackDialog({ open, onOpenChange, user, userData }: FeedbackDialogProps) {
  const [rating, setRating] = useState<number>(5)
  const [category, setCategory] = useState<string>("general")
  const [message, setMessage] = useState<string>("")
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false)
  const [telegramStatus, setTelegramStatus] = useState<"idle" | "success" | "error">("idle")
  const { toast } = useToast()

  const handleSubmit = async () => {
    if (!message.trim()) {
      toast({
        title: "Error",
        description: "Please enter feedback message",
        variant: "destructive",
      })
      return
    }

    setIsSubmitting(true)
    setTelegramStatus("idle")

    try {
      // Prepare feedback data
      const feedbackData = {
        userId: user.uid,
        userName: userData?.name || user.displayName || "Anonymous",
        userEmail: userData?.email || user.email || "unknown",
        rating,
        category,
        message: message.trim(),
        createdAt: serverTimestamp(),
        status: "pending",
      }

      // Save to Firestore
      const docRef = await addDoc(collection(db, "feedback"), feedbackData)

      // Send to Telegram
      let telegramSuccess = false
      try {
        // Create a timestamp for Telegram since serverTimestamp() isn't immediately available
        const telegramFeedback = {
          ...feedbackData,
          createdAt: { toDate: () => new Date() },
        }

        telegramSuccess = await TelegramService.sendFeedbackNotification(telegramFeedback)
        setTelegramStatus(telegramSuccess ? "success" : "error")

        // Update the feedback document with Telegram status
        await addDoc(collection(db, "feedback", docRef.id, "notifications"), {
          type: "telegram",
          success: telegramSuccess,
          sentAt: serverTimestamp(),
        })
      } catch (telegramError) {
        console.error("Telegram notification failed:", telegramError)
        setTelegramStatus("error")
      }

      toast({
        title: "Feedback Submitted",
        description: telegramSuccess
          ? "Thank you for your feedback! Our team has been notified instantly."
          : "Thank you for your feedback! It has been saved successfully.",
      })

      // Reset form
      setRating(5)
      setCategory("general")
      setMessage("")
      onOpenChange(false)
    } catch (error) {
      console.error("Error submitting feedback:", error)
      toast({
        title: "Error",
        description: "Failed to submit feedback. Please try again.",
        variant: "destructive",
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <MessageSquarePlus className="h-5 w-5" />
            Send Feedback
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label>How would you rate your experience?</Label>
            <RadioGroup
              value={rating.toString()}
              onValueChange={(value) => setRating(Number.parseInt(value))}
              className="flex justify-between"
            >
              {[1, 2, 3, 4, 5].map((value) => (
                <div key={value} className="flex flex-col items-center gap-1">
                  <RadioGroupItem value={value.toString()} id={`rating-${value}`} className="sr-only" />
                  <Label
                    htmlFor={`rating-${value}`}
                    className={`cursor-pointer text-2xl ${
                      rating >= value ? "text-yellow-400" : "text-muted-foreground"
                    }`}
                    onClick={() => setRating(value)}
                  >
                    ★
                  </Label>
                  <span className="text-xs">{value}</span>
                </div>
              ))}
            </RadioGroup>
          </div>

          <div className="space-y-2">
            <Label htmlFor="category">Feedback Category</Label>
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger>
                <SelectValue placeholder="Select category" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="general">General</SelectItem>
                <SelectItem value="bug">Bug Report</SelectItem>
                <SelectItem value="feature">Feature Request</SelectItem>
                <SelectItem value="ui">User Interface</SelectItem>
                <SelectItem value="performance">Performance</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="message">Your Feedback</Label>
            <Textarea
              id="message"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Please share your thoughts, suggestions, or report issues..."
              rows={5}
            />
          </div>

          <div className="text-xs text-muted-foreground bg-muted/50 p-3 rounded-md">
            <div className="flex items-center gap-2 mb-1">
              <Send className="h-3 w-3" />
              <span className="font-medium">Instant Notification</span>
            </div>
            Your feedback will be instantly forwarded to our development team via Telegram for immediate attention.
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={isSubmitting}>
            {isSubmitting ? "Submitting..." : "Submit Feedback"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
