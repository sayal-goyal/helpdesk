# Assessment Requirements

## Overview

Build a production-quality Mini Helpdesk System demonstrating full-stack development skills.

## User Capabilities

- Registration and login
- Create support tickets
- View own tickets
- Edit and delete eligible tickets (OPEN status only)
- Track ticket status
- Add comments to own tickets

## Admin Capabilities

- View all tickets
- Filter tickets by status and priority
- Update ticket status and priority
- View ticket details and comments
- Respond to tickets

## Required Activity Events

| Event | Trigger |
|-------|---------|
| TICKET_CREATED | User creates a ticket |
| TICKET_UPDATED | User edits ticket fields |
| STATUS_CHANGED | Admin changes ticket status |
| COMMENT_ADDED | User or admin adds a comment |
| TICKET_RESOLVED | Ticket transitions to RESOLVED |
| TICKET_DELETED | User soft-deletes a ticket |
| PRIORITY_CHANGED | Admin changes ticket priority |

## Additional Features

- Full-text search across tickets
- Paginated ticket listings
- Sortable columns
- Dashboard statistics (open/resolved/closed counts)
- Automated API tests with Vitest + Supertest

## Deliverables

- Complete GitHub repository
- README with setup instructions
- API documentation (Swagger)
- Database design documentation
- Live deployment (Vercel)
