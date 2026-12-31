import { createFileRoute } from "@tanstack/react-router";
import { Threatline } from "@/components/Threatline";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
  return <Threatline />;
}
