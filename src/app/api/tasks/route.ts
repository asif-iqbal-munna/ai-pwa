import { NextResponse } from "next/server";
import type { Task } from "@/lib/db";
import { listTasks, upsertTask } from "@/lib/server/tasksStore";

function jsonOk<T>(data: T, init?: { status?: number }) {
  return NextResponse.json(
    { ok: true, data },
    {
      status: init?.status ?? 200,
      headers: { "Cache-Control": "no-store" },
    },
  );
}

function jsonErr(
  code: string,
  message: string,
  init?: { status?: number; serverTask?: Task },
): NextResponse {
  return NextResponse.json(
    { ok: false, error: { code, message, serverTask: init?.serverTask } },
    {
      status: init?.status ?? 400,
      headers: { "Cache-Control": "no-store" },
    },
  );
}

export async function GET() {
  return jsonOk({ tasks: listTasks() });
}

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonErr("BAD_JSON", "Invalid JSON body.", { status: 400 });
  }

  const task = (body as { task?: Task }).task;
  if (!task) return jsonErr("BAD_REQUEST", "Missing `task`.", { status: 400 });
  if (typeof task.id !== "string" || !task.id)
    return jsonErr("BAD_REQUEST", "Task `id` is required.", { status: 400 });
  if (typeof task.title !== "string" || !task.title.trim())
    return jsonErr("BAD_REQUEST", "Task `title` is required.", { status: 400 });
  if (typeof task.completed !== "boolean")
    return jsonErr("BAD_REQUEST", "Task `completed` must be boolean.", {
      status: 400,
    });
  if (typeof task.updatedAt !== "string" || !task.updatedAt)
    return jsonErr("BAD_REQUEST", "Task `updatedAt` is required.", {
      status: 400,
    });

  const result = upsertTask(task);
  if (!result.ok) {
    return jsonErr("CONFLICT", "Server has a newer version of this task.", {
      status: 409,
      serverTask: result.serverTask,
    });
  }

  return jsonOk({ task: result.task }, { status: 201 });
}


