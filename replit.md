# LeadFlow - Lead Management Application

## Overview

LeadFlow is a full-stack web application for managing business leads with powerful filtering capabilities, real-time data management, and CSV export functionality. The application is built with a modern tech stack featuring React frontend with TypeScript, Express.js backend, and PostgreSQL database using Drizzle ORM.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture

The client-side application is built with **React 18** and **TypeScript**, utilizing modern React patterns including hooks and context for state management. The UI is constructed using **shadcn/ui** components built on top of **Radix UI** primitives, providing a consistent and accessible design system.

**Key Frontend Decisions:**
- **React Query (@tanstack/react-query)** for server state management and caching, chosen for its powerful data fetching and synchronization capabilities
- **Wouter** as a lightweight routing solution instead of React Router, reducing bundle size while providing essential routing features
- **Tailwind CSS** for styling with a custom design system using CSS variables for theming
- **Component-based architecture** with reusable UI components organized in a clear hierarchy

### Backend Architecture

The server is built with **Express.js** and follows a RESTful API design pattern. The architecture separates concerns into distinct layers:

**API Layer (routes.ts):**
- Handles HTTP requests and responses
- Implements authentication endpoints (/api/auth/login, /api/auth/register)
- Manages lead CRUD operations with filtering capabilities
- Provides input validation using Zod schemas

**Data Access Layer (storage.ts):**
- Abstracts database operations through an IStorage interface
- Implements the DatabaseStorage class for PostgreSQL operations
- Provides methods for user and lead management with advanced filtering

**Schema Layer (shared/schema.ts):**
- Defines database schema using Drizzle ORM
- Provides TypeScript types and Zod validation schemas
- Ensures type safety across frontend and backend

### Authentication and Authorization

The application implements a simple authentication system using:
- **bcryptjs** for password hashing
- **Local storage** for client-side user session management
- Custom authentication context for managing user state
- Server-side password verification and user validation

**Design Rationale:** Chose a simple authentication approach suitable for the application scope, avoiding complexity of full OAuth implementations while maintaining security best practices.

### Data Storage Solution

**Database:** PostgreSQL with **Drizzle ORM** for type-safe database operations
- **Neon Database** (@neondatabase/serverless) as the PostgreSQL provider
- **Drizzle Kit** for database migrations and schema management
- UUID primary keys for scalability and security

**Schema Design:**
- `users` table: Stores user credentials and profile information
- `leads` table: Contains lead data with foreign key relationship to users
- Optimized for filtering operations with indexed fields for search performance

### Development and Build System

**Vite** serves as the build tool and development server, chosen for:
- Fast development server with hot module replacement
- Optimized production builds with code splitting
- TypeScript support out of the box
- Plugin ecosystem for development enhancements

**Development Tools:**
- **TypeScript** for type safety across the entire application
- **ESLint** and **Prettier** configurations (implied by the codebase structure)
- **PostCSS** with Tailwind CSS for style processing

## External Dependencies

### Core Runtime Dependencies
- **@neondatabase/serverless**: PostgreSQL database connection and querying
- **drizzle-orm**: Type-safe database ORM with PostgreSQL dialect
- **@tanstack/react-query**: Server state management and data fetching
- **bcryptjs**: Password hashing and verification

### UI Framework and Components
- **@radix-ui/react-**: Complete set of accessible UI primitives (accordion, dialog, select, etc.)
- **class-variance-authority**: Type-safe variant API for component styling
- **clsx** and **tailwind-merge**: Utility libraries for conditional CSS classes

### Development and Build Tools
- **Vite**: Frontend build tool and development server
- **TypeScript**: Static type checking and enhanced developer experience
- **Tailwind CSS**: Utility-first CSS framework
- **PostCSS**: CSS processing and optimization

### Validation and Forms
- **zod**: Schema validation for both client and server
- **@hookform/resolvers**: React Hook Form integration with Zod
- **drizzle-zod**: Integration between Drizzle schemas and Zod validation

### Utility Libraries
- **date-fns**: Date manipulation and formatting
- **nanoid**: Unique ID generation
- **cmdk**: Command palette component
- **lucide-react**: Icon library for UI components

The application architecture prioritizes type safety, developer experience, and maintainability while keeping the complexity appropriate for a lead management system. The monorepo structure with shared schemas ensures consistency between frontend and backend implementations.