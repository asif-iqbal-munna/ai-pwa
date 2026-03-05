import { NextResponse } from "next/server";
import type { Task } from "@/lib/db";
import { deleteTask, getTask, upsertTask } from "@/lib/server/tasksStore";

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

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  const task = getTask(id);
  if (!task) return jsonErr("NOT_FOUND", "Task not found.", { status: 404 });
  return jsonOk({ task });
}

export async function PUT(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonErr("BAD_JSON", "Invalid JSON body.", { status: 400 });
  }

  const task = (body as { task?: Task }).task;
  if (!task) return jsonErr("BAD_REQUEST", "Missing `task`.", { status: 400 });

  const normalized: Task = { ...task, id };
  if (typeof normalized.title !== "string" || !normalized.title.trim())
    return jsonErr("BAD_REQUEST", "Task `title` is required.", { status: 400 });
  if (typeof normalized.completed !== "boolean")
    return jsonErr("BAD_REQUEST", "Task `completed` must be boolean.", {
      status: 400,
    });
  if (typeof normalized.updatedAt !== "string" || !normalized.updatedAt)
    return jsonErr("BAD_REQUEST", "Task `updatedAt` is required.", {
      status: 400,
    });

  const result = upsertTask(normalized);
  if (!result.ok) {
    return jsonErr("CONFLICT", "Server has a newer version of this task.", {
      status: 409,
      serverTask: result.serverTask,
    });
  }

  return jsonOk({ task: result.task });
}

export async function DELETE(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonErr("BAD_JSON", "Invalid JSON body.", { status: 400 });
  }

  const updatedAt = (body as { updatedAt?: string }).updatedAt;
  if (typeof updatedAt !== "string" || !updatedAt)
    return jsonErr("BAD_REQUEST", "`updatedAt` is required.", { status: 400 });

  const result = deleteTask(id, updatedAt);
  if ("notFound" in result) return jsonErr("NOT_FOUND", "Task not found.", { status: 404 });
  if ("conflict" in result) {
    return jsonErr("CONFLICT", "Server has a newer version of this task.", {
      status: 409,
      serverTask: result.serverTask,
    });
  }
  return jsonOk({ id: result.id });
}


