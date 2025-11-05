"use client"

import { useState, useEffect } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Badge } from "@/components/ui/badge"
import { collection, query, where, orderBy, onSnapshot } from "firebase/firestore"
import { db } from "@/lib/firebase"
import type { User } from "firebase/auth"
import type { Feedback } from "@/types"
import { ClipboardList, Clock, CheckCircle, AlertCircle } from "lucide-react"

interface UserFeedbackHistoryProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  user: User
}

export default function UserFeedbackHistory({ open, onOpenChange, user }: UserFeedbackHistoryProps) {
  const [feedbackItems, setFeedbackItems] = useState<Feedback[]>([])
  const [selectedFeedback, setSelectedFeedback] = useState<Feedback | null>(null)

  useEffect(() => {
    if (!open || !user) return

    const q = query(collection(db, "feedback"), where("userId", "==", user.uid), orderBy("createdAt", "desc"))

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const items: Feedback[] = []
      snapshot.forEach((doc) => {
        items.push({ id: doc.id, ...doc.data() } as Feedback)
      })
      setFeedbackItems(items)
    })

    return () => unsubscribe()
  }, [open, user])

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

  const getStatusText = (status: string) => {
    switch (status) {
      case "pending":
        return "Pending"
      case "reviewed":
        return "In Review"
      case "resolved":
        return "Resolved"
      default:
        return status
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl max-h-[80vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ClipboardList className="h-5 w-5" />
            Your Feedback History
          </DialogTitle>
        </DialogHeader>

        <div className="flex-1 overflow-hidden flex mt-4">
          {/* Feedback List */}
          <div className="w-1/3 overflow-y-auto border-r pr-2">
            {feedbackItems.length === 0 ? (
              <div className="p-4 text-center text-muted-foreground">You haven't submitted any feedback yet</div>
            ) : (
              <div className="space-y-2">
                {feedbackItems.map((feedback) => (
                  <div
                    key={feedback.id}
                    className={`p-3 rounded-md cursor-pointer hover:bg-muted ${
                      selectedFeedback?.id === feedback.id ? "bg-muted" : ""
                    }`}
                    onClick={() => setSelectedFeedback(feedback)}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <div className="font-medium text-sm truncate">{feedback.category}</div>
                      <div className="flex items-center gap-1">
                        {getStatusIcon(feedback.status)}
                        <Badge variant={feedback.status === "resolved" ? "default" : "outline"} className="text-xs">
                          {getStatusText(feedback.status)}
                        </Badge>
                      </div>
                    </div>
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
                    <h3 className="text-lg font-medium">{selectedFeedback.category}</h3>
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
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={selectedFeedback.status === "resolved" ? "default" : "outline"}>
                      {getStatusText(selectedFeedback.status)}
                    </Badge>
                    <div className="text-sm text-muted-foreground">
                      Submitted: {formatDate(selectedFeedback.createdAt)}
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <h4 className="font-medium">Your Feedback:</h4>
                  <div className="p-4 bg-muted rounded-md">
                    <p className="whitespace-pre-wrap">{selectedFeedback.message}</p>
                  </div>
                </div>

                {selectedFeedback.status === "resolved" && selectedFeedback.adminResponse && (
                  <div className="space-y-2">
                    <h4 className="font-medium">Response:</h4>
                    <div className="p-4 bg-muted rounded-md">
                      <p className="whitespace-pre-wrap">{selectedFeedback.adminResponse}</p>
                    </div>
                    <div className="text-sm text-muted-foreground">
                      Responded: {formatDate(selectedFeedback.adminResponseAt)}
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
      </DialogContent>
    </Dialog>
  )
}
