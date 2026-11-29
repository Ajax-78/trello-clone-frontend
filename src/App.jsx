import { useState } from 'react'
import AuthPage from './components/AuthPage'
import Dashboard from './components/Dashboard'
import BoardView from './components/BoardView'
import { useAuth } from './context/AuthContext'

export default function App() {
  const { isAuthenticated } = useAuth()
  const [activeBoard, setActiveBoard] = useState(null)
  if (!isAuthenticated) return <AuthPage />
  if (activeBoard) return <BoardView board={activeBoard} onBack={() => setActiveBoard(null)} />
  return <Dashboard onOpenBoard={setActiveBoard} />
}
