---
paths:
  - "**/*.{ts,tsx}"
---

# TypeScript Patterns

## Enums for Related Constants

Use enums when you have a set of related string values:

```typescript
export enum TransactionStatus {
  Pending = 'pending',
  Confirmed = 'confirmed',
  Failed = 'failed',
}

export enum StorageKey {
  UserPreferences = 'app_user_preferences',
  AuthToken = 'app_auth_token',
  SessionData = 'app_session_data',
}
```

## Const Assertions for Union Types

When you need both runtime array and compile-time type:

```typescript
export const SUPPORTED_CHAINS = ['ethereum', 'polygon', 'arbitrum'] as const;
export type SupportedChain = (typeof SUPPORTED_CHAINS)[number];

export const HTTP_METHODS = ['GET', 'POST', 'PUT', 'DELETE'] as const;
export type HttpMethod = (typeof HTTP_METHODS)[number];
```

## Type Maps

Connect enum keys to their associated value types:

```typescript
export interface StorageValueTypes {
  [StorageKey.UserPreferences]: UserPreferences;
  [StorageKey.AuthToken]: string;
  [StorageKey.SessionData]: SessionData;
}

export const getStorageValue = <K extends StorageKey>(
  key: K
): StorageValueTypes[K] | null => {
  // Implementation with type-safe return
};
```

## Discriminated Unions

Use a literal type field to distinguish between variants:

```typescript
type SuccessResponse = {
  status: 'success';
  data: ResponseData;
};

type ErrorResponse = {
  status: 'error';
  error: string;
  code: number;
};

type ApiResponse = SuccessResponse | ErrorResponse;

const handleResponse = (response: ApiResponse) => {
  if (response.status === 'success') {
    return response.data; // TypeScript knows this is SuccessResponse
  }
  throw new Error(response.error); // TypeScript knows this is ErrorResponse
};
```

## Interface-First Design

Define the shape before implementing:

```typescript
interface UserService {
  getUser(id: string): Promise<User>;
  updateUser(id: string, data: Partial<User>): Promise<User>;
  deleteUser(id: string): Promise<void>;
}

// Now implement the interface
const userService: UserService = {
  async getUser(id) { /* ... */ },
  async updateUser(id, data) { /* ... */ },
  async deleteUser(id) { /* ... */ },
};
```
