import { useQuery } from "@tanstack/react-query";
import { apiClient, USE_MOCK } from "../../api/client";
import { PushTest } from "../../components/PushTest";

export function HomePage() {
  const { data, isError } = useQuery({
    queryKey: ["mock-health"],
    queryFn: async () => {
      const response = await apiClient.get<{ status: string }>(
        "/api/mock-health",
      );
      return response.data;
    },
    enabled: USE_MOCK,
  });

  return (
    <main className="p-6">
      <h1 className="text-2xl font-semibold">Petmily</h1>

      {USE_MOCK && (
        <p className="mt-2">
          {isError ? "MSW 연결 실패" : `MSW 응답: ${data?.status ?? "확인 중"}`}
        </p>
      )}

      {import.meta.env.PROD &&
        import.meta.env.VITE_ENABLE_PUSH_TEST === "true" && <PushTest />}
    </main>
  );
}
