import { createBrowserRouter, Navigate } from 'react-router'
import { AppLayout } from './App'
import { RequireAuth } from './auth/RequireAuth'
import { AuthCallback } from './pages/AuthCallback'
import { Home } from './pages/Home'
import { MergeConfirm } from './pages/MergeConfirm'
import { Onboarding } from './pages/Onboarding'
import { Profile } from './pages/Profile'
import { SignIn } from './pages/SignIn'

export const routes = [
  { path: '/signin', element: <SignIn /> },
  { path: '/auth/callback/:provider', element: <AuthCallback /> },
  { path: '/auth/merge', element: <MergeConfirm /> },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <AppLayout />,
        children: [
          { index: true, element: <Home /> },
          { path: 'onboarding', element: <Onboarding /> },
          { path: 'profile', element: <Profile /> },
        ],
      },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
]

export const router = createBrowserRouter(routes)
