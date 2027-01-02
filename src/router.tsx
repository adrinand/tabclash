import { createBrowserRouter, Navigate } from 'react-router'
import { AppLayout } from './App'
import { RequireAuth } from './auth/RequireAuth'
import { AuthCallback } from './pages/AuthCallback'
import { CreateGroup } from './pages/CreateGroup'
import { CreateMatch } from './pages/CreateMatch'
import { GroupMembers } from './pages/GroupMembers'
import { GroupPage } from './pages/GroupPage'
import { GroupSettings } from './pages/GroupSettings'
import { GroupsPage } from './pages/GroupsPage'
import { JoinGroup } from './pages/JoinGroup'
import { LeaderboardPage } from './pages/LeaderboardPage'
import { MatchDetail } from './pages/MatchDetail'
import { MatchesPage } from './pages/MatchesPage'
import { MergeConfirm } from './pages/MergeConfirm'
import { GroupsOnboarding } from './pages/GroupsOnboarding'
import { NotificationsPage } from './pages/NotificationsPage'
import { ProfileRoute } from './pages/Profile'
import { RootPage } from './pages/RootPage'
import { SignIn } from './pages/SignIn'

export const routes = [
  { path: '/', element: <RootPage /> },
  { path: '/signin', element: <SignIn /> },
  { path: '/auth/callback/:provider', element: <AuthCallback /> },
  { path: '/auth/merge', element: <MergeConfirm /> },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <AppLayout />,
        children: [
          { path: 'onboarding', element: <GroupsOnboarding /> },
          { path: 'matches', element: <MatchesPage /> },
          { path: 'matches/new', element: <CreateMatch /> },
          { path: 'matches/:id', element: <MatchDetail /> },
          { path: 'groups', element: <GroupsPage /> },
          { path: 'groups/new', element: <CreateGroup /> },
          { path: 'profile', element: <ProfileRoute /> },
          { path: 'profile/:userId', element: <ProfileRoute /> },
          { path: 'notifications', element: <NotificationsPage /> },
          { path: 'groups/:id', element: <GroupPage /> },
          { path: 'groups/:id/leaderboard', element: <LeaderboardPage /> },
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
