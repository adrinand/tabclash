import { createBrowserRouter, Navigate } from 'react-router'
import { AppLayout } from './App'
import { RequireAuth } from './auth/RequireAuth'
import { AuthCallback } from './pages/AuthCallback'
import { CreateGroup } from './pages/CreateGroup'
import { GroupMembers } from './pages/GroupMembers'
import { GroupPage } from './pages/GroupPage'
import { GroupSettings } from './pages/GroupSettings'
import { Home } from './pages/Home'
import { JoinGroup } from './pages/JoinGroup'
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
          { path: 'groups/new', element: <CreateGroup /> },
          { path: 'profile', element: <Profile /> },
          { path: 'groups/:id', element: <GroupPage /> },
          { path: 'groups/:id/members', element: <GroupMembers /> },
          { path: 'groups/:id/settings', element: <GroupSettings /> },
          { path: 'join/:token', element: <JoinGroup /> },
        ],
      },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
]

export const router = createBrowserRouter(routes)
