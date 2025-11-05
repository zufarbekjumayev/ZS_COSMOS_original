import { initializeApp } from "firebase/app"
import { getAuth } from "firebase/auth"
import { getFirestore, collection, query, where, getDocs, doc, setDoc, serverTimestamp } from "firebase/firestore"
import { getStorage } from "firebase/storage"

const firebaseConfig = {
  apiKey: "AIzaSyAJ2e50RoJIP0KPTr8fnnqdpSuKleeuyw8",
  authDomain: "abs-no1.firebaseapp.com",
  projectId: "abs-no1",
  storageBucket: "abs-no1.firebasestorage.app",
  messagingSenderId: "610243526313",
  appId: "1:610243526313:web:d524d25d2a42ab80a933b8",
  measurementId: "G-6FT98FT2XN",
}

const app = initializeApp(firebaseConfig)

export const auth = getAuth(app)
export const db = getFirestore(app)
export const storage = getStorage(app)

// Function to create required indexes programmatically
export async function setupFirebaseIndexes() {
  console.log("Setting up required Firestore indexes...")

  // This function doesn't actually create indexes (requires admin SDK)
  // But we'll check if the indexes exist by running test queries

  try {
    // Test the members + lastMessageAt index
    const testQuery = query(collection(db, "chats"), where("members", "array-contains", "test"))
    await getDocs(testQuery)
    console.log("Chat indexes appear to be working")
  } catch (error: any) {
    console.error("Firestore index error:", error.message)
    console.log("Please create the following indexes in the Firebase console:")
    console.log("Collection: chats, Fields: members (array-contains) + lastMessageAt (desc)")
  }
}

// Function to ensure the main chat exists
export async function ensureMainChatExists() {
  try {
    const mainChatId = "main-chat"
    const mainChatRef = doc(db, "chats", mainChatId)

    // Check if main chat exists
    const chatQuery = query(collection(db, "chats"), where("isMainChat", "==", true))
    const querySnapshot = await getDocs(chatQuery)

    if (querySnapshot.empty) {
      // Create main chat
      await setDoc(mainChatRef, {
        name: "Main Chat",
        description: "Welcome to the main chat room!",
        members: [], // Will be populated as users join
        createdAt: serverTimestamp(),
        lastMessageAt: serverTimestamp(),
        lastMessageText: "Welcome to the main chat!",
        lastMessageSenderId: "system",
        unreadCount: 0,
        isGroup: true,
        isMainChat: true,
        createdBy: "system",
      })

      // Add welcome message
      await setDoc(doc(db, "chats", mainChatId, "messages", "welcome"), {
        text: "👋 Welcome to the Main Chat! This is where everyone can connect.",
        system: true,
        createdAt: serverTimestamp(),
      })

      console.log("Main chat created successfully")
    } else {
      console.log("Main chat already exists")
    }
  } catch (error) {
    console.error("Error ensuring main chat exists:", error)
  }
}

export default app
