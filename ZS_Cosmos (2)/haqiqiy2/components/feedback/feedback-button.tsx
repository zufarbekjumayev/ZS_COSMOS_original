"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { MessageSquarePlus } from "lucide-react"
import FeedbackDialog from "./feedback-dialog"
import type { User } from "firebase/auth"
import type { UserData } from "@/types"

interface FeedbackButtonProps {
  user: User
  userData: UserData | null
}

export default function FeedbackButton({ user, userData }: FeedbackButtonProps) {
  const [showFeedbackDialog, setShowFeedbackDialog] = useState(false)

  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        className="flex items-center gap-2 w-full justify-start"
        onClick={() => setShowFeedbackDialog(true)}
      >
        <MessageSquarePlus className="h-4 w-4" />
        <span>Send Feedback</span>
      </Button>

      <FeedbackDialog open={showFeedbackDialog} onOpenChange={setShowFeedbackDialog} user={user} userData={userData} />
    </>
  )
}
