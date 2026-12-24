# Eisenhower Task Manager

## Overview
A modern task manager based on the Eisenhower Matrix, built with React, TypeScript, and Vite. Uses a self-hosted Node + PostgreSQL server (`server/`) for data and auth (own JWT login plus Google OAuth, no Firebase or Supabase).

## Project Structure
- `src/` - Main source code
  - `components/` - React components including UI components
  - `contexts/` - React contexts (Auth, Tag, Loading)
  - `pages/` - Page components (Dashboard, Landing, Settings, etc.)
  - `services/` - Backend services (apiAuth, database, googleIdentity, googleCalendar)
  - `utils/` - Utility functions
  - `styles/` - CSS styles
- `server/` - Own Node + Express + PostgreSQL API (auth, tasks, profile, admin)
- `public/` - Static assets

## Tech Stack
- **Frontend**: React 18 + TypeScript + Vite
- **Styling**: TailwindCSS + shadcn/ui (Radix UI) + DaisyUI
- **Backend**: Node.js + Express + PostgreSQL (`server/`)
- **Auth**: Own JWT login (email/password) + Google OAuth (Google Identity Services, no Firebase)
- **State Management**: TanStack Query, React Context
- **Routing**: React Router DOM

## Required Environment Variables
The app requires the following environment variables to function:

### API server (required)
- `VITE_API_URL` - address of the `server/` API

### Google login/Calendar (optional)
- `VITE_GOOGLE_CLIENT_ID` - OAuth Client ID (same value as `GOOGLE_CLIENT_ID` in `server/.env`)

## Development
Run `npm run dev` to start the development server on port 5000.

## Deployment
Production runs on a VPS with Docker Compose (`deploy/vps/` and `server/Dockerfile`). The front-end build output goes to `dist/`.

## Security & Administration
- **User Roles**: ADM (administrator) and USER (standard)
- **Admin Panel**: Available at `/admin` for ADM users only
- **User Management**: Create, edit, activate/deactivate users (server-side audit trail in `audit_logs`)
- **Data Isolation**: enforced by the API (`server/`), which identifies the user from the JWT, not by Postgres row-level security

## Recent Changes
- Removed Supabase and Firebase entirely; the app now runs fully on the self-hosted `server/` API, with Google OAuth (Google Identity Services) replacing Firebase for "Sign in with Google" and Calendar sync (Dec 2026)
- Redesigned Landing page with improved hero section, "How It Works" steps, testimonials, enhanced matrix preview, modernized contact/footer (Feb 2026)
- Improved "Forgot Password" flow with better visibility and clearer instructions
- Added admin panel with user CRUD, pagination, and role management
- Implemented user access control with data isolation
- Added audit logging for security tracking
- Migrated from Lovable to Replit environment
- Configured Vite for port 5000 with allowed hosts for Replit proxy
