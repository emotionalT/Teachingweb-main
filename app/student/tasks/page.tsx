import { headers } from "next/headers";
import TasksListClient from "./TasksListClient";
import type { Task } from "../data";

type H = Awaited<ReturnType<typeof headers>>;

function getBaseUrl(h: H) {
  // Vercel / 反代环境下常见 header
  const proto = h.get("x-forwarded-proto") ?? "http";
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  return `${proto}://${host}`;
}

async function getTasks(): Promise<Task[]> {
  const h = await headers();
  const baseUrl = getBaseUrl(h);

  const res = await fetch(`${baseUrl}/api/student/tasks`, {
    cache: "no-store",
    headers: {
      cookie: h.get("cookie") ?? "",
    },
  });

  if (!res.ok) return [];
  const data = await res.json().catch(() => null);
  return (data?.tasks ?? []) as Task[];
}

export default async function StudentTasksPage() {
  const tasks = await getTasks();
  return <TasksListClient tasks={tasks} />;
}
