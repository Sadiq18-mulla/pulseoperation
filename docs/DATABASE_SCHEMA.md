# Database schema

MongoDB documents are defined with Mongoose schemas and timestamps. The current model files are `server/src/models/User.js`, `Task.js`, `Team.js`, and `Activity.js`.

## User

| Field | Type | Constraints and behavior |
| --- | --- | --- |
| `name` | String | Required; trimmed; 2–100 characters |
| `email` | String | Required, unique, lowercase, trimmed, valid email format; max 254 characters |
| `password` | String | Required; min 8 characters; excluded from normal queries and JSON/object output; hashed with bcrypt cost 12 before save |
| `role` | String | `admin`, `manager`, or `employee`; defaults to `employee` |
| `createdAt`, `updatedAt` | Date | Added by Mongoose timestamps |

The schema also removes `__v` from serialized output.

## Task

| Field | Type | Constraints and behavior |
| --- | --- | --- |
| `title` | String | Required, trimmed, 1–200 characters |
| `description` | String | Optional; trimmed; max 5,000 characters; defaults to empty string |
| `status` | String | `todo`, `in-progress`, or `completed`; defaults to `todo` |
| `priority` | String | `low`, `medium`, or `high`; defaults to `medium` |
| `dueDate` | Date | Optional |
| `assignedTo` | ObjectId → User | Optional; defaults to `null` |
| `createdBy` | ObjectId → User | Required |
| `team` | ObjectId → Team | Optional; defaults to `null` |
| `createdAt`, `updatedAt` | Date | Added by Mongoose timestamps |

Indexes support queries by `(assignedTo, status, updatedAt)` and `(team, status, updatedAt)`.

## Team

| Field | Type | Constraints and behavior |
| --- | --- | --- |
| `name` | String | Required, unique, trimmed; 2–100 characters |
| `description` | String | Optional; trimmed; max 2,000 characters; defaults to empty string |
| `manager` | ObjectId → User | Required |
| `members` | Array of ObjectId → User | Defaults to empty; duplicate members are rejected; manager is added during validation |
| `createdAt`, `updatedAt` | Date | Added by Mongoose timestamps |

## Activity

| Field | Type | Constraints and behavior |
| --- | --- | --- |
| `user` | ObjectId → User | Required |
| `action` | String | Required, trimmed; max 100 characters |
| `entityType` | String | `task`, `team`, or `user`; required |
| `entityId` | ObjectId | Required |
| `details` | String | Optional, trimmed; max 1,000 characters; defaults to empty string |
| `createdAt`, `updatedAt` | Date | Added by Mongoose timestamps |

Indexes support descending creation-time queries and per-user activity history.

## API coverage

Only User and Task records are currently used by mounted API routes. Team and Activity schemas are defined but have no API routes/controllers. Task API validation also disallows assigning `assignedTo` or `team` directly.
