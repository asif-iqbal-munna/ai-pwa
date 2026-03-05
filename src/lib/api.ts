import type { Task } from "./db";

type ApiOk<T> = { ok: true; data: T };
type ApiErr = {
  ok: false;
  error: { code: string; message: string; serverTask?: Task };
};
export type ApiResponse<T> = ApiOk<T> | ApiErr;

async function parseJson<T>(res: Response): Promise<T> {
  const text = await res.text();
  return (text ? JSON.parse(text) : null) as T;
}

async function requestJson<T>(
  input: RequestInfo | URL,
  init?: RequestInit
): Promise<ApiResponse<T>> {
  const res = await fetch(input, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  return await parseJson<ApiResponse<T>>(res);
}

export async function apiGetTasks(): Promise<ApiResponse<{ tasks: Task[] }>> {
  return await requestJson<{ tasks: Task[] }>("/api/tasks", { method: "GET" });
}

export async function apiCreateTask(
  task: Task
): Promise<ApiResponse<{ task: Task }>> {
  return await requestJson<{ task: Task }>("/api/tasks", {
    method: "POST",
    body: JSON.stringify({ task }),
  });
}

export async function apiUpdateTask(
  task: Task
): Promise<ApiResponse<{ task: Task }>> {
  return await requestJson<{ task: Task }>(`/api/tasks/${task.id}`, {
    method: "PUT",
    body: JSON.stringify({ task }),
  });
}

export async function apiDeleteTask(
  id: string,
  updatedAt: string
): Promise<ApiResponse<{ id: string }>> {
  return await requestJson<{ id: string }>(`/api/tasks/${id}`, {
    method: "DELETE",
    body: JSON.stringify({ updatedAt }),
  });
}
