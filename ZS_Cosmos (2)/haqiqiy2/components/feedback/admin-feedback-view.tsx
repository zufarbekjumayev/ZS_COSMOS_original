"use client"

import { useState, useEffect } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
import { collection, query, orderBy, onSnapshot, doc, updateDoc, serverTimestamp, where } from "firebase/firestore"
import { db } from "@/lib/firebase"
import { TelegramService } from "@/lib/telegram-service"
import { useToast } from "@/hooks/use-toast"
import type { Feedback } from "@/types"
import { ClipboardList, CheckCircle, AlertCircle, Clock, Send } from "lucide-react"

interface AdminFeedbackViewProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  isAdmin: boolean
}

export default function AdminFeedbackView({ open, onOpenChange, isAdmin }: AdminFeedbackViewProps) {
  const [feedbackItems, setFeedbackItems] = useState<Feedback[]>([])
  const [activeTab, setActiveTab] = useState<string>("pending")
  const [selectedFeedback, setSelectedFeedback] = useState<Feedback | null>(null)
  const [adminResponse, setAdminResponse] = useState<string>("")
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false)
  const [resendingToTelegram, setResendingToTelegram] = useState<boolean>(false)
  const { toast } = useToast()

  useEffect(() => {
    if (!open || !isAdmin) return

    const q = query(collection(db, "feedback"), where("status", "==", activeTab), orderBy("createdAt", "desc"))

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const items: Feedback[] = []
      snapshot.forEach((doc) => {
        items.push({ id: doc.id, ...doc.data() } as Feedback)
      })
      setFeedbackItems(items)
    })

    return () => unsubscribe()
  }, [open, isAdmin, activeTab])

  const handleTabChange = (value: string) => {
    setActiveTab(value)
    setSelectedFeedback(null)
  }

  const handleSelectFeedback = (feedback: Feedback) => {
    setSelectedFeedback(feedback)
    setAdminResponse(feedback.adminResponse || "")
  }

  const handleSubmitResponse = async () => {
    if (!selectedFeedback || !selectedFeedback.id) return

    setIsSubmitting(true)
    try {
      await updateDoc(doc(db, "feedback", selectedFeedback.id), {
        adminResponse: adminResponse.trim(),
        adminResponseAt: serverTimestamp(),
        status: "resolved",
      })

      toast({
        title: "Response Submitted",
        description: "Feedback has been marked as resolved.",
      })

      setSelectedFeedback(null)
    } catch (error) {
      console.error("Error submitting response:", error)
      toast({
        title: "Error",
        description: "Failed to submit response.",
        variant: "destructive",
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  const resendToTelegram = async (feedback: Feedback) => {
    if (!feedback) return

    setResendingToTelegram(true)
    try {
      const telegramSuccess = await TelegramService.sendFeedbackNotification({
        userName: feedback.userName,
        userEmail: feedback.userEmail,
        rating: feedback.rating,
        category: feedback.category,
        message: feedback.message,
        createdAt: feedback.createdAt,
      })

      if (telegramSuccess) {
        toast({
          title: "Success",
          description: "Feedback was successfully resent to Telegram",
        })
      } else {
        throw new Error("Failed to send to Telegram")
      }
    } catch (error) {
      console.error("Error resending to Telegram:", error)
      toast({
        title: "Error",
        description: "Failed to resend to Telegram",
        variant: "destructive",
      })
    } finally {
      setResendingToTelegram(false)
    }
  }

  const formatDate = (timestamp: any) => {
    if (!timestamp) return "Unknown"
    try {
      return timestamp.toDate().toLocaleString()
    } catch {
      return "Unknown"
    }
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "pending":
        return <Clock className="h-4 w-4 text-yellow-500" />
      case "reviewed":
        return <AlertCircle className="h-4 w-4 text-blue-500" />
      case "resolved":
        return <CheckCircle className="h-4 w-4 text-green-500" />
      default:
        return null
    }
  }

  if (!isAdmin) {
    return null
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-4xl max-h-[80vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ClipboardList className="h-5 w-5" />
            Feedback Management
          </DialogTitle>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={handleTabChange} className="flex-1 overflow-hidden flex flex-col">
          <TabsList className="grid grid-cols-3">
            <TabsTrigger value="pending">Pending</TabsTrigger>
            <TabsTrigger value="reviewed">Reviewed</TabsTrigger>
            <TabsTrigger value="resolved">Resolved</TabsTrigger>
          </TabsList>

          <div className="flex-1 overflow-hidden flex mt-4">
            {/* Feedback List */}
            <div className="w-1/3 overflow-y-auto border-r pr-2">
              {feedbackItems.length === 0 ? (
                <div className="p-4 text-center text-muted-foreground">No {activeTab} feedback items found</div>
              ) : (
                <div className="space-y-2">
                  {feedbackItems.map((feedback) => (
                    <div
                      key={feedback.id}
                      className={`p-3 rounded-md cursor-pointer hover:bg-muted ${
                        selectedFeedback?.id === feedback.id ? "bg-muted" : ""
                      }`}
                      onClick={() => handleSelectFeedback(feedback)}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <div className="font-medium text-sm truncate">{feedback.userName}</div>
                        <div className="flex items-center gap-1">
                          {getStatusIcon(feedback.status)}
                          <Badge variant="outline" className="text-xs">
                            {feedback.category}
                          </Badge>
                        </div>
                      </div>
                      <div className="text-xs text-muted-foreground mb-1">{feedback.userEmail}</div>
                      <div className="text-sm truncate">{feedback.message.substring(0, 50)}...</div>
                      <div className="text-xs text-muted-foreground mt-1">{formatDate(feedback.createdAt)}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Feedback Detail */}
            <div className="w-2/3 pl-4 overflow-y-auto">
              {selectedFeedback ? (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <h3 className="text-lg font-medium">{selectedFeedback.userName}</h3>
                      <div className="flex items-center gap-2">
                        <div className="flex">
                          {Array.from({ length: 5 }).map((_, i) => (
                            <span
                              key={i}
                              className={`text-lg ${
                                i < selectedFeedback.rating ? "text-yellow-400" : "text-muted-foreground"
                              }`}
                            >
                              ★
                            </span>
                          ))}
                        </div>
                        <Badge>{selectedFeedback.category}</Badge>
                      </div>
                    </div>
                    <div className="text-sm text-muted-foreground">{selectedFeedback.userEmail}</div>
                    <div className="text-sm text-muted-foreground">
                      Submitted: {formatDate(selectedFeedback.createdAt)}
                    </div>

                    <Button
                      variant="outline"
                      size="sm"
                      className="flex items-center gap-2"
                      onClick={() => resendToTelegram(selectedFeedback)}
                      disabled={resendingToTelegram}
                    >
                      <Send className="h-3 w-3" />
                      {resendingToTelegram ? "Sending..." : "Resend to Telegram"}
                    </Button>
                  </div>

                  <div className="p-4 bg-muted rounded-md">
                    <p className="whitespace-pre-wrap">{selectedFeedback.message}</p>
                  </div>

                  {selectedFeedback.status === "resolved" ? (
                    <div className="space-y-2">
                      <h4 className="font-medium">Admin Response:</h4>
                      <div className="p-4 bg-muted rounded-md">
                        <p className="whitespace-pre-wrap">{selectedFeedback.adminResponse}</p>
                      </div>
                      <div className="text-sm text-muted-foreground">
                        Responded: {formatDate(selectedFeedback.adminResponseAt)}
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <h4 className="font-medium">Your Response:</h4>
                      <Textarea
                        value={adminResponse}
                        onChange={(e) => setAdminResponse(e.target.value)}
                        placeholder="Type your response here..."
                        rows={4}
                      />
                      <div className="flex justify-end gap-2">
                        <Button
                          variant="outline"
                          onClick={async () => {
                            if (!selectedFeedback.id) return
                            await updateDoc(doc(db, "feedback", selectedFeedback.id), {
                              status: "reviewed",
                            })
                            toast({
                              title: "Status Updated",
                              description: "Feedback marked as reviewed",
                            })
                          }}
                        >
                          Mark as Reviewed
                        </Button>
                        <Button onClick={handleSubmitResponse} disabled={isSubmitting || !adminResponse.trim()}>
                          {isSubmitting ? "Submitting..." : "Submit & Resolve"}
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="h-full flex items-center justify-center text-muted-foreground">
                  <p>Select a feedback item to view details</p>
                </div>
              )}
            </div>
          </div>
        </Tabs>
      </DialogContent>
    </Dialog>
  )
}
