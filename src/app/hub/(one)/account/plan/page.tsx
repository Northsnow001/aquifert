import { moved } from "@/app/hub/(one)/account/moved";

export default function PlanPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return moved("/hub/account/membership", searchParams);
}
