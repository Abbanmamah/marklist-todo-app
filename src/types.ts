export interface TodoList {
  id: string;
  name: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface TodoItem {
  id: string;
  text: string;
  done: boolean;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface ValidationResult {
  valid: boolean;
  value: string;
  error: string | null;
}
